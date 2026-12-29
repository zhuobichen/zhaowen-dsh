/**
 * dsh-one · 主机半边 —— 「一号」：DSH 里唯一的入口。
 *
 * 它只干一件事：**收下这件事，决定派给谁，派出去，然后盯着它干完**。
 * 具体怎么做由别的会话去做，一号自己不写代码、不查文件。
 *
 * 三层结构（README 里也有同样的图）：
 *
 *   你 ──▶ 「一号」会话（宿主注册的工具让它能查图 / 派活 / 申请开新会话）
 *              │
 *              ├─▶ 已有会话 A（按知识图谱挑出来的）
 *              ├─▶ 已有会话 B
 *              └─▶ 新会话（**必须**经过审批：模型不能自己开）
 *              ▲
 *              └── 监管循环：谁派出去的活干完了 / 卡住了，写进台账并回报一号
 *
 * 为什么要有 wiki：会话一多，标题记不住。派活前先查图（标题/关键词/目录/摘要），
 * 把"为什么派给它"写出来——比模型凭印象挑一条可靠得多。
 *
 * 为什么审批走 `/one allow` 命令而不是工具：命令由宿主直接执行、**不经过模型**，
 * 所以"允许开新会话"这个动作没法被模型自己代劳。工具只负责"申请"。
 *
 * 唯一的写权限面：prompt 目标会话 / 建会话（仅审批通过后）/ 改名。
 * 没有 delete / archive / interrupt —— 一号不能让别人的活消失。
 */
import { randomUUID } from 'node:crypto'
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'

import { defineTool } from '@deepseek-ai/dsh-tools'

import { createStore, pluginDir, shortId } from './state.js'
import {
  applyEnrichment,
  buildGraph,
  graphStats,
  normalizeRow,
  queryGraph,
  renderIndex,
  renderSessionPage,
} from './wiki.js'

export const name = 'dsh-one'

/** 只要工具注册表；其余服务在调用时用 ctx.get 现取，缺了要能报错而不是崩。 */
export const inject = ['tools']

/** 客户端那半取数据的路由前缀；两边写死同一个串。 */
const ROUTE = '/dsh-one'

/** 工具名统一 one_ 前缀：一眼看出归谁管，也避开 dsh_* / ob_* 的命名空间。 */
const TOOL_PREFIX = 'one_'

const DEFAULTS = {
  /** 「一号」会话的标题（白名单按它认人，所以别和别的会话重名） */
  oneTitle: '一号',
  /** 新建会话 / 「一号」优先落在哪个目录；空 = 跟「一号」自己所在的工作区 */
  oneDir: '',
  /** 起始模式：'one' = 只留一号（侧栏隐藏派发会话）| 'normal' */
  mode: 'one',
  /** 派发后多久没动静算卡住（分钟） */
  stallMinutes: 15,
  /** 监管循环间隔 */
  tickMs: 5000,
  /** 判定「干完了」要连续几次 tick 看到它不在跑（防 prompt 刚投递时的竞态） */
  idleTicks: 2,
  /** 监管通知要不要也推给「一号」会话（会消耗它一个回合） */
  notifyOne: true,
  /** 补摘要：只补最近这么多天有活动的会话 */
  enrichDays: 14,
  /**
   * 补摘要：每趟几条 / 每条最多试几次。
   *
   * 默认都很小（1 条）：补摘要要读会话日志，冷会话是 zstd 压缩的，单条能到几十 MB，
   * 解压一次就是实打实的 CPU。这件事**不着急**——标题本身已经有语义了，
   * 摘要是锦上添花。宁可几小时补完，也不要一启动就把机器占满。
   */
  enrichBatch: 1,
  enrichAttempts: 1,
  /** 建「一号」时如果没有可用工作区，要不要顺手建一个 */
  autoWorkspace: true,
  /** wiki 落盘目录（空 = $DSH_HOME/plugins/dsh-one） */
  dir: '',
}

//#region 小工具
const serviceOf = (ctx, name) => {
  try {
    return typeof ctx.get === 'function' ? ctx.get(name) : undefined
  } catch {
    return undefined
  }
}

const messageOf = (failure) => {
  if (failure instanceof Error) return failure.message
  try {
    return String(failure)
  } catch {
    return '未知错误'
  }
}

const clip = (value, length) => {
  if (typeof value !== 'string') return undefined
  const text = value.trim()
  if (text === '') return undefined
  return text.length > length ? text.slice(0, length) + '…' : text
}

const isoOf = (ms) => {
  if (typeof ms !== 'number' || !Number.isFinite(ms) || ms <= 0) return undefined
  try {
    return new Date(ms).toISOString()
  } catch {
    return undefined
  }
}

const readJson = (file, fallback) => {
  try {
    if (!existsSync(file)) return fallback
    return JSON.parse(readFileSync(file, 'utf8'))
  } catch {
    return fallback
  }
}

const writeJson = (file, value) => {
  try {
    mkdirSync(join(file, '..'), { recursive: true })
    writeFileSync(file, JSON.stringify(value, null, 2) + '\n', 'utf8')
  } catch {
    /* 落盘失败只影响下次启动的初始状态 */
  }
}

/** 从一条 message 里抠文本（content 是 block 数组）。 */
const textOfMessage = (message) => {
  if (message === null || typeof message !== 'object') return undefined
  const content = message.content
  if (!Array.isArray(content)) return undefined
  const parts = []
  for (const block of content) {
    if (block !== null && typeof block === 'object' && block.type === 'text' && typeof block.text === 'string') {
      parts.push(block.text)
    }
  }
  return parts.length === 0 ? undefined : parts.join(' ')
}

/**
 * 事件数组 → 给监管和面板看的消息列表。
 *
 * 两个过滤是有理由的：
 *   - `user/message` 只认 `source.kind === 'user'`：系统注入的上下文、文件变更通知
 *     不该冒充成"人说的话"。
 *   - 换过表面的 assistant 消息跳过（`surfaceOp !== 'append'`）：那是给模型看的历史。
 */
const messagesOfEvents = (events, limit, { includeTools = false } = {}) => {
  const rows = []
  for (const event of Array.isArray(events) ? events : []) {
    if (event === null || typeof event !== 'object') continue

    if (includeTools && event.type === 'tool/call') {
      const call = event.data
      if (call !== null && typeof call === 'object' && typeof call.name === 'string' && call.name !== '') {
        rows.push({
          seq: event.seq,
          role: 'tool',
          text: call.name + ' ' + String(typeof call.arguments === 'string' ? call.arguments : '').replace(/\s+/g, ' ').slice(0, 70),
          at: event.time,
        })
      }
      continue
    }

    if (event.type === 'user/message') {
      const data = event.data
      if (data === null || typeof data !== 'object') continue
      if (data.source !== undefined && data.source !== null && typeof data.source === 'object' && data.source.kind !== 'user') continue
      const text = textOfMessage(data)
      if (text === undefined) continue
      rows.push({ seq: event.seq, role: 'user', text, at: event.time })
    } else if (event.type === 'assistant/message') {
      if (event.surfaceOp !== undefined && event.surfaceOp !== 'append') continue
      const data = event.data
      if (data === null || typeof data !== 'object') continue
      const text = textOfMessage(data.message)
      if (text === undefined) continue
      rows.push({ seq: event.seq, role: 'assistant', text, at: event.time })
    }
  }

  const bounded = rows.length > limit ? rows.slice(rows.length - limit) : rows
  return bounded
}

/** 一条事件列表里最后一次「agent 说了话」。 */
const lastAgentText = (events, afterSeq = -1) => {
  for (let i = (Array.isArray(events) ? events.length : 0) - 1; i >= 0; i -= 1) {
    const event = events[i]
    if (event?.type !== 'assistant/message') continue
    if (typeof afterSeq === 'number' && typeof event.seq === 'number' && event.seq <= afterSeq) return undefined
    if (event.surfaceOp !== undefined && event.surfaceOp !== 'append') continue
    const text = clip(textOfMessage(event.data?.message), 1200)
    if (text !== undefined) return text
  }
  return undefined
}

/** 会话标题：先问 sessionTitle 服务，再自己折日志。 */
const foldTitle = (events) => {
  for (let i = (Array.isArray(events) ? events.length : 0) - 1; i >= 0; i -= 1) {
    const event = events[i]
    if (event?.type !== 'session/title') continue
    const title = event.data?.title
    if (typeof title === 'string' && title.trim() !== '') return title.trim()
  }
  return undefined
}

const titleOfSession = (ctx, session) => {
  if (session === undefined || session === null) return undefined
  const titles = serviceOf(ctx, 'sessionTitle')
  if (titles !== undefined && typeof titles.get === 'function') {
    try {
      const snapshot = titles.get(session)
      if (typeof snapshot?.title === 'string' && snapshot.title.trim() !== '') return snapshot.title.trim()
    } catch {
      /* 退到折日志 */
    }
  }
  try {
    return foldTitle(typeof session.snapshotEvents === 'function' ? session.snapshotEvents() : undefined)
  } catch {
    return undefined
  }
}

const liveSessionOf = (ctx, sessionId) => {
  const sessions = serviceOf(ctx, 'sessions')
  if (sessions === undefined || typeof sessions.get !== 'function') return undefined
  try {
    return sessions.get(sessionId)
  } catch {
    return undefined
  }
}

const callerSessionOf = (exec) => {
  const agent = exec?.agent
  const session = agent?.session
  return session === undefined || session === null ? undefined : session
}

const readRequestBody = (req, limit = 1024 * 1024) =>
  new Promise((resolve, reject) => {
    let size = 0
    const chunks = []
    req.on('data', (chunk) => {
      size += chunk.length
      if (size > limit) {
        reject(new Error('body 太大（超过 ' + limit + ' 字节）'))
        req.destroy()
        return
      }
      chunks.push(chunk)
    })
    req.on('end', () => resolve(Buffer.concat(chunks).toString('utf8')))
    req.on('error', reject)
    req.on('aborted', () => reject(new Error('请求被中断')))
  })
//#endregion

//#region 工具输出契约
const DISPATCH_ROW = {
  type: 'object',
  additionalProperties: true,
  properties: {
    id: { type: 'string' },
    session_id: { type: 'string' },
    session_title: { type: 'string' },
    text: { type: 'string' },
    status: { type: 'string' },
    created_at: { type: 'string' },
    updated_at: { type: 'string' },
    result: { type: 'string' },
  },
}

const OUTPUT = {
  schema: {
    type: 'object',
    additionalProperties: true,
    properties: {
      ok: { type: 'boolean', required: true },
      code: { type: 'string' },
      error: { type: 'string' },
      note: { type: 'string' },
      dispatch_id: { type: 'string' },
      session_id: { type: 'string' },
      session_title: { type: 'string' },
      status: { type: 'string' },
      approval_id: { type: 'string' },
      candidates: { type: 'array', items: { type: 'object', additionalProperties: true } },
      dispatches: { type: 'array', items: DISPATCH_ROW },
      stats: { type: 'object', additionalProperties: true },
    },
  },
  render: (_args, value) => [
    {
      type: 'text',
      text: typeof value?.note === 'string' && value.note !== '' ? value.note : JSON.stringify(value, null, 2),
    },
  ],
}
//#endregion

export function applyOne(ctx, config = {}) {
  const settings = config === null || typeof config !== 'object' ? {} : { ...DEFAULTS, ...config }
  const oneTitle = typeof settings.oneTitle === 'string' && settings.oneTitle.trim() !== '' ? settings.oneTitle.trim() : DEFAULTS.oneTitle
  const store = createStore(pluginDir(settings.dir))
  const wikiFile = join(store.dir, 'wiki', 'graph.json')
  const log = (line) => {
    try {
      store.ledger({ kind: 'log', line: String(line).slice(0, 400) })
    } catch {
      /* 审计写不上不影响 */
    }
  }

  // 起始模式：只有第一次（还没落过盘）才用配置里的；之后尊重用户/面板的选择。
  const boot = store.read()
  if (boot.modeSetAt === 0) {
    store.patch((s) => {
      s.mode = settings.mode === 'normal' ? 'normal' : 'one'
      s.modeSetAt = Date.now()
    })
  }

  /** 图在内存里持有一份，落盘是节流的（改图很频繁，别每次都写）。 */
  let graph = readJson(wikiFile, undefined)
  if (graph === undefined || typeof graph !== 'object' || typeof graph.nodes !== 'object') {
    graph = { version: 1, builtAt: 0, nodes: {}, tags: {} }
  }
  let graphDirty = false
  let graphWriteAt = 0
  const persistGraph = (force = false) => {
    graphDirty = true
    const now = Date.now()
    if (!force && now - graphWriteAt < 4000) return
    graphWriteAt = now
    try {
      mkdirSync(join(store.dir, 'wiki', 'sessions'), { recursive: true })
      writeJson(wikiFile, graph)
      writeFileSync(join(store.dir, 'wiki', 'index.md'), renderIndex(graph), 'utf8')
      graphDirty = false
    } catch {
      /* 落盘失败不影响内存里的图 */
    }
  }
  /** 单条会话的 wiki 页单独写：更新它比整页重写便宜 */
  const persistSessionPage = (id) => {
    try {
      mkdirSync(join(store.dir, 'wiki', 'sessions'), { recursive: true })
      writeFileSync(join(store.dir, 'wiki', 'sessions', id + '.md'), renderSessionPage(graph.nodes?.[id], graph), 'utf8')
    } catch {
      /* 同上 */
    }
  }

  //#region 会话清单（所有判断的唯一来源）
  let rowsAt = 0
  let rowsCache

  const listRows = async (signal, { fresh = false } = {}) => {
    const now = Date.now()
    if (!fresh && rowsCache !== undefined && now - rowsAt < 1200) return rowsCache

    const controller = serviceOf(ctx, 'sessionController')
    if (controller === undefined || typeof controller.list !== 'function') return undefined

    try {
      const value = await controller.list({}, signal ?? new AbortController().signal)
      rowsCache = Array.isArray(value?.items) ? value.items : []
      rowsAt = now
      return rowsCache
    } catch {
      return rowsCache
    }
  }

  const rowsToNodes = (rows) =>
    (Array.isArray(rows) ? rows : []).map((row) => normalizeRow(row)).filter((node) => node !== undefined)

  const findRow = async (sessionId, signal) => {
    const rows = await listRows(signal)
    if (!Array.isArray(rows)) return undefined
    return rows.find((row) => row?.sessionId === sessionId)
  }

  /** 会话在不在 + 标题，三级判据（活会话 → list 行 → 冷读标题快照）。 */
  const resolveTarget = async (sessionId, signal) => {
    const live = liveSessionOf(ctx, sessionId)
    if (live !== undefined) {
      return { found: true, live: true, title: titleOfSession(ctx, live) ?? '' }
    }

    const row = await findRow(sessionId, signal)
    if (row !== undefined) {
      return { found: true, live: false, title: typeof row.title === 'string' ? row.title : '' }
    }

    const query = serviceOf(ctx, 'sessionQuery')
    if (query !== undefined && typeof query.readTitleSnapshot === 'function') {
      try {
        const observation = await query.readTitleSnapshot(sessionId, signal)
        if (observation?.header !== undefined) {
          return { found: true, live: false, title: typeof observation.title?.title === 'string' ? observation.title.title : '' }
        }
      } catch {
        /* 冷读失败：当找不到 */
      }
    }

    return { found: false }
  }

  /** 读一个会话的事件（活会话走内存快照；冷会话先 readSession，再 inspect）。 */
  const eventsOfSession = async (sessionId, signal) => {
    const live = liveSessionOf(ctx, sessionId)
    if (live !== undefined && typeof live.snapshotEvents === 'function') {
      try {
        return live.snapshotEvents()
      } catch {
        /* 往下走冷读 */
      }
    }

    const query = serviceOf(ctx, 'sessionQuery')
    if (query !== undefined && typeof query.readSession === 'function') {
      try {
        const snapshot = await query.readSession(sessionId)
        if (Array.isArray(snapshot?.events)) return snapshot.events
      } catch {
        /* 退到 inspect */
      }
    }

    const controller = serviceOf(ctx, 'sessionController')
    if (controller !== undefined && typeof controller.inspect === 'function') {
      try {
        const inspection = await controller.inspect(sessionId, signal)
        if (Array.isArray(inspection?.events)) return inspection.events
      } catch {
        /* 三条都不通 */
      }
    }

    return undefined
  }
  //#endregion

  //#region 工作区 / 「一号」会话
  /** 0.4 的宿主 Workspace 没有 path，主目录在环境表里；兼容旧的 v2 记录。 */
  const workspaceDirOf = (registry, workspace) => {
    if (typeof workspace?.path === 'string' && workspace.path !== '') return workspace.path
    if (typeof workspace?.defaultEnvironmentId === 'string') {
      try {
        return registry?.environments?.mainDirectory?.(workspace.defaultEnvironmentId) ?? ''
      } catch {
        return ''
      }
    }
    return ''
  }
  /** 找能挂会话的工作区（侧栏只显示挂了工作区的会话）。 */
  const pickWorkspace = async () => {
    const registry = serviceOf(ctx, 'workspaceRegistry')
    if (registry === undefined || typeof registry.list !== 'function') return undefined
    let list = []
    try {
      list = registry.list()
    } catch {
      return undefined
    }
    if (!Array.isArray(list) || list.length === 0) return undefined

    const wanted = String(settings.oneDir ?? '').replace(/[\\/]+$/, '').toLowerCase()
    if (wanted !== '') {
      const exact = list.find((workspace) => String(workspaceDirOf(registry, workspace)).replace(/[\\/]+$/, '').toLowerCase() === wanted)
      if (exact !== undefined) return exact
    }
    return list[0]
  }

  const createWorkspace = async (path) => {
    const controller = serviceOf(ctx, 'workspaceController')
    if (controller === undefined || typeof controller.create !== 'function') return undefined
    try {
      const value = await controller.create({ path })
      return value?.workspace ?? value
    } catch {
      return undefined
    }
  }

  /**
   * 建一条新会话，并且**挂进工作区**（否则侧栏看不见它，等于建了个隐形会话）。
   * 这是从 dispatch.mjs 的踩坑记录里学来的：controller.create 只传 cwd 不会 attachSession。
   */
  const createAttachedSession = async ({ title = '', cwd = '' } = {}) => {
    const controller = serviceOf(ctx, 'sessionController')
    if (controller === undefined || typeof controller.create !== 'function') {
      return { ok: false, code: 'CREATE_UNAVAILABLE', error: '当前部署没有 sessionController.create，建不了会话。' }
    }

    let workspace = await pickWorkspace()

    if (workspace === undefined && String(cwd ?? '') !== '' && settings.autoWorkspace !== false) {
      workspace = await createWorkspace(String(cwd))
    }

    const request = {}
    if (workspace !== undefined && typeof (workspace.id ?? workspace.workspaceId) === 'string') {
      request.workspaceId = workspace.id ?? workspace.workspaceId
    } else if (String(cwd ?? '') !== '') {
      request.cwd = String(cwd)
    }

    let created
    try {
      created = await controller.create(request)
    } catch (failure) {
      return { ok: false, code: 'CREATE_FAILED', error: '新建会话失败：' + messageOf(failure) }
    }

    const sessionId = created?.sessionId
    if (typeof sessionId !== 'string' || sessionId === '') {
      return { ok: false, code: 'CREATE_FAILED', error: 'create 没有返回 sessionId。' }
    }

    let acceptedTitle = ''
    if (String(title).trim() !== '' && typeof controller.rename === 'function') {
      try {
        const renamed = await controller.rename({ sessionId, title: String(title).trim() })
        acceptedTitle = typeof renamed?.title === 'string' ? renamed.title : String(title).trim()
      } catch {
        acceptedTitle = String(title).trim()
      }
    }

    rowsCache = undefined
    return { ok: true, sessionId, title: acceptedTitle, workspace: workspace === undefined ? '' : String(workspace.title ?? workspace.path ?? '') }
  }

  /**
   * 确保「一号」会话在位。
   *
   * 判据顺序：状态里记的 id → 标题完全一致 → 建一条并改名。
   * 为什么要记 id：用户随时可能把「一号」改名，只按标题找会突然"找不到入口"。
   */
  const ensureOne = async (signal) => {
    const state = store.read()

    if (typeof state.oneId === 'string' && state.oneId !== '') {
      const resolved = await resolveTarget(state.oneId, signal)
      if (resolved.found) {
        return { id: state.oneId, title: resolved.title || oneTitle, created: false }
      }
    }

    const rows = await listRows(signal, { fresh: true })
    const byTitle = (Array.isArray(rows) ? rows : []).find((row) => normalizeRow(row)?.title === oneTitle)
    if (byTitle !== undefined) {
      const id = byTitle.sessionId
      store.patch((s) => {
        s.oneId = id
      })
      log('one: 按标题认回了已有一号会话 ' + id)
      return { id, title: oneTitle, created: false }
    }

    const cwd = String(settings.oneDir ?? '')
    const created = await createAttachedSession({ title: oneTitle, cwd })
    if (!created.ok) return { id: '', title: oneTitle, created: false, error: created.error }

    store.patch((s) => {
      s.oneId = created.sessionId
    })
    store.ledger({ kind: 'one/created', sessionId: created.sessionId, workspace: created.workspace })
    log('one: 新建一号会话 ' + created.sessionId + '（工作区：' + created.workspace + '）')

    return { id: created.sessionId, title: oneTitle, created: true }
  }
  //#endregion

  //#region 知识图谱
  const refreshGraph = async ({ fresh = true, signal } = {}) => {
    const rows = await listRows(signal, { fresh })
    if (!Array.isArray(rows)) return graph
    const next = buildGraph({ rows, previous: graph })
    const addedIds = Array.isArray(next.addedIds) ? next.addedIds : []
    graph = next
    persistGraph(true)
    if (addedIds.length > 0) {
      log('wiki: 新增 ' + addedIds.length + ' 个会话节点')
      // 只写新节点的页：每来一个新会话就重写 340 个文件是没必要的
      for (const id of addedIds) persistSessionPage(id)
    }
    return graph
  }

  /** 后台补摘要：只补最近的、还没补够次数的；每条给一个时间预算。 */
  const enrichOnce = async (signal) => {
    const now = Date.now()
    const maxAge = Math.max(1, Number(settings.enrichDays) || 14) * 24 * 3600_000
    const candidates = Object.values(graph.nodes ?? {})
      .filter((node) => {
        if (node.gone === true || node.blank === true) return false
        if ((node.enrich?.attempts ?? 0) >= Math.max(1, Number(settings.enrichAttempts) || 2)) return false
        if (typeof node.updatedAt === 'number' && now - node.updatedAt > maxAge) return false
        return typeof node.topic !== 'string' || node.topic === ''
      })
      .sort((a, b) => (b.updatedAt ?? 0) - (a.updatedAt ?? 0))
      .slice(0, Math.max(1, Number(settings.enrichBatch) || 2))

    if (candidates.length === 0) return 0

    let done = 0
    for (const node of candidates) {
      let events
      try {
        events = await eventsOfSession(node.id, signal)
      } catch {
        events = undefined
      }

      const patchNode = (fields) => {
        applyEnrichment(graph, node.id, fields)
        persistSessionPage(node.id)
        done += 1
      }

      if (!Array.isArray(events)) {
        // 读不到也记一次尝试，否则同一条会永远排在最前面反复试
        graph.nodes[node.id] = { ...node, enrich: { attempts: (node.enrich?.attempts ?? 0) + 1, at: Date.now() } }
        continue
      }

      const messages = messagesOfEvents(events, 400)
      const firstUser = messages.find((row) => row.role === 'user')?.text
      const lastAssistant = [...messages].reverse().find((row) => row.role === 'assistant')?.text
      const tools = [
        ...new Set(
          (Array.isArray(events) ? events : [])
            .filter((event) => event?.type === 'tool/call' && typeof event?.data?.name === 'string')
            .map((event) => event.data.name),
        ),
      ].slice(0, 20)

      patchNode({
        topic: clip(firstUser, 300),
        lastAgent: clip(lastAssistant, 200),
        tools,
      })
    }

    if (done > 0) {
      persistGraph(true)
      log('wiki: 补了 ' + done + ' 条会话摘要')
    }
    return done
  }
  //#endregion

  //#region 派发 / 审批 / 监管
  const notifyOne = async (text) => {
    const state = store.read()
    if (settings.notifyOne === false) return false
    if (typeof state.oneId !== 'string' || state.oneId === '') return false
    const controller = serviceOf(ctx, 'sessionController')
    if (controller === undefined || typeof controller.prompt !== 'function') return false
    try {
      await controller.prompt(
        {
          requestId: randomUUID(),
          sessionId: state.oneId,
          mode: 'queue',
          content: [{ type: 'text', text }],
        },
        new AbortController().signal,
      )
      return true
    } catch {
      return false
    }
  }

  const pushNotice = (entry) => {
    store.patch((s) => {
      s.notices = [{ at: Date.now(), ...entry }, ...s.notices].slice(0, 100)
    })
    store.ledger({ kind: 'notice', ...entry })
  }

  /** 真派：把一段文字塞进目标会话队列，并记台账。 */
  const dispatch = async ({ sessionId, text, sessionTitle = '', reason = '', via = 'tool' }) => {
    const target = await resolveTarget(sessionId)
    if (!target.found) {
      return { ok: false, code: 'SESSION_NOT_FOUND', error: '找不到这个会话（session_id = ' + sessionId + '），绝不猜目标。' }
    }

    const controller = serviceOf(ctx, 'sessionController')
    if (controller === undefined || typeof controller.prompt !== 'function') {
      return { ok: false, code: 'SEND_UNAVAILABLE', error: '当前部署没有 ctx.sessionController.prompt，发不出去。' }
    }

    const live = liveSessionOf(ctx, sessionId)
    let baseSeq = -1
    try {
      const events = live !== undefined && typeof live.snapshotEvents === 'function' ? live.snapshotEvents() : undefined
      if (Array.isArray(events) && events.length > 0) baseSeq = events[events.length - 1].seq ?? events.length - 1
    } catch {
      /* 拿不到就从 -1 开始，最多把上一次回答也当成结果 */
    }

    try {
      await controller.prompt(
        {
          requestId: randomUUID(),
          sessionId,
          mode: 'queue',
          content: [{ type: 'text', text }],
        },
        new AbortController().signal,
      )
    } catch (failure) {
      return {
        ok: false,
        code: 'PROMPT_FAILED',
        error: '消息没能进入目标会话：' + messageOf(failure),
        session_id: sessionId,
      }
    }

    const now = Date.now()
    const id = shortId()
    store.patch((s) => {
      s.dispatches = [
        {
          id,
          sessionId,
          sessionTitle: sessionTitle || target.title || '',
          text: String(text).slice(0, 2000),
          reason,
          via,
          status: 'dispatched',
          createdAt: now,
          updatedAt: now,
          startedAt: 0,
          lastSeq: baseSeq,
          baseSeq,
          idleTicks: 0,
          result: '',
        },
        ...s.dispatches,
      ]
    })
    store.ledger({ kind: 'dispatch', id, sessionId, title: sessionTitle || target.title, via })
    rowsCache = undefined

    return {
      ok: true,
      dispatch_id: id,
      session_id: sessionId,
      session_title: sessionTitle || target.title || '',
      status: 'dispatched',
      note:
        '已派给「' + (sessionTitle || target.title || sessionId) + '」（' + id + '）。' +
        '监管会在它干完后回报；要看进度用 one_tasks。',
    }
  }

  /** 申请开新会话：只记申请 + 通知，不建。 */
  const requestSession = ({ title, task, reason }) => {
    const now = Date.now()
    const id = shortId()
    store.patch((s) => {
      s.approvals = [
        {
          id,
          title: String(title || task || '').slice(0, 60),
          task: String(task || ''),
          reason: String(reason || ''),
          status: 'pending',
          createdAt: now,
          expiresAt: now + 30 * 60_000,
        },
        ...s.approvals,
      ]
    })
    store.ledger({ kind: 'approval/request', id, title })
    pushNotice({ kind: 'approval', id, text: '一号申请新建会话「' + title + '」，等你批准。' })
    return id
  }

  /** 批准/拒绝：面板按钮、`/one allow` 命令都走这里。**模型不能自己调**。 */
  const settleApproval = async (id, decision) => {
    const state = store.read()
    const approval = state.approvals.find((row) => row.id === id)
    if (approval === undefined) return { ok: false, code: 'APPROVAL_NOT_FOUND', error: '没有这个审批 id：' + id }
    if (approval.status !== 'pending') return { ok: false, code: 'APPROVAL_SETTLED', error: '这条审批已经处理过了：' + approval.status }
    if (typeof approval.expiresAt === 'number' && approval.expiresAt < Date.now()) {
      store.patch((s) => {
        const row = s.approvals.find((item) => item.id === id)
        if (row !== undefined) row.status = 'expired'
      })
      return { ok: false, code: 'APPROVAL_EXPIRED', error: '这条审批已经过期（30 分钟），重新申请一次。' }
    }

    if (decision === 'deny') {
      store.patch((s) => {
        const row = s.approvals.find((item) => item.id === id)
        if (row !== undefined) row.status = 'denied'
      })
      store.ledger({ kind: 'approval/denied', id })
      await notifyOne('【审批结果】你申请新建的会话「' + approval.title + '」被拒绝了。换个办法，或者先问清楚再申请。')
      return { ok: true, status: 'denied', note: '已拒绝「' + approval.title + '」。' }
    }

    const created = await createAttachedSession({ title: approval.title, cwd: settings.oneDir })
    if (!created.ok) {
      return { ok: false, code: created.code ?? 'CREATE_FAILED', error: created.error ?? '建会话失败' }
    }

    store.patch((s) => {
      const row = s.approvals.find((item) => item.id === id)
      if (row !== undefined) {
        row.status = 'approved'
        row.sessionId = created.sessionId
      }
    })
    store.ledger({ kind: 'approval/approved', id, sessionId: created.sessionId })

    let dispatched
    if (String(approval.task ?? '').trim() !== '') {
      dispatched = await dispatch({
        sessionId: created.sessionId,
        text: approval.task,
        sessionTitle: created.title || approval.title,
        reason: '审批通过后由一号派入',
        via: 'approval',
      })
    }

    await notifyOne(
      '【审批结果】号主批准了新建会话「' +
        (created.title || approval.title) +
        '」。\n' +
        'session_id：' +
        created.sessionId +
        '\n' +
        (dispatched?.ok ? '第一件活已经投递进去（派发 id ' + dispatched.dispatch_id + '）。' : '第一件活没投递成功：' + (dispatched?.error ?? '（没写 task）')) +
        '\n以后要给它派活，直接用这个 session_id。',
    )

    return {
      ok: true,
      status: 'approved',
      session_id: created.sessionId,
      session_title: created.title || approval.title,
      note: '已建「' + (created.title || approval.title) + '」（' + created.sessionId + '）。',
    }
  }

  // ── 监管循环 ────────────────────────────────────────────────────────
  let ticking = false

  const tick = async () => {
    if (ticking) return
    ticking = true
    try {
      const state = store.read()
      const active = state.dispatches.filter((row) => ['dispatched', 'running', 'queued', 'stalled'].includes(row.status))
      if (active.length === 0) {
        store.patch((s) => {
          s.lastTickAt = Date.now()
        })
        return
      }

      const agents = serviceOf(ctx, 'agents')
      const now = Date.now()
      const stallMs = Math.max(1, Number(settings.stallMinutes) || 15) * 60_000
      const notices = []

      for (const row of active) {
        const agent = agents !== undefined && typeof agents.get === 'function' ? agents.get(row.sessionId) : undefined
        const running = agent !== undefined && agent.status === 'running'

        const live = liveSessionOf(ctx, row.sessionId)
        let seq
        try {
          const events = live !== undefined && typeof live.snapshotEvents === 'function' ? live.snapshotEvents() : undefined
          if (Array.isArray(events) && events.length > 0) seq = events[events.length - 1].seq
        } catch {
          /* 拿不到 seq 就只按 running 判 */
        }

        const advanced = typeof seq === 'number' && typeof row.lastSeq === 'number' && seq > row.lastSeq

        const next = { ...row, updatedAt: now }
        if (typeof seq === 'number') next.lastSeq = seq

        if (running) {
          next.idleTicks = 0
          if (row.status === 'dispatched' || row.status === 'queued') {
            next.status = 'running'
            next.startedAt = row.startedAt || now
          }
          if (advanced) next.activityAt = now
          const lastActivity = next.activityAt ?? row.activityAt ?? row.startedAt ?? row.createdAt ?? now
          if (now - lastActivity > stallMs && row.status !== 'stalled') {
            next.status = 'stalled'
            notices.push({
              kind: 'stalled',
              id: row.id,
              sessionId: row.sessionId,
              text:
                '派给「' + (row.sessionTitle || row.sessionId) + '」的活跑了 ' +
                Math.round((now - lastActivity) / 60_000) +
                ' 分钟没动静（派发 ' + row.id + '），可能卡住了。',
            })
          }
        } else {
          // 不在跑：dispatched/running 都要再确认一次，避免 prompt 刚投递、agent 还没起来的竞态
          const idleTicks = (row.idleTicks ?? 0) + 1
          next.idleTicks = idleTicks

          if (row.status === 'dispatched' && idleTicks >= 2 && now - (row.createdAt ?? now) > 15_000) {
            // 15 秒还没起来，多半是排在别的活后面了（queue 模式）
            next.status = 'queued'
          }

          if (idleTicks >= Math.max(1, Number(settings.idleTicks) || 2) && (row.status === 'running' || row.status === 'queued' || advanced)) {
            let result = ''
            try {
              const events = await eventsOfSession(row.sessionId, new AbortController().signal)
              result = lastAgentText(events, typeof row.baseSeq === 'number' ? row.baseSeq : -1) ?? ''
            } catch {
              result = ''
            }

            if (result !== '' || advanced || row.status === 'running') {
              next.status = 'done'
              next.result = result
              next.finishedAt = now
              notices.push({
                kind: 'done',
                id: row.id,
                sessionId: row.sessionId,
                text:
                  '派给「' + (row.sessionTitle || row.sessionId) + '」的活干完了（派发 ' + row.id + '）。' +
                  (result === '' ? '（它最后没留话，细节进会话里看）' : '\n结论：' + clip(result, 600)),
              })
            }
          }
        }

        if (next.status !== row.status || next.result !== row.result || advanced) {
          store.patch((s) => {
            const target = s.dispatches.find((item) => item.id === row.id)
            if (target !== undefined) Object.assign(target, next)
          })
        } else {
          store.patch((s) => {
            const target = s.dispatches.find((item) => item.id === row.id)
            if (target !== undefined) {
              target.idleTicks = next.idleTicks
              target.lastSeq = next.lastSeq
              target.updatedAt = next.updatedAt
              if (next.activityAt !== undefined) target.activityAt = next.activityAt
            }
          })
        }

        if (next.status === 'done' || next.status === 'stalled') {
          store.ledger({ kind: 'dispatch/' + next.status, id: row.id, sessionId: row.sessionId })
        }
      }

      if (notices.length > 0) {
        for (const notice of notices) pushNotice(notice)
        // 多条通知合并成一条推给一号，别一串消息轰炸它
        const merged = notices.map((notice) => '【监管】' + notice.text).join('\n\n')
        await notifyOne(merged)
      }

      store.patch((s) => {
        s.lastTickAt = Date.now()
      })
    } catch (failure) {
      log('tick failed: ' + messageOf(failure))
    } finally {
      ticking = false
    }
  }

  const timer = setInterval(() => {
    tick().catch(() => {})
  }, Math.max(2000, Number(settings.tickMs) || 5000))
  if (typeof timer.unref === 'function') timer.unref()

  // 补摘要节奏慢得多：每 20 秒一趟，每趟最多两条
  const enrichTimer = setInterval(() => {
    enrichOnce(new AbortController().signal).catch(() => {})
  }, 20_000)
  if (typeof enrichTimer.unref === 'function') enrichTimer.unref()

  // 图谱巡检：新会话、改名、运行状态都靠它落进图里（事件只是加速，不是唯一来源）
  const sweepTimer = setInterval(() => {
    refreshGraph({ fresh: true }).catch(() => {})
  }, 30_000)
  if (typeof sweepTimer.unref === 'function') sweepTimer.unref()

  ctx.effect(() => () => {
    clearInterval(timer)
    clearInterval(enrichTimer)
    clearInterval(sweepTimer)
    persistGraph(true)
  }, 'dsh-one: timers')
  //#endregion

  //#region 事件：增量更新图谱
  try {
    ctx.on('session/created', () => {
      // 新会话：先把 stub 记进图（标题可能还没有），下一轮 refreshGraph 会补上
      rowsCache = undefined
      refreshGraph({ fresh: true }).catch(() => {})
    })
    ctx.on('session/event', (session) => {
      const id = session?.id
      if (typeof id !== 'string' || graph.nodes?.[id] === undefined) return
      persistGraph()
    })
    ctx.on('agent/status', (payload) => {
      const id = payload?.agent?.session?.id
      const node = typeof id === 'string' ? graph.nodes?.[id] : undefined
      if (node !== undefined) {
        node.running = payload?.status === 'running'
      }
    })
  } catch {
    /* 事件注册失败不影响按钮，只是图谱更新慢一点 */
  }
  //#endregion

  //#region 工具
  const oneState = () => {
    const state = store.read()
    return state
  }

  /** 调用方是不是「一号」（id 或标题任一命中；标题兜底是为了用户自己改名的情况）。 */
  const isOneCaller = (exec) => {
    const session = callerSessionOf(exec)
    if (session === undefined) return false
    const state = oneState()
    if (state.oneId !== '' && session.id === state.oneId) return true
    const title = titleOfSession(ctx, session)
    return typeof title === 'string' && title.trim() === oneTitle
  }

  const requireOne = (exec) => {
    if (isOneCaller(exec)) return undefined
    const session = callerSessionOf(exec)
    const title = session === undefined ? undefined : titleOfSession(ctx, session)
    return {
      ok: false,
      code: 'FORBIDDEN',
      error:
        '只有「' + oneTitle + '」会话能执行这个动作。当前调用方是' +
        (typeof title === 'string' ? '「' + title + '」' : '（没有标题的会话）') +
        '。派活/建会话只能从一号发起；要查东西用 one_wiki / one_tasks / one_status。',
      session_id: session?.id,
    }
  }

  const guardOne = (handler) => async (args, exec) => {
    const denial = requireOne(exec)
    if (denial !== undefined) return denial
    try {
      return await handler(args === null || typeof args !== 'object' ? {} : args, exec)
    } catch (failure) {
      return { ok: false, code: 'INTERNAL_ERROR', error: messageOf(failure) }
    }
  }

  // 1. one_wiki：查图（只读，谁都能用）
  ctx.tools.register(
    defineTool({
      name: TOOL_PREFIX + 'wiki',
      description:
        '查会话知识图谱：给一段任务描述，返回最像的几条会话（标题 / id / 关键词命中理由 / 是否在跑）。' +
        '派活前先查这个，别凭印象挑会话。不传 query 时返回图谱概览。',
      parameters: {
        query: { type: 'string', description: '任务描述或关键词；省略则返回概览。' },
        limit: { type: 'number', description: '最多几条（1-20，默认 6）。' },
      },
      output: OUTPUT,
      execute: async (args) => {
        if (String(args.query ?? '').trim() === '') {
          if (Object.keys(graph.nodes ?? {}).length === 0) await refreshGraph({ fresh: true })
          const stats = graphStats(graph)
          const running = Object.values(graph.nodes ?? {})
            .filter((node) => node.gone !== true && node.running === true)
            .slice(0, 10)
            .map((node) => ({ id: node.id, title: node.title }))
          return {
            ok: true,
            stats,
            note:
              '图谱里 ' + stats.total + ' 条会话（已补摘要 ' + stats.enriched + '），关键词 ' + stats.tags + ' 个。' +
              (running.length > 0 ? '\n正在跑：' + running.map((row) => row.title || row.id).join('、') : ''),
          }
        }
        if (Object.keys(graph.nodes ?? {}).length === 0) await refreshGraph({ fresh: true })
        const state = oneState()
        const hits = queryGraph(graph, args.query, {
          limit: Math.min(20, Math.max(1, Number(args.limit) || 6)),
          exclude: state.oneId === '' ? [] : [state.oneId],
        })
        if (hits.length === 0) {
          return {
            ok: true,
            candidates: [],
            note: '图谱里没有跟「' + args.query + '」对得上的会话。要么换个说法，要么用 one_ask_session 申请开一个新会话。',
          }
        }
        const lines = hits.map(
          (hit, index) =>
            (index + 1) + '. ' + (hit.title || '（未命名）') + ' · ' + hit.id.slice(0, 8) +
            ' · 得分 ' + hit.score + (hit.running ? ' · ▶ 在跑' : '') + (hit.blank ? ' · 空会话' : '') +
            '\n   命中：' + hit.reasons.join(' / ') +
            (hit.topic ? '\n   主题：' + clip(hit.topic, 120) : ''),
        )
        return { ok: true, candidates: hits, note: lines.join('\n') }
      },
    }),
  )

  // 2. one_dispatch：派活（只有一号能用）
  ctx.tools.register(
    defineTool({
      name: TOOL_PREFIX + 'dispatch',
      description:
        '把一件活派给**已有的**目标会话（队列模式：不打断它手上的事）。' +
        'target 可以写 session_id，也可以写 "auto"——auto 会先查知识图谱挑最像的一条，挑不出来就返回候选让你确认。' +
        '要开新会话必须先 one_ask_session 申请，不能直接建。',
      parameters: {
        target: { type: 'string', required: true, description: 'session_id 或 "auto"。' },
        text: { type: 'string', required: true, description: '要它做的事。写清楚交付物与验收标准。' },
        title: { type: 'string', description: '可选：这条派活的短标题（监管回报时用）。' },
      },
      output: OUTPUT,
      execute: guardOne(async (args) => {
        const text = String(args.text ?? '')
        if (text.trim() === '') return { ok: false, code: 'EMPTY_TEXT', error: 'text 不能是空的。' }

        const wanted = String(args.target ?? '').trim()
        if (wanted === '') return { ok: false, code: 'MISSING_TARGET', error: 'target 必填（session_id 或 "auto"）。' }

        if (wanted.toLowerCase() !== 'auto') {
          return dispatch({ sessionId: wanted, text, sessionTitle: String(args.title ?? ''), via: 'tool:target' })
        }

        if (Object.keys(graph.nodes ?? {}).length === 0) await refreshGraph({ fresh: true })
        const state = oneState()
        const hits = queryGraph(graph, text + ' ' + String(args.title ?? ''), {
          limit: 5,
          exclude: state.oneId === '' ? [] : [state.oneId],
        })
        const best = hits[0]
        if (best === undefined || best.score < 2) {
          return {
            ok: false,
            code: 'NO_GOOD_TARGET',
            error: '图谱里没有足够像的目标会话（最好的一条得分 ' + (best?.score ?? 0) + '）。',
            candidates: hits,
            note:
              '没有足够匹配的会话。别硬派——要么看完候选后明确指定一个 session_id，' +
              '要么用 one_ask_session 申请开一个新会话。',
          }
        }

        const routed = await dispatch({
          sessionId: best.id,
          text,
          sessionTitle: String(args.title ?? '') || best.title,
          reason: 'auto：命中 ' + best.reasons.slice(0, 4).join(' / '),
          via: 'tool:auto',
        })
        if (routed.ok) {
          routed.note =
            '按图谱自动派给「' + (best.title || best.id) + '」（得分 ' + best.score + '，命中 ' +
            best.reasons.slice(0, 4).join(' / ') + '）。派发 id ' + routed.dispatch_id + '。'
        }
        return routed
      }),
    }),
  )

  // 3. one_ask_session：申请开新会话（只有一号能用；建不建由人决定）
  ctx.tools.register(
    defineTool({
      name: TOOL_PREFIX + 'ask_session',
      description:
        '申请新建一个会话。**不会立刻创建**——返回 approval_id，等号主在面板点"批准"或在聊天里打 /one allow <id>。' +
        '现有的活派得下就别开新的：会话越多越吵。',
      parameters: {
        title: { type: 'string', required: true, description: '新会话的标题（会写进知识图谱，起得越具体越好）。' },
        task: { type: 'string', description: '建成后第一件活（可空：先建会话，晚点再派）。' },
        reason: { type: 'string', description: '为什么要新开：现有会话为什么不适合。' },
      },
      output: OUTPUT,
      execute: guardOne(async (args) => {
        const title = String(args.title ?? '').trim()
        if (title === '') return { ok: false, code: 'EMPTY_TITLE', error: 'title 不能是空的。' }
        const id = requestSession({ title, task: String(args.task ?? ''), reason: String(args.reason ?? '') })
        return {
          ok: true,
          approval_id: id,
          status: 'pending',
          note:
            '已提交申请（审批 id ' + id + '），等号主批准。批准后我会收到通知，并把第一件活投进去。' +
            '现在可以继续做别的，别反复申请。',
        }
      }),
    }),
  )

  // 4. one_tasks：派发台账
  ctx.tools.register(
    defineTool({
      name: TOOL_PREFIX + 'tasks',
      description: '看派发台账：每条派活的会话、状态（dispatched / queued / running / done / stalled）、结论摘要。只读。',
      parameters: {
        status: { type: 'string', description: '可选：只看某个状态。' },
        limit: { type: 'number', description: '最多几条（1-50，默认 12）。' },
      },
      output: OUTPUT,
      execute: async (args) => {
        const state = oneState()
        const wanted = String(args.status ?? '').trim()
        const limit = Math.min(50, Math.max(1, Number(args.limit) || 12))
        const rows = state.dispatches
          .filter((row) => wanted === '' || row.status === wanted)
          .slice(0, limit)
          .map((row) => ({
            id: row.id,
            session_id: row.sessionId,
            session_title: row.sessionTitle,
            text: clip(row.text, 120),
            status: row.status,
            created_at: isoOf(row.createdAt),
            updated_at: isoOf(row.updatedAt),
            result: clip(row.result, 300),
          }))

        const counts = {}
        for (const row of state.dispatches) counts[row.status] = (counts[row.status] ?? 0) + 1

        return {
          ok: true,
          dispatches: rows,
          stats: counts,
          note:
            rows.length === 0
              ? '台账是空的：还没派过活。'
              : rows
                  .map(
                    (row) =>
                      '· ' + row.id + ' [' + row.status + '] ' + (row.session_title || row.session_id.slice(0, 8)) +
                      ' — ' + (row.text ?? '') + (row.result ? '\n  结论：' + row.result : ''),
                  )
                  .join('\n'),
        }
      },
    }),
  )

  // 5. one_status：整体状态
  ctx.tools.register(
    defineTool({
      name: TOOL_PREFIX + 'status',
      description: '一号的整体状态：模式、一号会话、图谱规模、进行中的派活、待批审批。只读。',
      parameters: {},
      output: OUTPUT,
      execute: async () => {
        const state = oneState()
        const stats = graphStats(graph)
        const active = state.dispatches.filter((row) => ['dispatched', 'queued', 'running', 'stalled'].includes(row.status))
        const pending = state.approvals.filter((row) => row.status === 'pending')
        return {
          ok: true,
          stats: { mode: state.mode, oneId: state.oneId, active: active.length, pending: pending.length, ...stats },
          note:
            '模式：' + state.mode + '（' + (state.mode === 'one' ? '只留一号，其余会话在面板列表里' : '普通 DSH') + '）\n' +
            '一号会话：' + (state.oneId || '（还没建）') + '\n' +
            '图谱：' + stats.total + ' 条会话 / ' + stats.tags + ' 个关键词 / 已补摘要 ' + stats.enriched + ' 条\n' +
            '进行中派活：' + active.length + (active.length > 0 ? '（' + active.map((row) => row.id + ':' + row.status).join('、') + '）' : '') + '\n' +
            '待批审批：' + pending.length + (pending.length > 0 ? '（' + pending.map((row) => row.id + ' ' + row.title).join('、') + '）' : ''),
        }
      },
    }),
  )
  //#endregion

  //#region 命令（不经过模型，是"人批准"的唯一入口）
  const commands = serviceOf(ctx, 'commands')
  if (commands !== undefined && typeof commands.register === 'function') {
    const HELP = [
      '一号命令：',
      '  /one                状态',
      '  /one on|off         开/关一号模式（关掉＝侧栏恢复显示所有会话）',
      '  /one tasks          派发台账',
      '  /one wiki <关键词>   查知识图谱',
      '  /one allow <id>     批准开新会话',
      '  /one deny <id>      拒绝',
      '  /one pending        待批列表',
      '  /one dispatch <会话id> <文字>   手动派活（不经模型）',
      '  /one rebuild        立刻重建知识图谱',
    ].join('\n')

    const reply = (text) => ({ kind: 'success', text })
    const fail = (text) => ({ kind: 'error', text })

    try {
      commands.register({
        name: 'one',
        description: '一号：状态 / 模式 / 派发台账 / 知识图谱 / 审批',
        input: { hint: 'on|off|tasks|wiki <关键词>|allow <id>|deny <id>|pending|dispatch <id> <文字>|rebuild' },
        handler: async (invocation) => {
          const raw = String(invocation?.rawInput ?? '').trim()
          const [verb, ...rest] = raw === '' ? ['status'] : raw.split(/\s+/)
          const tail = rest.join(' ')

          try {
            if (verb === 'on' || verb === 'off') {
              const mode = verb === 'on' ? 'one' : 'normal'
              store.patch((s) => {
                s.mode = mode
                s.modeSetAt = Date.now()
              })
              store.ledger({ kind: 'mode', mode, by: 'command' })
              return reply(
                mode === 'one'
                  ? '一号模式已开：侧栏只留「一号」，其余会话在它的面板里看。'
                  : '一号模式已关：所有会话恢复正常显示。',
              )
            }

            if (verb === 'tasks') {
              const state = oneState()
              if (state.dispatches.length === 0) return reply('台账是空的。')
              return reply(
                state.dispatches
                  .slice(0, 15)
                  .map((row) => '· ' + row.id + ' [' + row.status + '] ' + (row.sessionTitle || row.sessionId.slice(0, 8)) + ' — ' + clip(row.text, 60))
                  .join('\n'),
              )
            }

            if (verb === 'wiki') {
              if (tail === '') return fail('用法：/one wiki <关键词>')
              if (Object.keys(graph.nodes ?? {}).length === 0) await refreshGraph({ fresh: true })
              const hits = queryGraph(graph, tail, { limit: 8 })
              if (hits.length === 0) return reply('没找到对得上的会话。')
              return reply(hits.map((hit, index) => (index + 1) + '. ' + (hit.title || hit.id) + ' · ' + hit.id.slice(0, 8) + ' · ' + hit.reasons.slice(0, 3).join('/')).join('\n'))
            }

            if (verb === 'pending') {
              const pending = oneState().approvals.filter((row) => row.status === 'pending')
              if (pending.length === 0) return reply('没有待批的。')
              return reply(pending.map((row) => '· ' + row.id + ' 「' + row.title + '」' + (row.reason ? ' — ' + clip(row.reason, 80) : '')).join('\n'))
            }

            if (verb === 'allow' || verb === 'deny') {
              if (tail === '') return fail('用法：/one ' + verb + ' <审批id>')
              const outcome = await settleApproval(tail.trim(), verb === 'allow' ? 'allow' : 'deny')
              return outcome.ok ? reply(outcome.note ?? '已处理。') : fail(outcome.error ?? '处理失败')
            }

            if (verb === 'dispatch') {
              const sessionId = rest[0] ?? ''
              const text = rest.slice(1).join(' ')
              if (sessionId === '' || text === '') return fail('用法：/one dispatch <会话id> <文字>')
              const outcome = await dispatch({ sessionId, text, via: 'command' })
              return outcome.ok ? reply(outcome.note) : fail(outcome.error ?? '派发失败')
            }

            if (verb === 'rebuild') {
              await refreshGraph({ fresh: true })
              const stats = graphStats(graph)
              return reply('图谱已重建：' + stats.total + ' 条会话 / ' + stats.tags + ' 个关键词。')
            }

            if (verb === 'status' || verb === 'help' || verb === '') {
              const state = oneState()
              const stats = graphStats(graph)
              const active = state.dispatches.filter((row) => ['dispatched', 'queued', 'running', 'stalled'].includes(row.status))
              const pending = state.approvals.filter((row) => row.status === 'pending')
              return reply(
                '模式：' + state.mode + '\n' +
                  '一号会话：' + (state.oneId || '（还没建）') + '\n' +
                  '图谱：' + stats.total + ' 条 / ' + stats.tags + ' 个关键词 / 已补摘要 ' + stats.enriched + '\n' +
                  '进行中派活：' + active.length + '　待批审批：' + pending.length + '\n\n' + HELP,
              )
            }

            return fail('不认识的子命令：' + verb + '\n\n' + HELP)
          } catch (failure) {
            return fail('命令执行失败：' + messageOf(failure))
          }
        },
      })
    } catch (failure) {
      log('commands.register 失败：' + messageOf(failure))
    }
  }
  //#endregion

  //#region HTTP：面板的数据通道
  /**
   * 面板每几秒拉一次 /state，而它做的是「认人 + 读清单 + 序列化几百条会话」。
   * 两个客户端（标签页 + 悬浮球）各自轮询时，不加缓存就是 ×2 的无谓开销。
   * 2 秒的缓存既够新鲜，也把这类重复请求压成一次。
   */
  let snapshotCache = { at: 0, body: undefined }

  const snapshot = async (signal) => {
    const state = oneState()
    const rows = await listRows(signal, { fresh: false })
    const nodes = Object.values(graph.nodes ?? {})
      .filter((node) => node.gone !== true)
      .sort((a, b) => (b.updatedAt ?? 0) - (a.updatedAt ?? 0))

    return {
      at: new Date().toISOString(),
      mode: state.mode,
      one: { id: state.oneId, title: oneTitle },
      stats: graphStats(graph),
      sessions: nodes.slice(0, 300).map((node) => ({
        id: node.id,
        title: node.title,
        cwd: node.cwd,
        running: node.running === true,
        blank: node.blank === true,
        updatedAt: node.updatedAt ?? 0,
        topic: clip(node.topic, 200) ?? '',
        tags: (node.tags ?? []).slice(0, 8),
        isOne: node.id === state.oneId,
      })),
      dispatches: state.dispatches.slice(0, 40),
      approvals: state.approvals.filter((row) => row.status === 'pending').slice(0, 20),
      notices: state.notices.slice(0, 20),
      ledger: store.ledgerTail(20),
      hasRows: Array.isArray(rows),
    }
  }

  if (settings.web !== false && typeof ctx.inject === 'function') {
    ctx.inject(['webServer'], (webCtx) => {
      const server = webCtx.webServer ?? serviceOf(webCtx, 'webServer')
      if (server === undefined || typeof server.register !== 'function') return

      webCtx.effect(
        () =>
          server.register({
            kind: 'prefix',
            path: ROUTE,
            handler: async (req, res) => {
              const json = (code, body) => {
                res.writeHead(code, { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' })
                res.end(JSON.stringify(body))
              }

              let pathname = '/'
              try {
                pathname = new URL(String(req.url ?? '/'), 'http://localhost').pathname.replace(ROUTE, '') || '/'
              } catch {
                pathname = '/'
              }
              const method = String(req.method ?? 'GET').toUpperCase()
              const signal = new AbortController().signal

              try {
                // 面板首要接口：一次拿全
                if (pathname === '/state' && method === 'GET') {
                  const now = Date.now()
                  if (snapshotCache.body !== undefined && now - snapshotCache.at < 2000) {
                    json(200, snapshotCache.body)
                    return
                  }
                  await ensureOne(signal)
                  if (Object.keys(graph.nodes ?? {}).length === 0) await refreshGraph({ fresh: true, signal })
                  const body = await snapshot(signal)
                  snapshotCache = { at: now, body }
                  json(200, body)
                  return
                }

                // 调试：客户端模块表里到底有哪些包（排查 client.js 没进 wire 的问题）
                if (pathname === '/debug/client-modules' && method === 'GET') {
                  const clientModules = serviceOf(ctx, 'clientModules')
                  if (clientModules === undefined || typeof clientModules.graph !== 'function') {
                    json(503, { ok: false, code: 'NO_CLIENT_MODULES' })
                    return
                  }
                  try {
                    const graph = clientModules.graph()
                    json(200, { ok: true, graph: JSON.parse(JSON.stringify(graph ?? {})) })
                  } catch (failure) {
                    json(500, { ok: false, error: messageOf(failure) })
                  }
                  return
                }

                if (pathname === '/wiki' && method === 'GET') {
                  const url = new URL(String(req.url ?? '/'), 'http://localhost')
                  const query = url.searchParams.get('q') ?? ''
                  if (Object.keys(graph.nodes ?? {}).length === 0) await refreshGraph({ fresh: true, signal })
                  const hits = queryGraph(graph, query, { limit: 20 })
                  json(200, { ok: true, query, hits })
                  return
                }

                if (pathname === '/session' && method === 'GET') {
                  const url = new URL(String(req.url ?? '/'), 'http://localhost')
                  const id = url.searchParams.get('id') ?? ''
                  if (id === '') {
                    json(400, { ok: false, code: 'MISSING_ID' })
                    return
                  }
                  const events = await eventsOfSession(id, signal)
                  json(200, {
                    ok: Array.isArray(events),
                    messages: messagesOfEvents(events ?? [], 40),
                  })
                  return
                }

                if (method === 'POST') {
                  const raw = await readRequestBody(req)
                  let body = {}
                  try {
                    body = raw === '' ? {} : JSON.parse(raw)
                  } catch {
                    json(400, { ok: false, code: 'BAD_JSON' })
                    return
                  }

                  // 任何写动作都让面板下一次轮询拿到新状态
                  snapshotCache = { at: 0, body: undefined }

                  if (pathname === '/mode') {
                    const mode = body?.mode === 'normal' ? 'normal' : 'one'
                    store.patch((s) => {
                      s.mode = mode
                      s.modeSetAt = Date.now()
                    })
                    store.ledger({ kind: 'mode', mode, by: 'panel' })
                    json(200, { ok: true, mode })
                    return
                  }

                  if (pathname === '/approve') {
                    const id = String(body?.id ?? '')
                    const decision = body?.decision === 'deny' ? 'deny' : 'allow'
                    const outcome = await settleApproval(id, decision)
                    json(outcome.ok ? 200 : 400, outcome)
                    return
                  }

                  if (pathname === '/dispatch') {
                    const sessionId = String(body?.sessionId ?? '')
                    const text = String(body?.text ?? '')
                    if (sessionId === '' || text.trim() === '') {
                      json(400, { ok: false, code: 'MISSING_FIELDS' })
                      return
                    }
                    const outcome = await dispatch({ sessionId, text, via: 'panel' })
                    json(outcome.ok ? 200 : 400, outcome)
                    return
                  }

                  if (pathname === '/rebuild') {
                    await refreshGraph({ fresh: true, signal })
                    json(200, { ok: true, stats: graphStats(graph) })
                    return
                  }

                  if (pathname === '/notices/clear') {
                    store.patch((s) => {
                      s.notices = []
                    })
                    json(200, { ok: true })
                    return
                  }

                  json(404, { ok: false, code: 'NOT_FOUND', path: pathname })
                  return
                }

                json(404, { ok: false, code: 'NOT_FOUND', path: pathname })
              } catch (failure) {
                json(500, { ok: false, code: 'INTERNAL_ERROR', error: messageOf(failure) })
              }
            },
          }),
        'dsh-one: routes',
      )
    })
  }
  //#endregion

  // 启动后第一件事：认人 + 建图（不阻塞加载，失败只写审计）
  setTimeout(() => {
    ensureOne(new AbortController().signal)
      .then(() => refreshGraph({ fresh: true }))
      .catch((failure) => log('boot failed: ' + messageOf(failure)))
  }, 1500)

  // 给测试/外部脚本用
  return { store, graph: () => graph, dispatch }
}
