/**
 * missed.js 的用例。跑：
 *   TZ=Asia/Shanghai node --test packages/dsh-schedule-badges/test/missed.test.mjs
 *
 * 用例里所有时刻都带 +08:00 偏移，断言不依赖机器时区（formatLocalStamp 的断言除外，
 * 那几个用例在文件头强制 TZ=Asia/Shanghai）。
 */
import test from 'node:test'
import assert from 'node:assert/strict'

import {
  BOOT_SLACK_MS, CATCHUP_WINDOW_MS, MISS_GRACE_MS, OVERDUE_AFTER_MS,
  bootedAtFromUptime, classifyDelivery, describeMiss, describeMissChip, describeMissText,
  describeOverdueChip, describeOverdueText, formatDuration, formatLocalStamp,
} from '../missed.js'

const at = (iso) => Date.parse(iso)

test('按时投递不算错过', () => {
  const miss = classifyDelivery({
    scheduledAt: '2026-12-06T13:00:00.000Z',
    deliveredAt: '2026-12-06T13:00:00.629Z',
  })
  assert.equal(miss, null)
})

test('刚好卡在宽限阈值上不算错过（<= grace）', () => {
  const scheduledAt = '2026-12-06T13:00:00.000Z'
  const deliveredAt = new Date(at(scheduledAt) + MISS_GRACE_MS).toISOString()
  assert.equal(classifyDelivery({ scheduledAt, deliveredAt }), null)
})

test('越过阈值 1ms 就算，且宿主一直活着时只标 late', () => {
  const scheduledAt = '2026-12-06T13:00:00.000Z'
  const deliveredAt = new Date(at(scheduledAt) + MISS_GRACE_MS + 1).toISOString()
  const miss = classifyDelivery({ scheduledAt, deliveredAt }, { bootedAt: at('2026-12-06T08:00:00.000Z') })
  assert.equal(miss.kind, 'late')
  assert.equal(miss.lateMs, MISS_GRACE_MS + 1)
})

test('计划时间早于本次启动 + 启动后不久补投 → catchup', () => {
  // 真实数据：腾讯文档每周备份 11-29 18:00Z 计划，11-30 03:24Z 才投
  const scheduledAt = '2026-11-29T18:00:00.000Z'
  const deliveredAt = '2026-11-30T03:24:24.302Z'
  const bootedAt = at('2026-11-30T03:23:50.000Z')
  const miss = classifyDelivery({ scheduledAt, deliveredAt }, { bootedAt })
  assert.equal(miss.kind, 'catchup')
  assert.match(describeMissText(miss, at('2026-11-30T04:00:00.000Z')), /补投（停机 9小时24分）/)
})

test('启动前 30 秒内投出的也算本次启动的补投（调度与插件加载有先后）', () => {
  const bootedAt = at('2026-12-06T03:00:00.000Z')
  const scheduledAt = '2026-12-05T18:00:00.000Z'
  const deliveredAt = new Date(bootedAt - BOOT_SLACK_MS / 2).toISOString()
  const miss = classifyDelivery({ scheduledAt, deliveredAt }, { bootedAt })
  assert.equal(miss.kind, 'catchup')
})

test('上周那次补投，不能在今天的新进程里冒充“本次停机补投”', () => {
  // 真实数据：11-30 03:24Z 补投的那一次，本次进程 12-06 14:36Z 才启动
  const miss = classifyDelivery({
    scheduledAt: '2026-11-29T18:00:00.000Z',
    deliveredAt: '2026-11-30T03:24:24.302Z',
  }, { bootedAt: at('2026-12-06T14:36:16.701Z') })
  assert.equal(miss.kind, 'late')
  assert.doesNotMatch(describeMissText(miss, at('2026-12-06T14:40:00.000Z')), /停机/)
})

test('计划时间在启动之后，即便晚很久也不算停机', () => {
  const scheduledAt = '2026-12-06T05:00:00.000Z'
  const deliveredAt = '2026-12-06T07:00:00.000Z'
  const miss = classifyDelivery({ scheduledAt, deliveredAt }, { bootedAt: at('2026-12-06T00:00:00.000Z') })
  assert.equal(miss.kind, 'late')
})

test('启动后超过补投窗口才投出去的，不算 catchup（期间可能又错过一次）', () => {
  const scheduledAt = '2026-11-29T18:00:00.000Z'
  const bootedAt = at('2026-11-30T03:00:00.000Z')
  const deliveredAt = new Date(bootedAt + CATCHUP_WINDOW_MS + 1000).toISOString()
  const miss = classifyDelivery({ scheduledAt, deliveredAt }, { bootedAt })
  assert.equal(miss.kind, 'late')
})

test('计划时间只比启动早一点点（启动抖动内）不判 catchup', () => {
  const bootedAt = at('2026-12-06T03:00:00.000Z')
  const scheduledAt = new Date(bootedAt - BOOT_SLACK_MS / 2).toISOString()
  // 晚得足够越过宽限阈值，才轮到“是不是停机”的判断
  const deliveredAt = new Date(bootedAt + MISS_GRACE_MS + 60_000).toISOString()
  const miss = classifyDelivery({ scheduledAt, deliveredAt }, { bootedAt })
  assert.equal(miss.kind, 'late')
})

test('回执字段缺失或坏掉返回 null，不抛', () => {
  assert.equal(classifyDelivery(undefined), null)
  assert.equal(classifyDelivery({}), null)
  assert.equal(classifyDelivery({ scheduledAt: 'not-a-date', deliveredAt: '2026-01-01T00:00:00Z' }), null)
})

test('启动时刻用 uptime 反推，坏输入退回 now', () => {
  assert.equal(bootedAtFromUptime(1_000_000, 100), 900_000)
  assert.equal(bootedAtFromUptime(1_000_000, Number.NaN), 1_000_000)
})

test('describeMiss 汇总 last / recent，并按 messageId 去重', () => {
  const entry = {
    status: 'active',
    scheduledAt: '2026-12-13T00:00:00.000Z',
    lastDelivery: { scheduledAt: '2026-11-29T12:00:00.000Z', deliveredAt: '2026-11-29T13:08:17.226Z', messageId: 'm2' },
  }
  const records = [
    entry.lastDelivery,
    { scheduledAt: '2026-11-22T12:00:00.000Z', deliveredAt: '2026-11-22T21:00:00.000Z', messageId: 'm1' },
    { scheduledAt: '2026-11-15T12:00:00.000Z', deliveredAt: '2026-11-15T12:00:01.000Z', messageId: 'm0' },
  ]
  const result = describeMiss(entry, records, { bootedAt: at('2026-11-30T00:00:00.000Z'), now: at('2026-12-06T13:00:00.000Z') })
  assert.equal(result.recent.length, 2)
  assert.deepEqual(result.recent.map((row) => row.messageId), ['m2', 'm1'])
  assert.equal(result.last.messageId, 'm2')
  assert.equal(result.overdue, null)
})

test('lastDelivery 不在历史窗口里也要算进 recent', () => {
  const entry = {
    status: 'active',
    scheduledAt: '2026-12-13T00:00:00.000Z',
    lastDelivery: { scheduledAt: '2026-11-29T12:00:00.000Z', deliveredAt: '2026-11-29T21:00:00.000Z', messageId: 'only' },
  }
  const result = describeMiss(entry, [], { bootedAt: at('2026-11-30T00:00:00.000Z'), now: at('2026-12-06T13:00:00.000Z') })
  assert.deepEqual(result.recent.map((row) => row.messageId), ['only'])
})

test('到点未投：过点超过阈值、没在跑、也没卡在最小间隔', () => {
  const now = at('2026-12-07T00:30:00.000Z')
  const entry = { status: 'active', scheduledAt: '2026-12-07T00:00:00.000Z' }
  const result = describeMiss(entry, [], { now })
  assert.equal(result.overdue.waitedMs, 30 * 60_000)
  assert.match(describeOverdueText(result.overdue, now), /到点未投/)
})

test('到点未投：还没到阈值不报', () => {
  const now = at('2026-12-07T00:00:00.000Z')
  const entry = { status: 'active', scheduledAt: new Date(now - OVERDUE_AFTER_MS + 1000).toISOString() }
  assert.equal(describeMiss(entry, [], { now }), null)
})

test('到点未投：执行中 / 最小间隔未满 都不算丢', () => {
  const now = at('2026-12-07T00:30:00.000Z')
  const due = '2026-12-07T00:00:00.000Z'
  assert.equal(describeMiss({ status: 'active', scheduledAt: due, executionActive: true }, [], { now }), null)
  assert.equal(describeMiss({
    status: 'active', scheduledAt: due, deliveryFloorEndsAt: '2026-12-07T00:31:00.000Z',
  }, [], { now }), null)
})

test('暂停/结束的任务不报到点未投', () => {
  const now = at('2026-12-07T00:30:00.000Z')
  assert.equal(describeMiss({ status: 'paused', scheduledAt: '2026-12-07T00:00:00.000Z' }, [], { now }), null)
})

test('时长与本地时刻格式', () => {
  assert.equal(formatDuration(30_000), '30秒')
  assert.equal(formatDuration(12 * 60_000), '12分')
  assert.equal(formatDuration(3 * 3600_000 + 24 * 60_000), '3小时24分')
  assert.equal(formatDuration(2 * 86400_000), '2天')
  assert.equal(formatDuration(2 * 86400_000 + 3 * 3600_000), '2天3小时')
  // TZ=Asia/Shanghai 下断言
  assert.equal(formatLocalStamp('2026-12-06T16:00:00.000Z', at('2026-12-06T13:00:00.000Z')), '12-07 00:00')
  assert.equal(formatLocalStamp('2025-12-06T16:00:00.000Z', at('2026-12-06T13:00:00.000Z')), '2025-12-07 00:00')
})

test('晚到文案不复用“停机”措辞', () => {
  const miss = classifyDelivery({
    scheduledAt: '2026-11-29T12:00:00.000Z',
    deliveredAt: '2026-11-29T13:08:17.226Z',
  }, { bootedAt: at('2026-11-20T00:00:00.000Z') })
  const text = describeMissText(miss, at('2026-11-30T00:00:00.000Z'))
  assert.match(text, /^晚 1小时8分/)
  assert.doesNotMatch(text, /停机/)
})

test('列表徽章用短文案：先给错过的时刻，再给程度', () => {
  const late = classifyDelivery({
    scheduledAt: '2026-11-29T18:00:00.000Z',
    deliveredAt: '2026-11-30T03:24:24.302Z',
  }, { bootedAt: at('2026-12-06T14:36:16.701Z') })
  assert.equal(describeMissChip(late, at('2026-12-06T14:40:00.000Z')), '错过 11-30 02:00 · 晚 9小时24分 才投')

  const catchup = classifyDelivery({
    scheduledAt: '2026-11-29T18:00:00.000Z',
    deliveredAt: '2026-11-30T03:24:24.302Z',
  }, { bootedAt: at('2026-11-30T03:23:50.000Z') })
  assert.equal(describeMissChip(catchup, at('2026-11-30T04:00:00.000Z')), '错过 11-30 02:00 · 开机补投（停机 9小时24分）')

  assert.equal(describeOverdueChip({ scheduledAt: '2026-12-07T00:00:00.000Z', waitedMs: 12 * 60_000 }, at('2026-12-07T00:12:00.000Z')), '到点未投 12-07 08:00（等 12分）')
})
