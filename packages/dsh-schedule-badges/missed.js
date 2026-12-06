/**
 * dsh-schedule-badges · 「错过」判定（纯函数，Node 与浏览器语义一致）
 *
 * 要解决的问题：DSH 的自动化任务只在宿主进程活着时才跑。
 *   - 电脑关机 / DSH 没启动 → 那个时间点的任务不会跑；
 *   - 下次启动时，DSH 只**补投最近的那一次**（`resolveRecurringOccurrence`
 *     取“到期时刻之前最近的一个 occurrence”），更早的错过直接被跳过、不留痕；
 *   - 会话忙、投递失败重试，也会让一次投递比计划晚很多。
 *
 * 所以「错过」不能只看“下次计划时间是不是过去了”，必须看**投递回执**：
 *   receipt.scheduledAt  这一次本该在什么时候投（错过的那个时间点）
 *   receipt.deliveredAt  实际什么时候投出去的
 *   lateMs = delivered - scheduled 就是“晚了多久”。
 *
 * 分成三种，标签不能混，否则等于骗人：
 *   catchup  宿主启动后不久补投了一次“计划时间早于本次启动”的任务
 *            → 可以确定是「停机期间错过了，开机补投」
 *   late     宿主一直活着，但投递拖了很久（会话忙 / 间隔未满 / 失败重试）
 *            → 只能说「晚到」，不能说停机
 *   overdue  这次已经到点却还没投出去（目标会话被归档、投递一直失败）
 *            → 「到点未投」
 */

/** 晚于这个阈值才算“没按时”，避免把几百毫秒的调度抖动标成错过。 */
export const MISS_GRACE_MS = 3 * 60 * 1000

/** 启动后的这个窗口内发生的补投，才归因为「停机错过」。 */
export const CATCHUP_WINDOW_MS = 20 * 60 * 1000

/** 计划时间过去这么久还没投出去，才提示「到点未投」。 */
export const OVERDUE_AFTER_MS = 2 * 60 * 1000

/** 回执里计划时间必须早于启动时间这么多，才排除“启动后才到点”的可能。 */
export const BOOT_SLACK_MS = 30 * 1000

/** 每条任务最多回几个历史错过点。 */
export const MAX_RECENT = 3

const ONE_MINUTE = 60 * 1000
const ONE_HOUR = 60 * ONE_MINUTE
const ONE_DAY = 24 * ONE_HOUR

/**
 * 进程启动时刻（epoch ms）。用 `process.uptime()` 而不是模块加载时刻：
 * 插件可以在运行中被重载，模块加载时刻会被刷新，进程启动时刻不会。
 * @param {number} now - 当前时刻。
 * @param {number} uptimeSeconds - `process.uptime()`。
 * @returns {number} 启动时刻；拿不到就退回 now（等于不判 catchup）。
 */
export function bootedAtFromUptime(now, uptimeSeconds) {
  if (!Number.isFinite(uptimeSeconds) || uptimeSeconds < 0) return now
  return now - Math.round(uptimeSeconds * 1000)
}

/**
 * 判一条投递回执是不是“没按时”。
 * @param {{scheduledAt?: string, deliveredAt?: string, messageId?: string}} receipt - 投递回执。
 * @param {{bootedAt?: number, grace?: number, now?: number}} [window] - 判定上下文。
 * @returns {null | {kind: 'catchup'|'late', scheduledAt: string, deliveredAt: string, lateMs: number, messageId?: string}}
 */
export function classifyDelivery(receipt, window = {}) {
  const occurrence = Date.parse(receipt?.scheduledAt ?? '')
  const delivered = Date.parse(receipt?.deliveredAt ?? '')
  if (!Number.isFinite(occurrence) || !Number.isFinite(delivered)) return null
  const grace = Number.isFinite(window.grace) ? window.grace : MISS_GRACE_MS
  const lateMs = delivered - occurrence
  if (lateMs <= grace) return null
  const bootedAt = Number.isFinite(window.bootedAt) ? window.bootedAt : undefined
  // 「计划时间早于本次启动」+「投递也发生在本次启动前后这个窄窗里」两条同时成立，
  // 才能说这次是停机补投：任务在进程起来之前就到点了，进程一起来就把它投了。
  // 只看“计划时间早于启动”不够——上周停机补投的那一次，在今天的进程里同样满足
  // 前半句，但那已经不是“本次启动”的事了，不能挂着「停机」标签冒充新的。
  const kind = bootedAt !== undefined
    && occurrence < bootedAt - BOOT_SLACK_MS
    && delivered >= bootedAt - BOOT_SLACK_MS
    && delivered <= bootedAt + CATCHUP_WINDOW_MS
    ? 'catchup'
    : 'late'
  return {
    kind,
    scheduledAt: receipt.scheduledAt,
    deliveredAt: receipt.deliveredAt,
    lateMs,
    ...(typeof receipt.messageId === 'string' ? { messageId: receipt.messageId } : {}),
  }
}

/**
 * 汇总一条任务的错过情况。
 * @param {object} entry - `schedule.catalog()` 的一条记录（含 status / scheduledAt / lastDelivery / executionActive）。
 * @param {ReadonlyArray<object>} [records] - 该任务的历史回执（新→旧），用于列出最近几次错过。
 * @param {{bootedAt?: number, now?: number, grace?: number}} [window] - 判定上下文。
 * @returns {null | {last: object, recent: object[], overdue: null | {scheduledAt: string, waitedMs: number}}}
 */
export function describeMiss(entry, records = [], window = {}) {
  const now = Number.isFinite(window.now) ? window.now : Date.now()
  const context = { bootedAt: window.bootedAt, grace: window.grace, now }
  const recent = []
  for (const record of Array.isArray(records) ? records : []) {
    const miss = classifyDelivery(record, context)
    if (miss === null) continue
    recent.push(miss)
    if (recent.length >= MAX_RECENT) break
  }
  const last = entry?.lastDelivery === undefined ? null : classifyDelivery(entry.lastDelivery, context)
  // lastDelivery 可能已超出历史保留窗口而不在 records 里；两者取并集，按实际投递时间排序。
  if (last !== null && !recent.some((miss) => miss.messageId !== undefined && miss.messageId === last.messageId)) {
    recent.unshift(last)
    recent.splice(MAX_RECENT)
  }

  let overdue = null
  if (entry?.status === 'active' && entry?.executionActive !== true) {
    const due = Date.parse(entry?.scheduledAt ?? '')
    // 上一次投递还没到整轮 idle 时不算“到点未投”：排队是正常的，不是丢了。
    const floorEnds = Date.parse(entry?.deliveryFloorEndsAt ?? '')
    const blocked = Number.isFinite(floorEnds) && floorEnds > now
    if (Number.isFinite(due) && due < now - OVERDUE_AFTER_MS && !blocked) {
      overdue = { scheduledAt: entry.scheduledAt, waitedMs: now - due }
    }
  }

  if (last === null && overdue === null && recent.length === 0) return null
  return { last, recent, overdue }
}

/**
 * 人读的时长：`9小时24分` / `12分` / `2天3小时`。
 * @param {number} ms - 毫秒差值。
 * @returns {string} 紧凑中文时长。
 */
export function formatDuration(ms) {
  const value = Math.max(0, Math.round(Number(ms) || 0))
  if (value < ONE_MINUTE) return `${Math.max(1, Math.round(value / 1000))}秒`
  if (value < ONE_HOUR) return `${Math.floor(value / ONE_MINUTE)}分`
  if (value < ONE_DAY) {
    const hours = Math.floor(value / ONE_HOUR)
    const minutes = Math.floor((value % ONE_HOUR) / ONE_MINUTE)
    return minutes === 0 ? `${hours}小时` : `${hours}小时${minutes}分`
  }
  const days = Math.floor(value / ONE_DAY)
  const hours = Math.floor((value % ONE_DAY) / ONE_HOUR)
  return hours === 0 ? `${days}天` : `${days}天${hours}小时`
}

/**
 * 人读的本地时刻：同一年内省掉年份，跨年才补上。
 * @param {string} iso - RFC 3339 时刻。
 * @param {number} [now] - 当前时刻，用于判断是否同年。
 * @returns {string} `12-07 00:00` 或 `2025-12-07 00:00`，无法解析时回原串。
 */
export function formatLocalStamp(iso, now = Date.now()) {
  const at = Date.parse(iso ?? '')
  if (!Number.isFinite(at)) return String(iso ?? '')
  const date = new Date(at)
  const pad = (value) => String(value).padStart(2, '0')
  const stamp = `${pad(date.getMonth() + 1)}-${pad(date.getDate())} ${pad(date.getHours())}:${pad(date.getMinutes())}`
  return date.getFullYear() === new Date(now).getFullYear() ? stamp : `${date.getFullYear()}-${stamp}`
}

/**
 * 给一条错过记录写一句人读的话（列表徽章与工具输出共用同一套措辞）。
 * @param {object} miss - `classifyDelivery` 的结果。
 * @param {number} [now] - 当前时刻。
 * @returns {string} 例如 `错过 12-07 00:00 · 08:12 补投（停机 8小时12分）`。
 */
export function describeMissText(miss, now = Date.now()) {
  if (miss === null || miss === undefined) return ''
  const occurrence = formatLocalStamp(miss.scheduledAt, now)
  const delivered = formatLocalStamp(miss.deliveredAt, now)
  if (miss.kind === 'catchup') {
    return `错过 ${occurrence} · ${delivered} 补投（停机 ${formatDuration(miss.lateMs)}）`
  }
  return `晚 ${formatDuration(miss.lateMs)} · 计划 ${occurrence} → ${delivered} 送达`
}

/**
 * 给「到点未投」写一句人读的话。
 * @param {{scheduledAt: string, waitedMs: number}} overdue - describeMiss 的 overdue。
 * @param {number} [now] - 当前时刻。
 * @returns {string} 例如 `到点未投 · 12-07 00:00（已等 12分）`。
 */
export function describeOverdueText(overdue, now = Date.now()) {
  if (overdue === null || overdue === undefined) return ''
  return `到点未投 · ${formatLocalStamp(overdue.scheduledAt, now)}（已等 ${formatDuration(overdue.waitedMs)}）`
}

/**
 * 列表徽章用的**短**文案：一行里塞得下，细节留给悬浮提示。
 * 句式统一成「错过了哪个时刻 + 晚了多久」，先给时间，再给程度。
 * @param {object} miss - `classifyDelivery` 的结果。
 * @param {number} [now] - 当前时刻。
 * @returns {string} 例如 `错过 11-30 02:00 · 晚 9小时24分 才投`；catchup 时写 `开机补投`。
 */
export function describeMissChip(miss, now = Date.now()) {
  if (miss === null || miss === undefined) return ''
  const occurrence = formatLocalStamp(miss.scheduledAt, now)
  if (miss.kind === 'catchup') {
    return `错过 ${occurrence} · 开机补投（停机 ${formatDuration(miss.lateMs)}）`
  }
  return `错过 ${occurrence} · 晚 ${formatDuration(miss.lateMs)} 才投`
}

/**
 * 列表徽章用的短文案：到点未投。
 * @param {{scheduledAt: string, waitedMs: number}} overdue - describeMiss 的 overdue。
 * @param {number} [now] - 当前时刻。
 * @returns {string} 例如 `到点未投 12-07 00:00（等 12分）`。
 */
export function describeOverdueChip(overdue, now = Date.now()) {
  if (overdue === null || overdue === undefined) return ''
  return `到点未投 ${formatLocalStamp(overdue.scheduledAt, now)}（等 ${formatDuration(overdue.waitedMs)}）`
}
