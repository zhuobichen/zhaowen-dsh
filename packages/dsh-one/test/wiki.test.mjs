/**
 * wiki.js 的纯逻辑测试：不碰 DSH 服务，只喂 list 行、看建图与检索对不对。
 *
 * 跑：node --test packages/dsh-one/test/
 *
 * 为什么值得写：派活的判断全压在这一层（关键词怎么切、得分怎么算、空会话怎么压）。
 * 这些规则改一次就可能把「该派给 A 的活派给 B」，在宿主里试错成本太高。
 */
import assert from 'node:assert/strict'
import test from 'node:test'

import { buildGraph, graphStats, keyTagsOf, queryGraph, renderIndex, renderSessionPage } from '../lib/wiki.js'

const rows = [
  { sessionId: 'aaa', title: '补 README 安装步骤', updatedAt: 1000, running: false, blank: false },
  { sessionId: 'bbb', title: '六足机器人 步态调参', updatedAt: 2000, running: true, blank: false },
  { sessionId: 'ccc', title: '朝闻录面板 QQ 机器人 统计', updatedAt: 3000, running: false, blank: false },
  { sessionId: 'ddd', title: '', updatedAt: 4000, running: false, blank: true },
]

test('keyTagsOf：中文出二元组、英文出词组，并且挡掉无区分度的字对', () => {
  const tags = keyTagsOf('补 README 的安装步骤')
  assert.ok(tags.includes('readme'), '英文词要小写整词：' + tags.join(','))
  assert.ok(tags.includes('安装'), '中文要出二元组：' + tags.join(','))
  assert.ok(!tags.includes('的安'), '含停用字的二元组要挡掉')

  // 空串不炸
  assert.deepEqual(keyTagsOf(''), [])
  assert.deepEqual(keyTagsOf(undefined), [])
})

test('keyTagsOf：中英混排段要同时切出拉丁词和中文二元组', () => {
  // 踩过：`PPT制作` 只出中文二元组，导致查 "PPT" 一条都命中不了
  const tags = keyTagsOf('PPT制作')
  assert.ok(tags.includes('ppt'), '混排段里的拉丁词要单独成 tag：' + tags.join(','))
  assert.ok(tags.includes('制作'), '中文部分照旧出二元组')
  assert.ok(tags.includes('PPT制作'), '整段短词组也保留')

  const mixed = keyTagsOf('weflow_主linux')
  assert.ok(mixed.includes('weflow'), '下划线前后都要切：' + mixed.join(','))
  assert.ok(mixed.includes('linux'))
})

test('buildGraph：新节点会进图，旧节点保留已有摘要', () => {
  const first = buildGraph({ rows, previous: undefined })
  assert.equal(Object.keys(first.nodes).length, 4)
  assert.equal(first.nodes.aaa.title, '补 README 安装步骤')
  assert.equal(graphStats(first).total, 4)

  // 模拟后端补了摘要
  first.nodes.bbb.topic = '调整六足机器人的三角步态与抬腿高度'

  const second = buildGraph({ rows: rows.slice(0, 3), previous: first })
  assert.equal(second.nodes.bbb.topic, '调整六足机器人的三角步态与抬腿高度', '已有摘要不能被重建冲掉')
  assert.equal(second.nodes.ddd.gone, true, '从清单里消失的会话要标 gone 而不是删掉')
  assert.equal(graphStats(second).total, 3)
})

test('queryGraph：挑最像的那条，并且给出可解释的命中理由', () => {
  const graph = buildGraph({ rows, previous: undefined })

  const readme = queryGraph(graph, '帮我看看 README 的安装步骤缺了什么')
  assert.equal(readme[0]?.id, 'aaa', 'README 这条应该排第一，实际：' + JSON.stringify(readme.map((r) => [r.id, r.score])))
  assert.ok(readme[0].reasons.length > 0)
  assert.ok(readme[0].score > 0)

  const robot = queryGraph(graph, '机器人步态不稳，抬腿太快了')
  assert.equal(robot[0]?.id, 'bbb', '步态这条应该排第一，实际：' + JSON.stringify(robot.map((r) => [r.id, r.score])))

  // 完全不相关：不该硬凑结果
  const none = queryGraph(graph, 'zzz 无对应的字')
  assert.equal(none.length, 0)
})

test('queryGraph：空会话被压一档，但不会凭空得分为零', () => {
  const graph = buildGraph({ rows: [{ sessionId: 'e', title: '安装步骤', updatedAt: 1, blank: true }], previous: undefined })
  const hit = queryGraph(graph, '安装步骤')
  assert.equal(hit.length, 1)
  assert.ok(hit[0].blank === true)
  assert.ok(hit[0].score < 6, '空会话不该拿到和正常会话一样的标题分')
})

test('queryGraph：exclude 能把「一号」自己排除掉', () => {
  const graph = buildGraph({ rows: [{ sessionId: 'one', title: '一号', updatedAt: 1 }], previous: undefined })
  assert.equal(queryGraph(graph, '一号 派活').length, 1)
  assert.equal(queryGraph(graph, '一号 派活', { exclude: ['one'] }).length, 0)
})

test('renderIndex / renderSessionPage：能出 Markdown，缺字段不炸', () => {
  const graph = buildGraph({ rows, previous: undefined })
  const index = renderIndex(graph)
  assert.ok(index.includes('会话知识图谱'))
  assert.ok(index.includes('补 README 安装步骤'))

  const page = renderSessionPage(graph.nodes.bbb, graph)
  assert.ok(page.includes('六足机器人 步态调参'))
  assert.ok(page.includes('one_dispatch'))

  // 不存在的节点也要给一页，而不是抛错
  assert.ok(renderSessionPage(undefined, graph).includes('没有这条会话'))
})
