/**
 * dsh-one · 会话知识图谱的纯逻辑（不碰 DSH 服务，方便单测）。
 *
 * 图结构（落盘在 wiki/graph.json）：
 *   {
 *     version: 1,
 *     builtAt: number,
 *     nodes: { [sessionId]: { id, title, updatedAt, running, blank, gone?, cwd?, tags, topic?, lastAgent?, tools?, enrich? } },
 *     tags:  { [tag]: [sessionId, ...] },   // 只索引没 gone 的节点
 *   }
 *
 * 关键词规则（README 里也写了）：中文没空格、也带不起分词器，用 CJK 二元组 + 拉丁词；
 * `PPT制作` 同时出 `ppt` / `制作` / `PPT制作`，所以查「PPT」和查「制作」都能命中。
 */

/** 含这些虚字的二元组没有区分度，直接挡掉。 */
const STOP_CHARS = new Set([
  '的', '了', '和', '是', '在', '我', '你', '他', '她', '它', '这', '那',
  '有', '不', '都', '也', '就', '还', '要', '把', '被', '给', '让',
  '吗', '呢', '啊', '吧', '么', '着', '过', '得', '地',
  '与', '及', '或', '为', '以', '于', '之',
])

const MAX_PHRASE = 12
const CJK_RUN = /[㐀-䶿一-鿿]+/g
const LATIN_WORD = /[A-Za-z][A-Za-z0-9]*/g
const SEPARATOR = /[\s\p{P}\p{S}]+/u

const hasStopChar = (text) => {
  for (const ch of text) if (STOP_CHARS.has(ch)) return true
  return false
}

const hasWord = (text) => /[A-Za-z㐀-䶿一-鿿]/.test(text)

/**
 * 把一段文字切成关键词 tag。
 * @param {string} text
 * @returns {string[]}
 */
export function keyTagsOf(text) {
  if (typeof text !== 'string' || text.trim() === '') return []
  const tags = new Set()
  const add = (tag) => {
    if (typeof tag === 'string' && tag.length >= 2) tags.add(tag)
  }

  for (const chunk of text.split(SEPARATOR)) {
    if (chunk === '') continue

    // 1) 短而干净的整段：保留原文（`PPT制作`）和小写（`ppt制作`）
    if (chunk.length <= MAX_PHRASE && hasWord(chunk) && !hasStopChar(chunk)) {
      add(chunk)
      add(chunk.toLowerCase())
    }

    // 2) 拉丁词：小写整词（`README` → `readme`、`weflow_主linux` → `weflow` + `linux`）
    for (const match of chunk.matchAll(LATIN_WORD)) {
      add(match[0].toLowerCase())
    }

    // 3) 中文连续段：二元组，含停用字的跳过
    for (const match of chunk.matchAll(CJK_RUN)) {
      const run = match[0]
      for (let i = 0; i + 1 < run.length; i += 1) {
        const bigram = run.slice(i, i + 2)
        if (hasStopChar(bigram)) continue
        add(bigram)
      }
    }
  }

  return [...tags]
}

/**
 * 把一条 sessionController.list() 的行规范成图节点（不认识的字段丢掉）。
 * 真实行的标题可能在 `row.projections.values.title`（投影列），测试里直接给 `row.title`。
 * @param {object} row
 * @returns {object | undefined}
 */
export function normalizeRow(row) {
  if (row === null || typeof row !== 'object') return undefined

  const rawId = typeof row.sessionId === 'string' && row.sessionId !== ''
    ? row.sessionId
    : typeof row.id === 'string' && row.id !== ''
      ? row.id
      : undefined
  if (rawId === undefined) return undefined

  const projected = row.projections?.values?.title ?? row.projectionValues?.title ?? undefined
  const rawTitle = typeof row.title === 'string'
    ? row.title
    : typeof projected === 'string'
      ? projected
      : ''
  const title = rawTitle.trim()

  const node = {
    id: rawId,
    title,
    updatedAt: typeof row.updatedAt === 'number' && Number.isFinite(row.updatedAt) ? row.updatedAt : 0,
    running: row.running === true,
    blank: row.blank === true,
  }
  if (typeof row.cwd === 'string' && row.cwd !== '') node.cwd = row.cwd
  if (typeof row.parentSessionId === 'string' && row.parentSessionId !== '') node.parentSessionId = row.parentSessionId
  return node
}

/**
 * 用最新清单增量更新图谱。
 *
 * 规矩：
 *   - 已有节点保留摘要字段（topic / lastAgent / tools / enrich），不会被重建冲掉；
 *   - 标题变了就重算 tags；
 *   - 从清单消失的节点标 `gone: true` 而不删（台账里还要引用它的标题）；
 *   - 返回里的 `addedIds` 只给调用方用来决定写哪几页 wiki。
 *
 * @param {{ rows?: object[], previous?: object }} input
 * @returns {object} 新图
 */
export function buildGraph({ rows, previous } = {}) {
  const prevNodes = previous?.nodes !== null && typeof previous?.nodes === 'object' ? previous.nodes : {}
  const nodes = {}
  const addedIds = []
  const seen = new Set()

  const fresh = (Array.isArray(rows) ? rows : [])
    .map((row) => normalizeRow(row))
    .filter((node) => node !== undefined)

  for (const node of fresh) {
    if (seen.has(node.id)) continue
    seen.add(node.id)
    const prev = prevNodes[node.id]
    const tags = keyTagsOf(node.title)
    if (prev === undefined) {
      addedIds.push(node.id)
      nodes[node.id] = { ...node, tags }
    } else {
      nodes[node.id] = { ...prev, ...node, tags, gone: false }
    }
  }

  for (const [id, prev] of Object.entries(prevNodes)) {
    if (seen.has(id)) continue
    if (prev === null || typeof prev !== 'object') continue
    nodes[id] = prev.gone === true ? prev : { ...prev, gone: true, running: false }
  }

  const tags = {}
  for (const node of Object.values(nodes)) {
    if (node.gone === true) continue
    for (const tag of Array.isArray(node.tags) ? node.tags : []) {
      if (tags[tag] === undefined) tags[tag] = []
      tags[tag].push(node.id)
    }
  }

  return {
    version: typeof previous?.version === 'number' ? previous.version : 1,
    builtAt: Date.now(),
    nodes,
    tags,
    addedIds,
  }
}

/**
 * 图谱规模统计（不算 gone 的节点）。
 * @param {object} graph
 * @returns {{ total: number, tags: number, enriched: number, running: number, builtAt: number }}
 */
export function graphStats(graph) {
  const live = Object.values(graph?.nodes ?? {}).filter((node) => node !== null && typeof node === 'object' && node.gone !== true)
  return {
    total: live.length,
    tags: Object.keys(graph?.tags ?? {}).length,
    enriched: live.filter((node) => typeof node.topic === 'string' && node.topic.trim() !== '').length,
    running: live.filter((node) => node.running === true).length,
    builtAt: typeof graph?.builtAt === 'number' ? graph.builtAt : 0,
  }
}

/**
 * 把后台补到的摘要写进节点，并记一次尝试。
 * @param {object} graph
 * @param {string} id
 * @param {{ topic?: string, lastAgent?: string, tools?: string[] }} fields
 * @returns {object | undefined} 更新后的节点
 */
export function applyEnrichment(graph, id, fields) {
  const node = graph?.nodes?.[id]
  if (node === null || typeof node !== 'object') return undefined
  const patch = fields !== null && typeof fields === 'object' ? fields : {}

  if (typeof patch.topic === 'string' && patch.topic.trim() !== '') node.topic = patch.topic.trim()
  if (typeof patch.lastAgent === 'string' && patch.lastAgent.trim() !== '') node.lastAgent = patch.lastAgent.trim()
  if (Array.isArray(patch.tools)) node.tools = patch.tools.map((tool) => String(tool)).slice(0, 20)

  node.enrich = {
    attempts: (node.enrich?.attempts ?? 0) + 1,
    at: Date.now(),
  }
  return node
}

/**
 * 查图：给一段任务描述，返回最像的会话（带可解释的命中理由）。
 * @param {object} graph
 * @param {string} text
 * @param {{ limit?: number, exclude?: string[] }} [options]
 * @returns {{ id: string, title: string, score: number, reasons: string[], running: boolean, blank: boolean, topic?: string, updatedAt: number }[]}
 */
export function queryGraph(graph, text, options = {}) {
  const queryTags = keyTagsOf(text)
  if (queryTags.length === 0) return []

  const limitRaw = Number(options?.limit)
  const limit = Number.isFinite(limitRaw) ? Math.min(20, Math.max(1, Math.trunc(limitRaw))) : 6
  const exclude = new Set(Array.isArray(options?.exclude) ? options.exclude : [])
  const querySet = new Set(queryTags)

  const hits = []
  for (const node of Object.values(graph?.nodes ?? {})) {
    if (node === null || typeof node !== 'object') continue
    if (node.gone === true) continue
    if (exclude.has(node.id)) continue

    const nodeTags = Array.isArray(node.tags) ? node.tags : keyTagsOf(node.title)
    const titleHits = []
    for (const tag of nodeTags) {
      if (querySet.has(tag)) titleHits.push(tag)
    }

    // 摘要正文里的命中（topic / lastAgent / tools）：小加分，也算理由
    const extraParts = [node.topic, node.lastAgent, ...(Array.isArray(node.tools) ? node.tools : [])]
      .filter((part) => typeof part === 'string' && part !== '')
    const extraText = extraParts.join(' ').toLowerCase()
    const extraHits = []
    if (extraText !== '') {
      let added = 0
      for (const tag of queryTags) {
        if (added >= 3) break
        if (nodeTags.includes(tag)) continue
        if (extraText.includes(tag.toLowerCase())) {
          extraHits.push(tag)
          added += 1
        }
      }
    }

    if (titleHits.length === 0 && extraHits.length === 0) continue

    let score = titleHits.length * 2 + extraHits.length
    if (node.blank === true) score *= 0.5

    hits.push({
      id: node.id,
      title: typeof node.title === 'string' ? node.title : '',
      score: Math.round(score * 100) / 100,
      reasons: [...titleHits.map((tag) => '标题: ' + tag), ...extraHits.map((tag) => '摘要: ' + tag)],
      running: node.running === true,
      blank: node.blank === true,
      ...(typeof node.topic === 'string' ? { topic: node.topic } : {}),
      updatedAt: typeof node.updatedAt === 'number' ? node.updatedAt : 0,
    })
  }

  hits.sort((a, b) => b.score - a.score || b.updatedAt - a.updatedAt)
  return hits.slice(0, limit)
}

const fmtTime = (ms) => {
  if (typeof ms !== 'number' || !Number.isFinite(ms) || ms <= 0) return '—'
  try {
    return new Date(ms).toISOString().replace('T', ' ').slice(0, 19)
  } catch {
    return '—'
  }
}

const escapeMd = (text) => String(text ?? '').replace(/([\\`*_[\]()<>#|])/g, '\\$1')

/**
 * 图谱总览页（wiki/index.md）。
 * @param {object} graph
 * @returns {string}
 */
export function renderIndex(graph) {
  const nodes = Object.values(graph?.nodes ?? {}).filter((node) => node !== null && typeof node === 'object')
  const live = nodes.filter((node) => node.gone !== true).sort((a, b) => (b.updatedAt ?? 0) - (a.updatedAt ?? 0))
  const gone = nodes.filter((node) => node.gone === true)
  const stats = graphStats(graph)

  const lines = [
    '# 会话知识图谱',
    '',
    '- 会话：' + stats.total + ' 条（已补摘要 ' + stats.enriched + '）',
    '- 关键词：' + stats.tags + ' 个',
    '- 建图时间：' + fmtTime(stats.builtAt),
    '',
    '## 会话',
    '',
  ]

  for (const node of live) {
    const title = typeof node.title === 'string' && node.title !== '' ? node.title : '（未命名）'
    const state = node.running === true ? '▶ 在跑' : node.blank === true ? '空会话' : '空闲'
    lines.push(
      '- [' + escapeMd(title) + '](sessions/' + node.id + '.md) · ' + state + ' · ' + fmtTime(node.updatedAt) +
        (Array.isArray(node.tags) && node.tags.length > 0 ? ' · ' + node.tags.slice(0, 5).join('、') : ''),
    )
  }

  if (gone.length > 0) {
    lines.push('', '## 已消失（gone）', '')
    for (const node of gone) {
      lines.push('- ' + escapeMd(node.title || '（未命名）') + ' · ' + node.id)
    }
  }

  return lines.join('\n') + '\n'
}

/**
 * 单条会话的 wiki 页（wiki/sessions/<id>.md）。
 * @param {object | undefined} node
 * @param {object} [graph]
 * @returns {string}
 */
export function renderSessionPage(node, graph) {
  if (node === null || typeof node !== 'object') {
    return '# 没有这条会话\n\n图谱里找不到这条会话（可能已从清单消失，或还没建图）。\n'
  }

  const title = typeof node.title === 'string' && node.title !== '' ? node.title : '（未命名）'
  const state = node.gone === true ? '已消失' : node.running === true ? '▶ 在跑' : node.blank === true ? '空会话' : '空闲'
  const lines = [
    '# ' + title,
    '',
    '- id：`' + node.id + '`',
    '- 状态：' + state,
    '- 最近活动：' + fmtTime(node.updatedAt),
  ]
  if (typeof node.cwd === 'string' && node.cwd !== '') lines.push('- 目录：`' + node.cwd + '`')
  if (Array.isArray(node.tags) && node.tags.length > 0) lines.push('- 关键词：' + node.tags.join('、'))

  lines.push('', '## 主题', '', typeof node.topic === 'string' && node.topic !== '' ? node.topic : '（还没补摘要）')
  lines.push('', '## 最后结论', '', typeof node.lastAgent === 'string' && node.lastAgent !== '' ? node.lastAgent : '（还没补）')
  lines.push(
    '',
    '## 常用工具',
    '',
    Array.isArray(node.tools) && node.tools.length > 0 ? node.tools.map((tool) => '`' + tool + '`').join('、') : '（还没补）',
  )

  // 相关会话：共享关键词最多的几条
  const related = []
  const myTags = new Set(Array.isArray(node.tags) ? node.tags : [])
  if (myTags.size > 0) {
    for (const other of Object.values(graph?.nodes ?? {})) {
      if (other === null || typeof other !== 'object') continue
      if (other.id === node.id || other.gone === true) continue
      const shared = (Array.isArray(other.tags) ? other.tags : []).filter((tag) => myTags.has(tag))
      if (shared.length === 0) continue
      related.push({ node: other, shared })
    }
    related.sort((a, b) => b.shared.length - a.shared.length)
  }
  if (related.length > 0) {
    lines.push('', '## 相关会话', '')
    for (const { node: other, shared } of related.slice(0, 8)) {
      lines.push('- [' + escapeMd(other.title || '（未命名）') + '](./' + other.id + '.md) · 共同关键词：' + shared.slice(0, 4).join('、'))
    }
  }

  lines.push(
    '',
    '## 派活',
    '',
    '给这条会话派活用 `one_dispatch`，例如：',
    '',
    '```',
    'one_dispatch { "target": "' + node.id + '", "text": "……" }',
    '```',
    '',
    '或者手动：`/one dispatch ' + node.id + ' <文字>`。',
  )

  return lines.join('\n') + '\n'
}
