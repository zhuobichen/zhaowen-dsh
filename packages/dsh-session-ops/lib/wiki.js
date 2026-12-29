/**
 * 会话知识图谱（wiki）——「一号」派活前唯一要查的东西。
 *
 * 要解决的问题：几十条会话，标题起得再清楚，人（和模型）也记不住哪条是干什么的、
 * 上次聊到哪。所以把每条会话压成一个节点（标题 / 目录 / 关键词 / 最近活动 / 摘要），
 * 再按「共享关键词」和「同目录」连边，形成一张可查的图。
 *
 * 两条硬约束决定了这里怎么实现：
 *   1. **会话日志是 zstd 压缩的**，单条能到几十 MB。启动时全量解压读一遍是不现实的
 *      （15 条会话 / 536 MB，光解压就几十秒）。所以图先只用**元数据**建起来
 *      （sessionController.list 的 list 行），摘要是**后台慢慢补**的增量活。
 *   2. **中文没有空格**，分词器又带不起。检索用 CJK 二元组（bigram）做倒排，
 *      这在本机这种"标题短、关键词少"的场景下比装一个分词器划算得多。
 *
 * 这个文件不碰 DSH 服务：入参是 list 行，出参是纯 JSON/Markdown，方便单测。
 */

/** 二元组黑名单：这些字对出现在任何标题里都没有区分度，留着只会让所有会话互相互连。 */
const STOP_BIGRAMS = new Set([
  '的是', '了', '一个', '这个', '那个', '我们', '你们', '他们', '可以', '什么', '怎么',
  '然后', '因为', '所以', '如果', '但是', '已经', '现在', '需要', '进行', '以及', '还有',
  '我的', '你的', '他的', '就是', '不是', '没有', '自己', '时候', '问题', '一下', '这样',
  '那样', '这些', '那些', '或者', '而且', '并且', '其中', '关于', '对于', '通过', '一直',
  '还是', '只是', '不过', '一样', '知道', '觉得', '应该', '可能', '其实', '真的',
])

/** 单个字就够常见的，按字对过滤时也一并挡掉一些 */
const STOP_CHARS = new Set(['的', '了', '是', '在', '我', '你', '他', '她', '它', '和', '与', '就', '也', '都', '有', '没', '要', '会', '上', '下', '中', '个', '一'])

/**
 * 纯虚词：出现在字对的任意一头就整对丢掉。
 *
 * 只挡这三个（不扩大到 STOP_CHARS）是因为 `一键`、`上传`、`下载` 这类词很常见，
 * 一刀切会把有用信息砍掉；而 `的安`、`了步` 这种边角对留着只会给检索加噪声。
 */
const PARTICLES = new Set(['的', '了', '是'])

const CJK = /[\u3400-\u4dbf\u4e00-\u9fff]/
const SEPARATOR = /[\s，。；：、!?！？（）()[\]{}"'“”‘’·~—\-_/\\|,+*=&%$#@^<>]+/
/** 拉丁/数字词（可带 . _ -），用来在混排段里也切出 `ppt`、`v2`、`dsh-one` 这类词 */
const LATIN_RUN = /[A-Za-z0-9][A-Za-z0-9_.-]*/g

/** 从一段文字里抽「关键词」（bigram + 拉丁词 + 短词组）。 */
export const keyTagsOf = (text, limit = 60) => {
  const value = String(text ?? '')
  if (value.trim() === '') return []

  const tags = new Set()

  for (const segment of value.split(SEPARATOR)) {
    if (segment === '') continue

    if (CJK.test(segment)) {
      // 中英混排段（`PPT制作`、`weflow_主linux`）：先把拉丁词单独切出来，
      // 否则"查 PPT 查不到 PPT制作"——只有整段和中文二元组，没有 ppt 这个词。
      for (const match of segment.matchAll(LATIN_RUN)) {
        const word = match[0].toLowerCase()
        if (word.length >= 2 && word.length <= 24) tags.add(word)
      }

      // 中文二元组
      for (let i = 0; i + 1 < segment.length; i += 1) {
        const pair = segment.slice(i, i + 2)
        if (STOP_BIGRAMS.has(pair)) continue
        if (PARTICLES.has(pair[0]) || PARTICLES.has(pair[1])) continue
        if (STOP_CHARS.has(pair[0]) && STOP_CHARS.has(pair[1])) continue
        if (!CJK.test(pair[0]) || !CJK.test(pair[1])) continue
        tags.add(pair)
      }

      // 短词组整段也留一个：`补README` 这种整串比二元组更准
      if (segment.length >= 2 && segment.length <= 8) tags.add(segment)
    } else {
      // 纯拉丁/数字：整词小写（README / dsh / plugin / v2）
      const word = segment.toLowerCase()
      if (word.length >= 2 && word.length <= 24) tags.add(word)
    }

    if (tags.size >= limit) break
  }

  return [...tags].slice(0, limit)
}

/** list 行 → 统一的节点底子（不同通道字段名不一样，这里归一）。 */
export const normalizeRow = (row) => {
  if (row === null || typeof row !== 'object') return undefined
  const id = typeof row.sessionId === 'string' ? row.sessionId : typeof row.id === 'string' ? row.id : ''
  if (id === '') return undefined

  const projections = row.projections?.values
  const title =
    typeof row.title === 'string' && row.title.trim() !== ''
      ? row.title.trim()
      : typeof projections?.title === 'string' && projections.title.trim() !== ''
        ? projections.title.trim()
        : ''

  const updatedAt =
    typeof row.updatedAt === 'number' ? row.updatedAt : typeof row.updatedAt === 'string' ? Date.parse(row.updatedAt) : undefined

  const cwd =
    typeof row.cwd === 'string' && row.cwd !== ''
      ? row.cwd
      : typeof projections?.cwd === 'string' && projections.cwd !== ''
        ? projections.cwd
        : ''

  return {
    id,
    title,
    updatedAt: Number.isFinite(updatedAt) ? updatedAt : undefined,
    running: row.running === true,
    blank: row.blank === true,
    cwd,
  }
}

const emptyGraph = () => ({ version: 1, builtAt: 0, nodes: {}, tags: {} })

/**
 * 用最新的会话清单重建图。
 *
 * 「增量」体现在：已经存在的节点保留它后台补出来的摘要（topic/tools/summary），
 * 只更新标题、活动时间、running 这些便宜字段；新会话补成 stub，等后台补摘要；
 * 从清单里消失的会话标记 `gone: true`（不删——历史派发记录还要引用它的标题）。
 */
export const buildGraph = ({ rows, previous, now = Date.now() }) => {
  const base = previous !== undefined && previous !== null && typeof previous === 'object' ? previous : emptyGraph()
  const nodes = { ...(base.nodes ?? {}) }
  const seen = new Set()
  const addedIds = []

  for (const row of Array.isArray(rows) ? rows : []) {
    const normalized = normalizeRow(row)
    if (normalized === undefined) continue

    seen.add(normalized.id)
    const old = nodes[normalized.id]

    const title = normalized.title !== '' ? normalized.title : old?.title ?? ''
    const cwd = normalized.cwd !== '' ? normalized.cwd : old?.cwd ?? ''

    nodes[normalized.id] = {
      ...(old ?? {}),
      id: normalized.id,
      title,
      cwd,
      running: normalized.running,
      blank: normalized.blank,
      updatedAt: normalized.updatedAt ?? old?.updatedAt,
      firstSeenAt: old?.firstSeenAt ?? now,
      gone: false,
      // 关键词偏便宜的字段：标题变了就重算，摘要来了再并一次
      tags: mergeTags(old?.tags, keyTagsOf([title, old?.topic ?? ''].join(' '))),
      enrich: old?.enrich ?? { attempts: 0, at: 0 },
    }

    if (old === undefined) addedIds.push(normalized.id)
  }

  for (const [id, node] of Object.entries(nodes)) {
    if (!seen.has(id)) nodes[id] = { ...node, gone: true, running: false }
  }

  const tags = {}
  for (const node of Object.values(nodes)) {
    if (node.gone) continue
    for (const tag of node.tags ?? []) tags[tag] = (tags[tag] ?? 0) + 1
  }

  return { version: 1, builtAt: now, nodes, tags, added: addedIds.length, addedIds }
}

const mergeTags = (oldTags, newTags) => {
  const set = new Set([...(Array.isArray(oldTags) ? oldTags : []), ...newTags])
  return [...set].slice(0, 80)
}

/** 把后台补出来的摘要写进节点（并重算关键词）。 */
export const applyEnrichment = (graph, id, { topic, tools, lastAgent, summary }) => {
  const node = graph.nodes?.[id]
  if (node === undefined) return graph

  const next = {
    ...node,
    topic: typeof topic === 'string' && topic.trim() !== '' ? topic.trim().slice(0, 400) : node.topic,
    lastAgent: typeof lastAgent === 'string' && lastAgent.trim() !== '' ? lastAgent.trim().slice(0, 240) : node.lastAgent,
    summary: typeof summary === 'string' && summary.trim() !== '' ? summary.trim().slice(0, 400) : node.summary,
    tools: Array.isArray(tools) && tools.length > 0 ? tools.slice(0, 20) : node.tools,
    enrich: { attempts: (node.enrich?.attempts ?? 0) + 1, at: Date.now() },
  }
  next.tags = mergeTags(next.tags, keyTagsOf([next.title, next.topic ?? '', (next.tools ?? []).join(' ')].join(' ')))

  graph.nodes[id] = next
  return graph
}

/**
 * 查图：给一段任务描述，返回最像的几条会话。
 *
 * 打分是"关键词命中 × 稀有度"加几个硬加分，不做向量——这里样本量小（几十条）、
 * 要求可解释（"为什么是它"要能说出来给用户看）。
 */
export const queryGraph = (graph, text, { limit = 5, exclude = [] } = {}) => {
  const nodes = Object.values(graph?.nodes ?? {}).filter((node) => node.gone !== true && !exclude.includes(node.id))
  const tags = graph?.tags ?? {}
  const total = Math.max(1, nodes.length)
  const query = String(text ?? '')
  const queryTags = new Set(keyTagsOf(query, 80))

  const rows = []

  for (const node of nodes) {
    let score = 0
    const reasons = []

    const title = String(node.title ?? '')
    if (title !== '' && title.length >= 2 && query.includes(title)) {
      score += 6
      reasons.push('标题出现在任务里')
    }

    let hits = 0
    for (const tag of node.tags ?? []) {
      if (!queryTags.has(tag)) continue
      // idf：越少会话共有的关键词越值钱
      const df = tags[tag] ?? 1
      const idf = Math.log(1 + total / (1 + df))
      score += Math.max(0.2, idf)
      hits += 1
      if (reasons.length < 6) reasons.push(tag)
    }

    if (hits === 0 && score === 0) continue

    // 空会话没有上下文，派过去等于从零开始：压一档但别完全排除
    if (node.blank === true) score *= 0.35

    rows.push({
      id: node.id,
      title: title,
      score: Number(score.toFixed(2)),
      hits,
      reasons,
      running: node.running === true,
      blank: node.blank === true,
      cwd: node.cwd ?? '',
      updatedAt: node.updatedAt,
      topic: node.topic ?? '',
      summary: node.summary ?? node.lastAgent ?? '',
    })
  }

  rows.sort((a, b) => b.score - a.score || (b.updatedAt ?? 0) - (a.updatedAt ?? 0))

  return rows.slice(0, limit)
}

/** 图概览（面板/工具都用这一份，保证口径一致）。 */
export const graphStats = (graph) => {
  const nodes = Object.values(graph?.nodes ?? {})
  const alive = nodes.filter((node) => node.gone !== true)
  return {
    total: alive.length,
    gone: nodes.length - alive.length,
    enriched: alive.filter((node) => (node.enrich?.attempts ?? 0) > 0).length,
    running: alive.filter((node) => node.running === true).length,
    tags: Object.keys(graph?.tags ?? {}).length,
    builtAt: graph?.builtAt ?? 0,
  }
}

const isoDay = (ms) => {
  if (typeof ms !== 'number' || !Number.isFinite(ms) || ms <= 0) return ''
  try {
    return new Date(ms).toISOString().slice(0, 16).replace('T', ' ')
  } catch {
    return ''
  }
}

const baseName = (p) => {
  const value = String(p ?? '').replace(/[\\/]+$/, '')
  if (value === '') return ''
  const parts = value.split(/[\\/]/)
  return parts[parts.length - 1] || value
}

/** 索引页：按目录分组的人读版本。 */
export const renderIndex = (graph, { limit = 400 } = {}) => {
  const nodes = Object.values(graph?.nodes ?? {}).filter((node) => node.gone !== true)
  const stats = graphStats(graph)

  const groups = new Map()
  for (const node of nodes) {
    const key = node.cwd === '' ? '（未登记目录）' : node.cwd
    if (!groups.has(key)) groups.set(key, [])
    groups.get(key).push(node)
  }

  const lines = [
    '# 会话知识图谱',
    '',
    `- 建图时间：${isoDay(graph?.builtAt) || '（还没建）'}`,
    `- 会话 ${stats.total} 条（已补摘要 ${stats.enriched} 条，正在跑 ${stats.running} 条）`,
    `- 关键词 ${stats.tags} 个`,
    '',
    '> 这张图是给「一号」派活用的索引：标题 + 关键词 + 最近活动。正文不在图里，',
    '> 需要看内容时按 id 去查会话本身。',
    '',
  ]

  let written = 0
  const sortedGroups = [...groups.entries()].sort((a, b) => b[1].length - a[1].length)

  for (const [cwd, group] of sortedGroups) {
    lines.push(`## ${baseName(cwd) || cwd}  \`${cwd}\``)
    lines.push('')
    group.sort((a, b) => (b.updatedAt ?? 0) - (a.updatedAt ?? 0))
    for (const node of group) {
      if (written >= limit) break
      const flags = [node.running ? '▶ 在跑' : '', node.blank ? '空会话' : ''].filter(Boolean).join(' · ')
      const tags = (node.tags ?? []).slice(0, 8).join(' / ')
      lines.push(`- **${node.title || '（未命名）'}** · \`${node.id.slice(0, 8)}\`${flags ? ' · ' + flags : ''}`)
      if (node.topic) lines.push(`  - 主题：${node.topic.replace(/\s+/g, ' ').slice(0, 160)}`)
      if (tags) lines.push(`  - 关键词：${tags}`)
      lines.push(`  - 最近活动：${isoDay(node.updatedAt) || '未知'}`)
      written += 1
    }
    lines.push('')
  }

  if (written >= limit) lines.push(`> 只列了前 ${limit} 条，其余在 graph.json 里。`, '')

  return lines.join('\n')
}

/** 单条会话的 wiki 页。 */
export const renderSessionPage = (node, graph) => {
  if (node === undefined) return '# （没有这条会话）\n'
  const related = []
  for (const other of Object.values(graph?.nodes ?? {})) {
    if (other.id === node.id || other.gone === true) continue
    const shared = (other.tags ?? []).filter((tag) => (node.tags ?? []).includes(tag))
    if (shared.length >= 3) related.push({ title: other.title, id: other.id, shared: shared.slice(0, 4) })
  }
  related.sort((a, b) => b.shared.length - a.shared.length)

  return [
    `# ${node.title || '（未命名会话）'}`,
    '',
    `- 会话 id：\`${node.id}\``,
    `- 目录：\`${node.cwd || '（未登记）'}\``,
    `- 状态：${node.gone ? '已不在清单里' : node.running ? '▶ 正在跑' : '空闲'}${node.blank ? '（空会话）' : ''}`,
    `- 最近活动：${isoDay(node.updatedAt) || '未知'}`,
    `- 摘要更新时间：${isoDay(node.enrich?.at) || '还没补'}`,
    '',
    '## 主题',
    '',
    node.topic || '（还没补摘要；派活前可以先看会话本身的最后几条消息）',
    '',
    '## 关键词',
    '',
    (node.tags ?? []).slice(0, 30).join(' / ') || '（无）',
    '',
    '## 用过的工具',
    '',
    (node.tools ?? []).join(' / ') || '（不知道）',
    '',
    '## 相关会话',
    '',
    related.length === 0
      ? '（没有明显相关的）'
      : related.map((row) => `- ${row.title || row.id} · \`${row.id.slice(0, 8)}\` · 共同关键词：${row.shared.join(' / ')}`).join('\n'),
    '',
    '## 怎么派活',
    '',
    '```',
    `one_dispatch({ target: "${node.id}", text: "<要它做的事>" })`,
    '```',
    '',
  ].join('\n')
}
