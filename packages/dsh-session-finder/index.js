/**
 * dsh-session-finder —— 会话检索器（主机半边）。
 *
 * 要解决的问题：会话太多（这台机器 300+ 条），想找"某件事在哪条会话里聊过"，
 * 只能挨条点开看。DSH 自带的 event 检索在中文上不可用（FTS5 `unicode61` 把整串汉字
 * 当一个 token，实测 `MATCH '会话检索'` 命中 0），磁盘上也没有已建好的索引。
 *
 * 做法：
 *   1. **自己的 SQLite FTS5 索引**，写入前把文本切成「汉字二元组 + 每个汉字串首字 +
 *      拉丁词」（lib/tokenize.js），查询用同一套规则切词再 OR 起来交给 BM25。
 *   2. **JEV 做意图路由**（lib/jev.js）：一次调用判三件事——意图（话题/原句/工具/时间）、
 *      检索范围（是否含工具调用）、时间窗口；然后把意图翻译成查询计划
 *      （AND/OR、role 过滤、时间下限）。判不出来就退回启发式规则，不让检索卡死。
 *   3. 排序 = BM25 × 时间衰减；结果按会话分组，每组给命中最强的几轮 + 命中片段。
 *
 * 索引是派生物：删掉 `storages/session-finder.sqlite` 即可重建，会话日志只读不写。
 */
import { existsSync, mkdirSync, statSync } from 'node:fs'
import { createRequire } from 'node:module'
import { homedir } from 'node:os'
import { dirname, join } from 'node:path'

import { defineTool } from '@deepseek-ai/dsh-tools'

import { createJev } from './lib/jev.js'
import { indexTokens, makeSnippet, queryTokens } from './lib/tokenize.js'

/** node:sqlite 只能同步取；ESM 里用 createRequire 拿它（Node 22+ 才有）。 */
const nodeRequire = createRequire(import.meta.url)

export const name = 'session-finder'

export const inject = ['tools']

const ROUTE = '/dsh-session-finder'

const DEFAULTS = {
  sources: { user: true, assistant: true, tool: true },
  indexBatch: 2,
  indexBudgetMs: 2500,
  tickMs: 15_000,
  jev: true,
  recencyHalfLifeDays: 45,
  // 每条会话最多索引多少轮：**保留最近的**（长会话的前几千轮对"这事在哪聊过"帮助有限，
  // 而尾部正是最近的工作；短的会话本来就全在里面）
  maxDocsPerSession: 1000,
  // 单轮文本上限：超长一轮（贴日志/贴代码）只留开头，避免索引被单条消息撑爆
  docTextLimit: 2000,
  // 单条会话读取上限：冷会话要解压 zstd，个别几十 MB 的会卡住整个建库流程
  readTimeoutMs: 12_000,
  dbPath: '',
}

//#region 小工具
const serviceOf = (ctx, key) => {
  try {
    return typeof ctx.get === 'function' ? ctx.get(key) : undefined
  } catch {
    return undefined
  }
}

const messageOf = (failure) => (failure instanceof Error ? failure.message : String(failure))

const dshHome = () => {
  const fromEnv = typeof process.env.DSH_HOME === 'string' ? process.env.DSH_HOME.trim() : ''
  if (fromEnv !== '') return fromEnv
  for (const candidate of [join('D:', 'github_project', 'ZhaoWen_GitHub维护', 'dsh', 'home'), join(homedir(), '.dsh')]) {
    try {
      if (existsSync(join(candidate, 'profiles'))) return candidate
    } catch {
      /* 下一个 */
    }
  }
  return join(homedir(), '.dsh')
}

/** 一条 message 的纯文本（content 是 block 数组）。 */
const textOfMessage = (message) => {
  if (message === null || typeof message !== 'object') return ''
  const content = message.content
  if (!Array.isArray(content)) return ''
  const parts = []
  for (const block of content) {
    if (block !== null && typeof block === 'object' && block.type === 'text' && typeof block.text === 'string') {
      parts.push(block.text)
    }
  }
  return parts.join(' ').trim()
}

/** 给"可能卡住"的异步操作加硬上限：冷会话解压没有超时，一个坏会话会卡住整个建库。 */
const withTimeout = async (promise, ms, label) => {
  let timer
  try {
    return await Promise.race([
      promise,
      new Promise((_resolve, reject) => {
        timer = setTimeout(() => reject(new Error((label || 'op') + ' 超时 ' + ms + 'ms')), ms)
        if (typeof timer.unref === 'function') timer.unref()
      }),
    ])
  } finally {
    if (timer !== undefined) clearTimeout(timer)
  }
}

const isoOf = (ms) => {
  if (typeof ms !== 'number' || !Number.isFinite(ms) || ms <= 0) return ''
  try {
    return new Date(ms).toISOString()
  } catch {
    return ''
  }
}

const baseName = (p) => {
  const value = String(p || '').replace(/[\\/]+$/, '')
  if (value === '') return ''
  const parts = value.split(/[\\/]/)
  return parts[parts.length - 1] || value
}
//#endregion

//#region 意图路由
/**
 * 启发式兜底：JEV 不可用（没 key / 超时 / 校验不过）时用它。
 * 规则少而硬，宁可判成"话题"也不要瞎过滤——错过滤比不排好序更伤。
 */
const heuristicIntent = (query) => {
  const text = String(query ?? '')
  const quoted = /[「『“"][^」』”"]{2,}[」』”"]/.test(text)
  const wantsTool = /(工具|命令|脚本|跑过|执行|调用|改过|文件)/.test(text)
  const recent = /(今天|昨天|前天|这几天|最近|上周|上个月|本周)/.test(text)
  const windowKind = /(今天|昨天|前天|这几天)/.test(text) ? 'week' : /(上周|最近)/.test(text) ? 'month' : /(上个月)/.test(text) ? 'quarter' : 'any'
  return {
    source: 'heuristic',
    intent: quoted ? 'exact' : wantsTool ? 'tool' : recent ? 'time' : 'topic',
    scope: wantsTool ? 'all' : 'text',
    window: windowKind,
    // 不写 confidence: undefined —— DSH 工具输出必须是无损 JSON，
    // 带值为 undefined 的键会让会话报 `value is not lossless JSON`。
    // 启发式本来就算不出置信度，干脆不出现这个键。
  }
}

const INTENT_CRITERIA = {
  topic: '想找聊过某个主题、某个项目、某件事的会话，但记不清原话',
  exact: '记得一句原话或一个短语，想找它出现在哪条会话的哪一轮',
  tool: '想找用过某个工具、跑过某条命令、改过某个文件的会话',
  time: '主要按时间范围找：最近几天/某段时间里做了什么',
}

const SCOPE_CRITERIA = {
  text: '只看人说的话和助手的回复',
  all: '也看工具调用（命令、参数、文件名）',
}

const WINDOW_CRITERIA = {
  any: '不限时间',
  week: '最近 7 天',
  month: '最近 30 天',
  quarter: '最近 90 天',
}

const routeIntent = async (jev, query, catalogSample, candidates = [], log = () => {}) => {
  if (jev === false) return heuristicIntent(query)
  try {
    const state = {
      now: new Date().toISOString(),
      user_query: query,
      // 只给标题样本：state 是开销大头，塞整篇会话会白花钱
      recent_sessions: catalogSample,
    }
    const questions = {
      intent: { type: 'choice', instructions: '这条检索的主要意图是哪一类？', criteria: INTENT_CRITERIA },
      scope: { type: 'choice', instructions: '检索范围要不要包含工具调用？', criteria: SCOPE_CRITERIA },
      window: { type: 'choice', instructions: '有没有隐含的时间范围？', criteria: WINDOW_CRITERIA },
    }
    // 查询词筛选：每个候选词一个 noul 问题（同一次调用里，边际成本≈0）。
    // 依据是 weflow 的实测：JEV 排序不可靠，但"在给定候选里做选择"很准——
    // 它能稳定留下真正的查询词、否掉 n-gram 碎片（「是怎」「做一」这种）。
    const terms = candidates.slice(0, 12)
    terms.forEach((token, index) => {
      // 契约要求 noul 必须带 criteria 或 instructions（实测：只给 prompt 会被 400 拒），
      // 所以两个都给：criteria 用来把"什么算关键词"讲清楚。
      questions['t' + index] = {
        type: 'noul',
        instructions:
          '判断候选词「' + token + '」是否值得用来检索会话记录。' +
          '它是用户查询里的一个可能关键词；如果它只是把两个相邻字硬拼起来的碎片（如「是怎」「做一」「么做」），应当判否。',
        criteria: {
          true: '这是一个真实、可检索的语义单元（名词/动词/项目名/工具名/术语）',
          false: '只是相邻字拼起来的碎片，或纯虚词组合',
        },
      }
    })
    const startedAt = Date.now()
    const decided = await jev.decide(state, questions)
    const usage = decided.usage ?? {}
    log(
      'jev ok ' +
        (Date.now() - startedAt) +
        'ms intent=' +
        String(decided.answers.intent?.choice) +
        ' in=' +
        String(usage.input_tokens ?? usage.prompt_tokens ?? '?') +
        ' out=' +
        String(usage.output_tokens ?? usage.completion_tokens ?? '?'),
    )
    const intent = decided.answers.intent?.choice
    const scope = decided.answers.scope?.choice
    const window = decided.answers.window?.choice
    const kept = []
    let missingTermFields = 0
    terms.forEach((token, index) => {
      const answer = decided.answers['t' + index]
      // noul 的答案可能是 {noul: 0.53} 也可能是裸数字，两种都认
      const value = Number(typeof answer === 'number' ? answer : answer?.noul)
      if (!Number.isFinite(value)) {
        missingTermFields += 1
        return
      }
      if (value >= 0.5) kept.push(token)
    })
    if (missingTermFields > 0) log('jev term-select: ' + missingTermFields + ' 个候选缺 noul 字段（契约不符，按保留处理）')

    const confidence = intent === undefined ? undefined : decided.answers.intent?.probabilities?.[intent]
    return {
      source: 'jev',
      intent: intent in INTENT_CRITERIA ? intent : 'topic',
      scope: scope in SCOPE_CRITERIA ? scope : 'text',
      window: window in WINDOW_CRITERIA ? window : 'any',
      // 没拿到概率就不出现这个键（不能是 undefined，否则输出不是无损 JSON）
      ...(confidence === undefined ? {} : { confidence }),
      // 全被否也退回全部候选：宁可多搜，不要因为一次判断把查询清空
      keptTerms: kept.length > 0 ? kept : terms,
      droppedTerms: terms.filter((token) => !kept.includes(token)),
      usage: decided.usage,
    }
  } catch (failure) {
    const fallback = heuristicIntent(query)
    fallback.error = messageOf(failure).slice(0, 160)
    log('jev fallback: ' + fallback.error)
    return fallback
  }
}

const WINDOW_DAYS = { any: 0, week: 7, month: 30, quarter: 90 }

/** 意图 → 查询计划。 */
const planOf = (intent, tokens) => ({
  // 原句意图：要求所有 token 同时命中（AND）；其余 OR 交给 BM25
  matchAll: intent.intent === 'exact',
  roles: intent.scope === 'all' ? ['user', 'assistant', 'tool'] : ['user', 'assistant'],
  sinceMs: WINDOW_DAYS[intent.window] > 0 ? Date.now() - WINDOW_DAYS[intent.window] * 86_400_000 : 0,
  tokens,
})
//#endregion

export function apply(ctx, config = {}) {
  const settings = { ...DEFAULTS, ...config }
  const sources = { ...DEFAULTS.sources, ...(config.sources ?? {}) }
  const dbPath = typeof settings.dbPath === 'string' && settings.dbPath !== ''
    ? settings.dbPath
    : join(dshHome(), 'storages', 'session-finder.sqlite')

  let db
  let dbError = ''
  try {
    mkdirSync(dirname(dbPath), { recursive: true })
    // 延迟加载：node:sqlite 在 Node 22+ 才有，缺了要能降级而不是整个插件崩
    const { DatabaseSync } = nodeRequire('node:sqlite')
    db = new DatabaseSync(dbPath)
    db.exec(`
      PRAGMA journal_mode = WAL;
      CREATE TABLE IF NOT EXISTS sessions(
        id TEXT PRIMARY KEY, title TEXT, cwd TEXT, updated_at INTEGER, docs INTEGER, indexed_at INTEGER
      );
      CREATE TABLE IF NOT EXISTS history(
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        at INTEGER, query TEXT, source TEXT, intent TEXT, window TEXT, hits INTEGER, top TEXT
      );
      CREATE INDEX IF NOT EXISTS history_at ON history(at DESC);
      CREATE VIRTUAL TABLE IF NOT EXISTS docs USING fts5(
        tokens,
        session_id UNINDEXED, seq UNINDEXED, role UNINDEXED, time UNINDEXED, text UNINDEXED,
        tokenize = 'unicode61'
      );
    `)
  } catch (failure) {
    dbError = messageOf(failure)
  }

  const jev = settings.jev === false ? false : createJev({
    envFiles: [join('D:', 'github_project', 'ZhaoWen_GitHub维护', 'qchat-cli', '.env')],
  })

  const ledger = []
  const log = (line) => {
    ledger.push({ at: new Date().toISOString(), line: String(line).slice(0, 300) })
    if (ledger.length > 200) ledger.shift()
  }

  const indexedSessions = () => {
    if (db === undefined) return new Map()
    const map = new Map()
    try {
      for (const row of db.prepare('SELECT id, updated_at FROM sessions').all()) map.set(row.id, Number(row.updated_at) || 0)
    } catch {
      /* 读不到当空 */
    }
    return map
  }

  //#region 读会话事件
  const eventsOfSession = async (sessionId, signal) => {
    const live = (() => {
      const sessions = serviceOf(ctx, 'sessions')
      try {
        return sessions !== undefined && typeof sessions.get === 'function' ? sessions.get(sessionId) : undefined
      } catch {
        return undefined
      }
    })()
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

  /** 事件 → 可检索文档（role + text）。工具结果不进索引（太大），只留名字与参数。 */
  const documentsOfEvents = (events) => {
    const docs = []
    for (const event of Array.isArray(events) ? events : []) {
      if (event === null || typeof event !== 'object') continue
      const seq = typeof event.seq === 'number' ? event.seq : docs.length
      const time = typeof event.time === 'number' ? event.time : 0

      if (event.type === 'user/message' && sources.user !== false) {
        const data = event.data
        if (data !== null && typeof data === 'object' && data.source !== undefined && data.source !== null && data.source.kind !== 'user') continue
        const text = textOfMessage(data)
        if (text !== '') docs.push({ seq, role: 'user', time, text })
        continue
      }

      if (event.type === 'assistant/message' && sources.assistant !== false) {
        if (event.surfaceOp !== undefined && event.surfaceOp !== 'append') continue
        const text = textOfMessage(event.data?.message)
        if (text !== '') docs.push({ seq, role: 'assistant', time, text })
        continue
      }

      if (event.type === 'tool/call' && sources.tool !== false) {
        const call = event.data
        if (call === null || typeof call !== 'object') continue
        const name = typeof call.name === 'string' ? call.name : ''
        if (name === '') continue
        const args = typeof call.arguments === 'string' ? call.arguments.replace(/\s+/g, ' ').slice(0, 400) : ''
        docs.push({ seq, role: 'tool', time, text: (name + ' ' + args).trim() })
      }

    }
    const limit = Math.max(50, Number(settings.maxDocsPerSession) || 1500)
    return docs.length > limit ? docs.slice(-limit) : docs
  }
  //#endregion

  //#region 索引
  let indexing = false

  const indexOneSession = async (row, signal) => {
    const sessionId = row.sessionId
    if (typeof sessionId !== 'string' || sessionId === '') return { skipped: true }

    const events = await withTimeout(
      eventsOfSession(sessionId, signal),
      Math.max(2000, Number(settings.readTimeoutMs) || 12_000),
      'readSession',
    ).catch(() => undefined)
    if (!Array.isArray(events)) return { skipped: true, reason: 'events-unavailable' }

    const docs = documentsOfEvents(events)
    const title = typeof row.title === 'string' ? row.title : row.projections?.values?.title ?? ''
    const cwd = typeof row.cwd === 'string' ? row.cwd : ''

    db.exec('BEGIN')
    try {
      db.prepare('DELETE FROM docs WHERE session_id = ?').run(sessionId)
      const insert = db.prepare('INSERT INTO docs (tokens, session_id, seq, role, time, text) VALUES (?, ?, ?, ?, ?, ?)')
      for (const doc of docs) {
        const capped = doc.text.slice(0, Math.max(200, Number(settings.docTextLimit) || 3000))
        insert.run(indexTokens(capped), sessionId, doc.seq, doc.role, doc.time, capped)
      }
      db.prepare(
        'INSERT INTO sessions (id, title, cwd, updated_at, docs, indexed_at) VALUES (?, ?, ?, ?, ?, ?) ' +
          'ON CONFLICT(id) DO UPDATE SET title=excluded.title, cwd=excluded.cwd, updated_at=excluded.updated_at, docs=excluded.docs, indexed_at=excluded.indexed_at',
      ).run(sessionId, title, cwd, Number(row.updatedAt) || Date.now(), docs.length, Date.now())
      db.exec('COMMIT')
    } catch (failure) {
      try {
        db.exec('ROLLBACK')
      } catch {
        /* 回滚失败也没别的办法 */
      }
      return { skipped: true, reason: messageOf(failure) }
    }
    return { indexed: true, docs: docs.length }
  }

  let indexingSince = 0

  const tick = async () => {
    if (db === undefined) return { skipped: true }
    if (indexing) {
      // 看门狗：真有读不出来的会话把标志占住时，超时后强制复位，否则建库永久停摆
      if (indexingSince > 0 && Date.now() - indexingSince > 90_000) {
        log('watchdog: reset indexing flag after ' + Math.round((Date.now() - indexingSince) / 1000) + 's')
        indexing = false
      } else {
        return { skipped: true, reason: 'already-indexing' }
      }
    }
    indexing = true
    indexingSince = Date.now()
    let pendingTotal = 0
    const startedAt = Date.now()
    let processed = 0
    try {
      const controller = serviceOf(ctx, 'sessionController')
      if (controller === undefined || typeof controller.list !== 'function') return { skipped: true }
      const value = await controller.list({}, new AbortController().signal)
      const rows = Array.isArray(value?.items) ? value.items : []
      const known = indexedSessions()
      // 新的/有更新的排前面
      const pending = rows
        .filter((row) => typeof row?.sessionId === 'string')
        .filter((row) => (known.get(row.sessionId) ?? 0) !== (Number(row.updatedAt) || 0))
        .sort((a, b) => (Number(b.updatedAt) || 0) - (Number(a.updatedAt) || 0))

      pendingTotal = pending.length
      for (const row of pending) {
        if (processed >= Math.max(1, Number(settings.indexBatch) || 2)) break
        if (Date.now() - startedAt > Math.max(500, Number(settings.indexBudgetMs) || 2500)) break
        const outcome = await indexOneSession(row, new AbortController().signal)
        if (outcome.indexed === true) processed += 1
        else if (outcome.reason !== undefined) log('index skip ' + String(row.sessionId).slice(0, 14) + ': ' + outcome.reason)
      }
      if (processed > 0) log('indexed ' + processed + ' sessions')
    } catch (failure) {
      log('tick failed: ' + messageOf(failure))
    } finally {
      indexing = false
      indexingSince = 0
    }
    return { processed, pending: pendingTotal - processed, ms: Date.now() - startedAt }
  }
  //#endregion

  //#region 检索历史（UI 与 agent 共用一份）
  /**
   * 记一条检索历史。
   * 5 分钟内同一个查询（同一来源）只更新计数，不重复堆行——面板上
   * "同一个词连点五次"不该变成五条历史。
   */
  const recordSearch = ({ query, source, intent, hits, top }) => {
    if (db === undefined) return
    const text = String(query ?? '').trim()
    if (text === '') return
    const now = Date.now()
    try {
      const recent = db
        .prepare('SELECT id FROM history WHERE query = ? AND source = ? AND at > ? ORDER BY at DESC LIMIT 1')
        .get(text, source, now - 300_000)
      if (recent !== undefined) {
        db.prepare('UPDATE history SET at = ?, intent = ?, window = ?, hits = ?, top = ? WHERE id = ?').run(
          now,
          intent,
          null,
          hits,
          top,
          recent.id,
        )
        return
      }
      db.prepare('INSERT INTO history (at, query, source, intent, window, hits, top) VALUES (?, ?, ?, ?, ?, ?, ?)').run(
        now,
        text,
        source,
        intent,
        null,
        hits,
        top,
      )
      // 只留最近 500 条
      db.prepare('DELETE FROM history WHERE id NOT IN (SELECT id FROM history ORDER BY at DESC LIMIT 500)').run()
    } catch {
      /* 历史写不上不影响检索本身 */
    }
  }

  const historyOf = (limit = 20) => {
    if (db === undefined) return { ok: false, code: 'NO_INDEX', error: dbError }
    const take = Math.min(100, Math.max(1, Number(limit) || 20))
    try {
      const rows = db
        .prepare('SELECT at, query, source, intent, hits, top FROM history ORDER BY at DESC LIMIT ?')
        .all(take)
      return {
        ok: true,
        count: rows.length,
        items: rows.map((row) => ({
          at: isoOf(Number(row.at)),
          query: row.query,
          source: row.source,
          intent: row.intent,
          hits: Number(row.hits) || 0,
          top: row.top || '',
        })),
      }
    } catch (failure) {
      return { ok: false, code: 'HISTORY_FAILED', error: messageOf(failure) }
    }
  }
  //#endregion

  //#region 检索
  // rerank 默认关：实测 JEV 的 noul 打分在候选间没有分辨力（0.51~0.56 全挤在一起），
  // 按它重排会把原本正确的首位挤掉。留成 opt-in（?rerank=1）只用于对比实验。
  const search = async ({ query, limit = 12, intentOverride, source = 'ui', record = true, rerank = false } = {}) => {
    if (db === undefined) return { ok: false, code: 'NO_INDEX', error: dbError || '索引库没打开' }
    const { tokens, literal } = queryTokens(query)
    if (tokens.length === 0) return { ok: false, code: 'EMPTY_QUERY', error: '查询没有可用关键词' }

    const sample = (() => {
      try {
        return db
          .prepare('SELECT title FROM sessions WHERE title IS NOT NULL AND title != "" ORDER BY updated_at DESC LIMIT 30')
          .all()
          .map((row) => row.title)
      } catch {
        return []
      }
    })()

    const intent = intentOverride ?? (await routeIntent(jev, literal, sample, tokens.slice(0, 12), log))
    // JEV 选了词就用它选中的（它否掉的 n-gram 碎片不进 FTS）；启发式/全否时用原 token
    const effectiveTokens = Array.isArray(intent.keptTerms) && intent.keptTerms.length > 0 ? intent.keptTerms : tokens.slice(0, 24)
    const plan = planOf(intent, effectiveTokens)
    // 稀有长词强制包含：把"最长的那个词"当作必须命中项（如果它在足够少的会话里出现过）。
    // 不做这一步，「会话检索插件」会被一条只是频繁提到「检索」的长会话抢走首位。
    let must = ''
    if (!plan.matchAll) {
      const longest = [...plan.tokens].sort((a, b) => b.length - a.length)[0]
      if (longest !== undefined && longest.length >= 2) {
        try {
          const total = Number(db.prepare('SELECT count(*) AS c FROM sessions').get()?.c) || 0
          const df = Number(
            db.prepare('SELECT count(DISTINCT session_id) AS c FROM docs WHERE docs MATCH ?').get('"' + longest.replace(/"/g, '') + '"')?.c,
          ) || 0
          if (total > 0 && df > 0 && df <= Math.max(3, Math.floor(total * 0.25))) must = longest
        } catch {
          /* 统计失败就不加强制项 */
        }
      }
    }

    const orExpr = plan.tokens.map((token) => '"' + token.replace(/"/g, '') + '"').join(plan.matchAll ? ' AND ' : ' OR ')
    const matchExpr = must === '' ? orExpr : '"' + must.replace(/"/g, '') + '" AND (' + orExpr + ')'

    // 由严到松地试：must 短语 → 去掉 must → 去掉时间窗 → 纯 OR。
    // 之前"检索历史功能"直接返回 0 条，就是因为 must 短语在索引里没有完整匹配，
    // 而时间窗又叠了一层过滤，结果既没命中也不会退一步。
    const tryMatch = (expr) => {
      try {
        return db
          .prepare('SELECT session_id, seq, role, time, text, bm25(docs) AS rank FROM docs WHERE docs MATCH ? ORDER BY rank LIMIT 400')
          .all(expr)
      } catch (failure) {
        lastMatchError = messageOf(failure)
        return []
      }
    }
    let lastMatchError = ''
    let relaxed = ''
    let rows = tryMatch(matchExpr)
    if (rows.length === 0 && must !== '') {
      rows = tryMatch(orExpr)
      relaxed = 'drop-must'
    }
    if (rows.length === 0 && plan.sinceMs > 0) {
      plan.sinceMs = 0
      rows = tryMatch(orExpr)
      relaxed = relaxed === '' ? 'drop-window' : relaxed + '+drop-window'
    }
    if (rows.length === 0 && plan.matchAll) {
      plan.matchAll = false
      rows = tryMatch(orExpr)
      relaxed = relaxed === '' ? 'drop-AND' : relaxed + '+drop-AND'
    }
    if (rows.length === 0 && lastMatchError !== '') {
      return { ok: false, code: 'MATCH_FAILED', error: lastMatchError }
    }
    if (relaxed !== '') log('relaxed: ' + relaxed + ' for 「' + literal + '」')

    const halfLife = Number(settings.recencyHalfLifeDays) || 45
    const now = Date.now()

    const groupRows = (inputRows, roles, sinceMs) => {
      const grouped = new Map()
      for (const row of inputRows) {
      if (!roles.includes(row.role)) continue
      const time = Number(row.time) || 0
      if (sinceMs > 0 && time > 0 && time < sinceMs) continue
      const relevance = -Number(row.rank) || 0
      const ageDays = time > 0 ? Math.max(0, (now - time) / 86_400_000) : 0
      const recency = halfLife > 0 ? Math.exp(-ageDays / halfLife) : 1

      // 覆盖度加成：同一条消息里命中的**不同**查询词越多，越可能是真正在讲这件事。
      // 只按词频打分时，"顺带提了十次同一个词"的会话会压过"整句都在讨论"的会话。
      let covered = 0
      const docText = String(row.text ?? '')
      for (const token of plan.tokens) {
        if (docText.includes(token)) covered += 1
      }
      const coverage = plan.tokens.length > 0 ? covered / plan.tokens.length : 0
      const score = relevance * (0.35 + 0.65 * recency) * (1 + 0.6 * coverage)

      // **最高分主导**：同一条会话里命中很多轮不代表更相关。
      // 累加会让"提到过一百次某个常见词"的长会话压过"精确命中一次"的会话。
      const entry = grouped.get(row.session_id) ?? { id: row.session_id, score: 0, hits: [], best: 0, count: 0 }
      entry.best = Math.max(entry.best, score)
      entry.count += 1
      if (entry.hits.length < 5) {
        entry.hits.push({
          seq: row.seq,
          role: row.role,
          time: isoOf(time),
          snippet: makeSnippet(row.text, plan.tokens),
        })
      }
      grouped.set(row.session_id, entry)
    }

      return grouped
    }

    let grouped = groupRows(rows, plan.roles, plan.sinceMs)
    // 最后一层放宽：命中的全是工具调用时，别把结果清空——
    // 「检索历史功能」就踩过这个：唯一命中短语的是一条 bash 命令行。
    if (grouped.size === 0 && !plan.roles.includes('tool')) {
      grouped = groupRows(rows, ['user', 'assistant', 'tool'], plan.sinceMs)
      if (grouped.size > 0) relaxed = relaxed === '' ? 'include-tools' : relaxed + '+include-tools'
    }
    // 时间窗也可能是唯一的拦路虎：仍为空就把窗口也去掉
    if (grouped.size === 0 && plan.sinceMs > 0) {
      plan.sinceMs = 0
      grouped = groupRows(rows, plan.roles, 0)
      if (grouped.size > 0) relaxed = relaxed === '' ? 'drop-window' : relaxed + '+drop-window'
    }

    for (const entry of grouped.values()) {
      entry.score = entry.best * (1 + 0.12 * Math.log2(entry.count + 1))
    }
    const ranked = [...grouped.values()].sort((a, b) => b.score - a.score).slice(0, Math.max(1, Number(limit) || 12))
    if (ranked.length === 0) {
      return {
        ok: true,
        intent,
        plan: { matchAll: plan.matchAll, roles: plan.roles, since: isoOf(plan.sinceMs), tokens: plan.tokens, relaxed },
        sessions: [],
        totalHits: 0,
      }
    }

    const info = db.prepare('SELECT id, title, cwd FROM sessions WHERE id = ?')
    const sessions = ranked.map((entry) => {
      const row = info.get(entry.id) ?? {}
      return {
        id: entry.id,
        title: row.title || '',
        workspace: baseName(row.cwd || ''),
        score: Number(entry.score.toFixed(3)),
        hits: entry.hits,
      }
    })

    // ── JEV 重排（可选）─────────────────────────────────────────────
    // 召回仍由 FTS 给（JEV 无法从零召回）；这里让它看每条候选的**摘录**，
    // 逐个判"是否真的回答了问题，仅话题相近不算"——weflow 实测这一步有效，
    // 而只拿元数据排序无效，所以喂的必须是内容，不是标题。
    let rerankInfo = null
    if (rerank === true && sessions.length > 1 && jev !== false) {
      try {
        const top = sessions.slice(0, 8)
        const questions = {}
        const lines = top.map((session, index) => {
          const name = 'c' + (index + 1)
          const excerpt = String(session.hits[0]?.snippet ?? '').replace(/\s+/g, ' ').slice(0, 300)
          questions[name] = {
            type: 'noul',
            instructions: '下面的候选片段是否直接回答了用户的问题、或含有回答它所需的关键信息？仅话题相近不算。',
            criteria: { true: '直接回答或含有回答所需的关键信息', false: '只是话题相近/提到同一个词' },
          }
          return '【' + name + '】' + (session.title || '(未命名)') + String.fromCharCode(10) + excerpt
        })
        questions.best = {
          type: 'choice',
          instructions: '如果必须只留一条，哪条最直接地回答了问题？',
          criteria: Object.fromEntries(top.map((session, index) => ['c' + (index + 1), session.title || '候选' + (index + 1)])),
        }
        const decided = await jev.decide({ now: new Date().toISOString(), user_query: literal, candidates: lines.join(String.fromCharCode(10)) }, questions)
        const scored = top.map((session, index) => {
          const answer = decided.answers['c' + (index + 1)]
          const value = Number(typeof answer === 'number' ? answer : answer?.noul)
          return { session, score: Number.isFinite(value) ? value : undefined }
        })
        // 没拿到分的按原序垫最后（不当 0 分）；fail-soft：一个分都没有就保持原序
        const gotAny = scored.some((row) => row.score !== undefined)
        if (gotAny) {
          const reordered = [...scored]
            .sort((a, b) => (a.score === undefined ? 1 : b.score === undefined ? -1 : b.score - a.score))
            .map((row) => row.session)
          const rest = sessions.slice(8)
          sessions.length = 0
          sessions.push(...reordered, ...rest)
          rerankInfo = { applied: true, best: decided.answers.best?.choice ?? null,
            // 不能出现 undefined：输出必须是无损 JSON（未拿到分用 null 表示）
            scores: scored.map((row) => row.score === undefined ? null : row.score) }
          log('jev rerank: ' + scored.map((row, i) => 'c' + (i + 1) + '=' + (row.score === undefined ? '-' : row.score.toFixed(2))).join(' '))
        } else {
          rerankInfo = { applied: false, reason: '未拿到任何 noul 分数' }
        }
      } catch (failure) {
        rerankInfo = { applied: false, reason: messageOf(failure).slice(0, 120) }
        log('jev rerank failed: ' + rerankInfo.reason)
      }
    }

    const payload = {
      ok: true,
      intent,
      plan: { matchAll: plan.matchAll, roles: plan.roles, since: isoOf(plan.sinceMs), tokens: plan.tokens, relaxed },
      sessions,
      totalHits: rows.length,
      ...(rerankInfo === null ? {} : { rerank: rerankInfo }),
    }
    if (record === true) {
      recordSearch({
        query: literal,
        source,
        intent: intent.intent,
        hits: sessions.length,
        top: sessions[0]?.title ?? '',
      })
    }
    return payload
  }
  //#endregion

  //#region 读轮次（session_find 的下一层：渐进式披露）
  /**
   * 读某条会话的轮次正文。
   * 先用索引里存的文本（快），索引里没有（还没建到）才回落到读日志。
   * 目的是让 agent 拿到 session_find 的片段之后，能自己把上下文读出来作答，
   * 而不是必须先打开 UI 看。
   */
  const readTurns = async ({ sessionId, aroundSeq, limit = 20, includeTools = false } = {}) => {
    if (typeof sessionId !== 'string' || sessionId === '') {
      return { ok: false, code: 'MISSING_SESSION_ID', error: '需要 sessionId' }
    }
    const take = Math.min(100, Math.max(1, Number(limit) || 20))

    let rows = []
    if (db !== undefined) {
      try {
        rows = db
          .prepare('SELECT seq, role, time, text FROM docs WHERE session_id = ? ORDER BY seq')
          .all(sessionId)
      } catch {
        rows = []
      }
    }

    if (rows.length === 0) {
      const events = await eventsOfSession(sessionId, new AbortController().signal).catch(() => undefined)
      const docs = documentsOfEvents(events ?? [])
      rows = docs.map((doc) => ({ seq: doc.seq, role: doc.role, time: doc.time, text: doc.text }))
    }

    if (rows.length === 0) return { ok: false, code: 'NOT_INDEXED', error: '这条会话还没有索引内容', session_id: sessionId }

    // 默认只读「人 + 助手」：工具调用对"读懂这段在干什么"是噪声，需要时再显式打开
    if (includeTools !== true) rows = rows.filter((row) => row.role === 'user' || row.role === 'assistant')
    if (rows.length === 0) return { ok: false, code: 'NO_TEXT_TURNS', error: '这条会话没有可读的对话轮次（只有工具调用？）', session_id: sessionId }

    const around = Number(aroundSeq)
    let slice
    if (Number.isFinite(around)) {
      const at = rows.findIndex((row) => Number(row.seq) >= around)
      const start = Math.max(0, (at < 0 ? rows.length : at) - Math.floor(take / 2))
      slice = rows.slice(start, start + take)
    } else {
      slice = rows.slice(-take)
    }

    let title = ''
    try {
      const info = db?.prepare('SELECT title FROM sessions WHERE id = ?').get(sessionId)
      title = typeof info?.title === 'string' ? info.title : ''
    } catch {
      /* 没标题也能读 */
    }

    const turns = slice.map((row) => ({
      seq: row.seq,
      role: row.role,
      time: isoOf(Number(row.time)),
      text: String(row.text ?? '').slice(0, 1200),
    }))

    return { ok: true, session_id: sessionId, title, count: turns.length, turns }
  }
  //#endregion

  //#region 工具
  /** 把值洗成无损 JSON：对象里值为 undefined / 函数 / symbol 的键删掉，
   *  数组里的这类元素变 null（与 JSON.stringify 的丢键/转 null 行为对齐），
   *  非有限数字也转 null。DSH 会拒绝含 undefined 的输出（`value is not lossless JSON`）。
   *  返回对象本身（不改变节点类型），只做一次浅-深拷贝。 */
  const lossless = (value) => {
    if (value === null || typeof value === 'string' || typeof value === 'boolean') return value
    if (typeof value === 'number') return Number.isFinite(value) ? value : null
    if (Array.isArray(value)) return value.map((item) => (item === undefined || typeof item === 'function' || typeof item === 'symbol' ? null : lossless(item)))
    if (typeof value === 'object') {
      const out = {}
      for (const [key, item] of Object.entries(value)) {
        if (item === undefined || typeof item === 'function' || typeof item === 'symbol') continue
        out[key] = lossless(item)
      }
      return out
    }
    return null
  }

  const OUTPUT = {
    schema: { type: 'object', additionalProperties: true, properties: { ok: { type: 'boolean' } } },
    render: (_args, value) => [{ type: 'text', text: typeof value?.text === 'string' ? value.text : JSON.stringify(value, null, 2) }],
  }

  const format = (result) => {
    if (result.ok !== true) return '检索失败：' + (result.error ?? result.code ?? '未知原因')
    if (result.sessions.length === 0) return '没有命中。换更短的关键词试试（中文单字也能搜）。意图：' + result.intent.source + '/' + result.intent.intent
    const lines = result.sessions.map((session, index) => {
      const head = `${index + 1}. ${session.title || '（未命名）'} · ${session.workspace || '-'} · 分数 ${session.score} · \`${session.id}\``
      const hits = session.hits.map((hit) => `   - [${hit.role} ${hit.time.slice(0, 16)}] ${hit.snippet}`).join('\n')
      return head + '\n' + hits
    })
    return `意图：${result.intent.source}/${result.intent.intent}（范围 ${result.intent.scope}，窗口 ${result.intent.window}）\n` + lines.join('\n')
  }

  ctx.tools.register(
    defineTool({
      name: 'session_find',
      description:
        '跨会话检索：按意思/原话/工具找"这件事在哪条会话里聊过"，返回会话标题、工作区、命中轮次与片段。' +
        '中文单字也能搜（自建 bigram 索引）；意图由 JEV 判定并自动调整匹配方式。',
      parameters: {
        query: { type: 'string', required: true, description: '要查的内容；自然语言即可' },
        limit: { type: 'number', description: '最多返回几条会话（1-50，默认 8）' },
      },
      output: OUTPUT,
      execute: async (args) => {
        const result = await search({
          query: args.query,
          limit: Math.min(50, Math.max(1, Number(args.limit) || 8)),
          source: 'agent',
        })
        return lossless({ ...result, text: format(result) })
      },
    }),
  )
  ctx.tools.register(
    defineTool({
      name: 'session_read',
      description:
        '读某条会话的轮次正文（session_find 的下一层）：给 sessionId，用 aroundSeq 读命中附近，或直接读最近 N 轮。' +
        '拿到片段之后用它把上下文读全，再作答。',
      parameters: {
        sessionId: { type: 'string', required: true, description: '会话 id（session_find 结果里给出的那个）' },
        aroundSeq: { type: 'number', description: '可选：命中轮次的 seq，读它附近' },
        limit: { type: 'number', description: '读多少轮（1-100，默认 20）' },
        includeTools: { type: 'boolean', description: '是否把工具调用也读出来（默认 false，只读人+助手）' },
      },
      output: OUTPUT,
      execute: async (args) => {
        const result = await readTurns({
          sessionId: args.sessionId,
          aroundSeq: args.aroundSeq,
          limit: args.limit,
          includeTools: args.includeTools === true,
        })
        if (result.ok !== true) return lossless({ ...result, text: '读取失败：' + (result.error ?? result.code) })
        const lines = result.turns.map(
          (turn) => `#${turn.seq} [${turn.role} ${String(turn.time).slice(0, 16)}] ${String(turn.text).replace(/\s+/g, ' ').slice(0, 300)}`,
        )
        return lossless({ ...result, text: (result.title ? '会话：' + result.title + '\n' : '') + lines.join('\n') })
      },
    }),
  )
  ctx.tools.register(
    defineTool({
      name: 'session_history',
      description:
        '看最近检索过什么（UI 与 agent 共用一份历史，每条带来源 ui/agent、意图、命中数、首位会话标题）。' +
        '想知道"用户刚才查了什么/我在这个会话里查过什么"时用。',
      parameters: {
        limit: { type: 'number', description: '最多几条（1-100，默认 20）' },
      },
      output: OUTPUT,
      execute: async (args) => {
        const result = historyOf(args.limit)
        if (result.ok !== true) return lossless({ ...result, text: '读取历史失败：' + (result.error ?? result.code) })
        const lines = result.items.map(
          (item) => `- ${item.at.slice(5, 16)} [${item.source}] 「${item.query}」 意图 ${item.intent ?? '-'} 命中 ${item.hits} 首位 ${item.top || '-'}`,
        )
        return lossless({ ...result, text: lines.length === 0 ? '还没有检索历史。' : lines.join('\n') })
      },
    }),
  )
  //#endregion

  //#region HTTP
  const status = () => {
    if (db === undefined) return { ok: false, code: 'NO_INDEX', error: dbError }
    let sessions = 0
    let docs = 0
    try {
      sessions = Number(db.prepare('SELECT count(*) AS c FROM sessions').get()?.c) || 0
      docs = Number(db.prepare('SELECT count(*) AS c FROM docs').get()?.c) || 0
    } catch {
      /* 忽略 */
    }
    return {
      ok: true,
      db: dbPath,
      bytes: (() => {
        try {
          return statSync(dbPath).size
        } catch {
          return 0
        }
      })(),
      sessions,
      docs,
      indexing,
      ledger: ledger.slice(-8),
    }
  }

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

            try {
              if (pathname === '/status' && method === 'GET') {
                json(200, status())
                return
              }
              if (pathname === '/search' && method === 'GET') {
                const url = new URL(String(req.url ?? '/'), 'http://localhost')
                const query = url.searchParams.get('q') ?? ''
                const limit = Number(url.searchParams.get('limit') ?? '12')
                const source = url.searchParams.get('source') === 'agent' ? 'agent' : 'ui'
                const rerank = url.searchParams.get('rerank') === '1'
                const result = await search({ query, limit, source, rerank })
                json(result.ok ? 200 : 400, result)
                return
              }
              if (pathname === '/history' && method === 'GET') {
                const url = new URL(String(req.url ?? '/'), 'http://localhost')
                json(200, historyOf(Number(url.searchParams.get('limit') ?? '20')))
                return
              }
              if (pathname === '/history/clear' && method === 'POST') {
                if (db === undefined) {
                  json(503, { ok: false, code: 'NO_INDEX', error: dbError })
                  return
                }
                try {
                  db.exec('DELETE FROM history')
                  json(200, { ok: true })
                } catch (failure) {
                  json(500, { ok: false, error: messageOf(failure) })
                }
                return
              }
              if (pathname === '/read' && method === 'GET') {
                const url = new URL(String(req.url ?? '/'), 'http://localhost')
                const result = await readTurns({
                  sessionId: url.searchParams.get('sessionId') ?? '',
                  aroundSeq: Number(url.searchParams.get('around') ?? '') || undefined,
                  limit: Number(url.searchParams.get('limit') ?? '20'),
                  includeTools: url.searchParams.get('tools') === '1',
                })
                json(result.ok ? 200 : 400, result)
                return
              }
              if (pathname === '/reindex' && method === 'POST') {
                if (db === undefined) {
                  json(503, { ok: false, code: 'NO_INDEX', error: dbError })
                  return
                }
                db.exec('DELETE FROM docs; DELETE FROM sessions;')
                log('index cleared by /reindex')
                json(200, { ok: true, cleared: true })
                return
              }
              if (pathname === '/tick' && method === 'POST') {
                json(200, { ok: true, ...(await tick()) })
                return
              }
              json(404, { ok: false, code: 'NOT_FOUND', path: pathname })
            } catch (failure) {
              json(500, { ok: false, error: messageOf(failure) })
            }
          },
        }),
      'session-finder: routes',
    )
  })
  //#endregion

  // 后台建索引：启动后 3 秒开始，之后每 tickMs 补一批
  const timer = setInterval(() => {
    tick().catch(() => {})
  }, Math.max(5000, Number(settings.tickMs) || 15_000))
  if (typeof timer.unref === 'function') timer.unref()
  const kickoff = setTimeout(() => {
    tick().catch(() => {})
  }, 3000)
  if (typeof kickoff.unref === 'function') kickoff.unref()

  ctx.effect(() => () => {
    clearInterval(timer)
    clearTimeout(kickoff)
    try {
      db?.close()
    } catch {
      /* 关不掉不影响退出 */
    }
  }, 'session-finder: timers')

  return { search, status, tick }
}
