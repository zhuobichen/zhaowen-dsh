/**
 * dsh-schedule-badges —— 主机半边。
 *
 * 给浏览器半边喂三份东西：
 *   1. `GET /dsh-schedule-badges/map` —— 每条自动化任务的投递目标（id 已翻成人话），
 *      外加**错过判定**：这次该在什么时候跑、实际什么时候跑的、晚了多久。
 *   2. `POST /dsh-schedule-badges/run` —— 补跑一次（人和 AI 按的是同一个入口）。
 *   3. `POST /dsh-schedule-badges/beacon` —— 浏览器半边的自检回报。
 *
 * 另外注册两个模型可见工具，让 AI 也能做同样两件事：
 *   - `schedule_run`      立即补跑一次（不改变原计划）
 *   - `schedule_missed`   列出最近错过 / 到点未投的自动化任务
 *
 * 为什么不在客户端自己算「错过」：判定要看投递回执 `scheduledAt` / `deliveredAt`，
 * 还要知道**本次进程启动时刻**（才能区分「停机错过」和「一直活着但晚到」）。
 * 这两样主机侧一次拿全，客户端只负责画。
 */
import { appendFileSync, existsSync, mkdirSync } from 'node:fs'
import { homedir } from 'node:os'
import { join } from 'node:path'
import {
  bootedAtFromUptime, describeMiss, describeMissChip, describeMissText, describeOverdueChip, describeOverdueText,
  formatDuration, formatLocalStamp,
} from './missed.js'

export const name = 'schedule-badges'

export const inject = ['tools']

const ROUTE = '/dsh-schedule-badges'

/** 历史回执缓存：列表每 10 秒拉一次 map，没必要每次都把 9 条任务的历史重读一遍。 */
const HISTORY_TTL_MS = 20_000
const HISTORY_PAGE = 20

/** 进程启动时刻：模块可能被热重载，用 uptime 反推才稳定。 */
const BOOTED_AT = bootedAtFromUptime(Date.now(), typeof process.uptime === 'function' ? process.uptime() : Number.NaN)

/** 与 dsh-one 同一套 DSH_HOME 猜法：环境变量优先，其次本机实际布局。 */
const dshHome = () => {
  const fromEnv = typeof process.env.DSH_HOME === 'string' ? process.env.DSH_HOME.trim() : ''
  if (fromEnv !== '') return fromEnv
  const candidates = [join('D:', 'github_project', 'ZhaoWen_GitHub维护', 'dsh', 'home'), join(homedir(), '.dsh')]
  for (const candidate of candidates) {
    try {
      if (existsSync(join(candidate, 'profiles'))) return candidate
    } catch {
      /* 下一个 */
    }
  }
  return join(homedir(), '.dsh')
}

const serviceOf = (ctx, key) => {
  try {
    return typeof ctx.get === 'function' ? ctx.get(key) : undefined
  } catch {
    return undefined
  }
}

const baseName = (p) => {
  const value = String(p || '').replace(/[\\/]+$/, '')
  if (value === '') return ''
  const parts = value.split(/[\\/]/)
  return parts[parts.length - 1] || value
}

const readBody = (req, limit = 64 * 1024) =>
  new Promise((resolve, reject) => {
    let size = 0
    const chunks = []
    req.on('data', (c) => {
      size += c.length
      if (size > limit) {
        reject(new Error('too large'))
        req.destroy()
        return
      }
      chunks.push(c)
    })
    req.on('end', () => resolve(Buffer.concat(chunks).toString('utf8')))
    req.on('error', reject)
  })

const parseJsonBody = (raw) => {
  if (raw === '') return {}
  try {
    return JSON.parse(raw)
  } catch {
    return undefined
  }
}

/** 投递结果的 code → 人话（`schedule.run` 的非成功返回）。 */
const RUN_FAILURE = {
  schedule_not_found: '任务不存在（可能已被删除）',
  schedule_execution_pending: '上一次投递还在跑，或未满 60 秒最小投递间隔，稍后再试',
}

export function apply(ctx) {
  const dir = join(dshHome(), 'plugins', 'dsh-schedule-badges')
  const beaconFile = join(dir, 'beacon.jsonl')

  const beacon = (entry) => {
    try {
      mkdirSync(dir, { recursive: true })
      appendFileSync(beaconFile, JSON.stringify({ at: new Date().toISOString(), ...entry }) + '\n', 'utf8')
    } catch {
      /* 自检写不上不影响功能 */
    }
  }

  /** 会话 id → {title, cwd}；工作区 path → title。 */
  const resolveNames = async (signal) => {
    const sessions = new Map()
    const controller = serviceOf(ctx, 'sessionController')
    if (controller !== undefined && typeof controller.list === 'function') {
      try {
        const value = await controller.list({}, signal)
        for (const row of value?.items ?? []) {
          if (typeof row?.sessionId !== 'string') continue
          sessions.set(row.sessionId, {
            title: typeof row.title === 'string' ? row.title : row.projections?.values?.title ?? '',
            cwd: typeof row.cwd === 'string' ? row.cwd : '',
          })
        }
      } catch {
        /* 拿不到就留空，徽章退化成只显示 id 前缀 */
      }
    }

    const workspaces = []
    const registry = serviceOf(ctx, 'workspaceRegistry')
    if (registry !== undefined && typeof registry.list === 'function') {
      try {
        for (const workspace of registry.list() ?? []) {
          let workspacePath = typeof workspace?.path === 'string' ? workspace.path : ''
          if (workspacePath === '' && typeof workspace?.defaultEnvironmentId === 'string') {
            try {
              workspacePath = registry.environments?.mainDirectory?.(workspace.defaultEnvironmentId) ?? ''
            } catch {
              /* 拿不到主目录就跳过这个工作区 */
            }
          }
          if (typeof workspacePath === 'string' && workspacePath !== '') {
            workspaces.push({ path: workspacePath.replace(/[\\/]+$/, '').toLowerCase(), title: workspace.title || baseName(workspacePath) })
          }
        }
      } catch {
        /* 同上 */
      }
    }

    const workspaceOf = (cwd) => {
      const value = String(cwd || '').replace(/[\\/]+$/, '').toLowerCase()
      if (value === '') return ''
      const exact = workspaces.find((w) => w.path === value)
      if (exact !== undefined) return exact.title
      const under = workspaces.filter((w) => value.startsWith(w.path + '/') || value.startsWith(w.path + '\\'))
      under.sort((a, b) => b.path.length - a.path.length)
      return under[0]?.title ?? ''
    }

    return { sessions, workspaceOf }
  }

  /** 每条任务的历史回执（新→旧），带 20 秒缓存与失败回退。 */
  const historyCache = new Map()
  const historyOf = async (schedule, id) => {
    const cached = historyCache.get(id)
    if (cached !== undefined && Date.now() - cached.at < HISTORY_TTL_MS) return cached.records
    let records = cached?.records ?? []
    try {
      if (typeof schedule.history === 'function') {
        const page = await schedule.history({ id, limit: HISTORY_PAGE })
        if (Array.isArray(page?.records)) records = page.records
      }
    } catch {
      /* 历史读不到就只用 lastDelivery，判定不会因此崩溃 */
    }
    historyCache.set(id, { at: Date.now(), records })
    return records
  }

  /**
   * 错过判定 → 可直接渲染的文案。
   * 文案在主机侧统一生成：列表徽章、工具输出、以后别的入口都用同一套措辞。
   */
  const missPayload = (entry, records, now) => {
    const miss = describeMiss(entry, records, { bootedAt: BOOTED_AT, now })
    if (miss === null) return null
    return {
      last: miss.last,
      recent: miss.recent,
      overdue: miss.overdue,
      text: {
        // 列表徽章用短的（一行塞得下），悬浮提示与工具输出用长的（带日期与实投时刻）
        chip: miss.overdue !== null ? describeOverdueChip(miss.overdue, now)
          : miss.last === null ? '' : describeMissChip(miss.last, now),
        overdue: miss.overdue === null ? '' : describeOverdueText(miss.overdue, now),
        last: miss.last === null ? '' : describeMissText(miss.last, now),
        recent: miss.recent.map((row) => describeMissText(row, now)),
      },
    }
  }

  const buildMap = async (signal) => {
    const schedule = serviceOf(ctx, 'schedule')
    if (schedule === undefined || typeof schedule.catalog !== 'function') {
      return { ok: false, code: 'NO_SCHEDULE_SERVICE', tasks: [] }
    }

    let records = []
    try {
      records = (await schedule.catalog()) ?? []
    } catch (failure) {
      return { ok: false, code: 'CATALOG_FAILED', error: String(failure?.message ?? failure), tasks: [] }
    }

    const { sessions, workspaceOf } = await resolveNames(signal)

    // new_once / 调度器预留的会话常常**没挂进任何工作区**，sessionController.list
    // 里查不到（侧栏也看不见），标题只能冷读日志快照。不补这一步，徽章就只剩
    // 「固定新会话」这种策略词，用户会以为存在这么一条会话。
    const missing = [
      ...new Set(
        (Array.isArray(records) ? records : []).flatMap((rec) => {
          const ids = [rec?.target?.sessionId, ...(Array.isArray(rec?.involvedSessionIds) ? rec.involvedSessionIds : [])]
          return ids.filter((sid) => typeof sid === 'string' && sid !== '' && !sessions.has(sid))
        }),
      ),
    ]
    if (missing.length > 0) {
      const query = serviceOf(ctx, 'sessionQuery')
      if (query !== undefined && typeof query.readTitleSnapshots === 'function') {
        try {
          const results = (await query.readTitleSnapshots(missing, signal)) ?? []
          for (const row of results) {
            const sid = row?.sessionId ?? row?.id
            const title = typeof row?.title === 'string' ? row.title : row?.title?.title
            if (typeof sid === 'string' && typeof title === 'string' && title.trim() !== '') {
              sessions.set(sid, { title: title.trim(), cwd: '' })
            }
          }
        } catch {
          /* 冷读失败就继续用空标题，徽章退化为策略词 */
        }
      }
    }

    const now = Date.now()
    const tasks = []

    for (const rec of Array.isArray(records) ? records : []) {
      const title = String(rec?.title ?? '').trim()
      if (title === '') continue
      const target = rec?.target ?? {}
      const kind = target.kind || 'session'
      const sid = target.sessionId || ''
      const session = sid ? sessions.get(sid) : undefined
      const cwd = target.create?.cwd || session?.cwd || ''

      // DSH 的「会话旁 ⏰ 标记」判据是 involvedSessionIds（谁跟这个任务有关系，
      // 通常包含"从哪条会话建的"），跟真正投递到哪条会话是两件事。
      // 两个事实分开给前端，避免用一个词把关系说糊。
      const involved = []
      for (const id of Array.isArray(rec?.involvedSessionIds) ? rec.involvedSessionIds : []) {
        if (typeof id !== 'string' || id === '' || id === sid) continue
        const known = sessions.get(id)
        // 只报**有名字**的关联会话：改过投递目标后，involvedSessionIds 里可能还留着
        // 旧的预留 id（会话根本不存在），画出来只是噪声。
        if (known !== undefined && typeof known.title === 'string' && known.title !== '') {
          involved.push({ id, title: known.title })
        }
      }

      const history = await historyOf(schedule, rec.id)

      tasks.push({
        id: rec.id,
        title,
        kind,
        sessionId: sid,
        sessionTitle: session?.title ?? '',
        cwd,
        workspace: workspaceOf(cwd) || baseName(cwd),
        involved,
        status: rec.status,
        scheduledAt: rec.scheduledAt,
        // 补跑按钮的可用性：正在跑、或未满最小间隔时禁用（宿主也会拒绝）
        executionActive: rec.executionActive === true,
        deliveryFloorEndsAt: rec.deliveryFloorEndsAt ?? '',
        miss: missPayload(rec, history, now),
      })
    }

    return { ok: true, bootedAt: new Date(BOOTED_AT).toISOString(), tasks }
  }

  /** `schedule.run` 的统一调用与结果整形：路由与工具共用。 */
  const runTask = async (id) => {
    const schedule = serviceOf(ctx, 'schedule')
    if (schedule === undefined || typeof schedule.run !== 'function') {
      return { ok: false, code: 'NO_SCHEDULE_SERVICE', error: '宿主没有 schedule 服务' }
    }
    try {
      const result = await schedule.run({ id })
      const code = typeof result?.code === 'string' ? result.code : ''
      if (code !== '') {
        beacon({ tag: 'run-refused', id, code })
        return { ok: false, code, error: RUN_FAILURE[code] ?? code }
      }
      beacon({ tag: 'run-ok', id })
      // 补跑会写一条新的 lastDelivery，旧的历史缓存立刻过期，别让列表还挂着"错过"。
      historyCache.delete(id)
      return {
        ok: true,
        id,
        title: result?.title ?? '',
        scheduledAt: result?.lastDelivery?.scheduledAt ?? '',
        deliveredAt: result?.lastDelivery?.deliveredAt ?? '',
      }
    } catch (failure) {
      const message = String(failure?.message ?? failure)
      beacon({ tag: 'run-throw', id, error: message.slice(0, 160) })
      return { ok: false, code: 'RUN_FAILED', error: message }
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
              if (pathname === '/map' && method === 'GET') {
                json(200, await buildMap(new AbortController().signal))
                return
              }
              if (pathname === '/beacon' && method === 'POST') {
                const raw = await readBody(req)
                let body = {}
                try {
                  body = raw === '' ? {} : JSON.parse(raw)
                } catch {
                  body = { raw: raw.slice(0, 200) }
                }
                beacon(body)
                json(200, { ok: true })
                return
              }

              // 补跑：人和 AI 按的是同一条路径（AI 走 schedule_run 工具，内部同一个 runTask）。
              // 语义是「现在就投一次」，不消耗、不移动原计划的 occurrence。
              if (pathname === '/run' && method === 'POST') {
                const body = parseJsonBody(await readBody(req))
                if (body === undefined) {
                  json(400, { ok: false, code: 'BAD_JSON' })
                  return
                }
                const id = String(body?.id ?? '').trim()
                if (id === '') {
                  json(400, { ok: false, code: 'MISSING_FIELDS', error: '需要 id' })
                  return
                }
                const result = await runTask(id)
                if (result.ok) {
                  json(200, result)
                  return
                }
                const status = result.code === 'schedule_not_found' ? 404
                  : result.code === 'schedule_execution_pending' ? 409
                    : result.code === 'NO_SCHEDULE_SERVICE' ? 503 : 500
                json(status, result)
                return
              }

              // 改投递目标：schedule_edit 工具只允许投给「调用者自己的会话」，
              // 但要投给**另一条已有会话**时，宿主 schedule.edit 直接吃
              // {kind:'session', sessionId}。这里补一个受控入口，只改 target，
              // 不动 rrule / 提示词 / 状态。
              if (pathname === '/retarget' && method === 'POST') {
                const raw = await readBody(req)
                let body = {}
                try {
                  body = raw === '' ? {} : JSON.parse(raw)
                } catch {
                  json(400, { ok: false, code: 'BAD_JSON' })
                  return
                }
                const id = String(body?.id ?? '').trim()
                const sessionId = String(body?.sessionId ?? '').trim()
                if (id === '' || sessionId === '') {
                  json(400, { ok: false, code: 'MISSING_FIELDS', error: '需要 id 与 sessionId' })
                  return
                }
                const schedule = serviceOf(ctx, 'schedule')
                if (schedule === undefined || typeof schedule.edit !== 'function') {
                  json(503, { ok: false, code: 'NO_SCHEDULE_SERVICE' })
                  return
                }
                try {
                  const result = await schedule.edit({
                    id,
                    action: 'update',
                    patch: { target: { kind: 'session', sessionId } },
                  })
                  beacon({ tag: 'retargeted', id, sessionId, result: typeof result === 'object' ? Object.keys(result) : String(result) })
                  json(200, { ok: true, result: JSON.parse(JSON.stringify(result ?? {})) })
                } catch (failure) {
                  json(400, { ok: false, code: 'EDIT_FAILED', error: String(failure?.message ?? failure) })
                }
                return
              }
              json(404, { ok: false, code: 'NOT_FOUND', path: pathname })
            } catch (failure) {
              json(500, { ok: false, error: String(failure?.message ?? failure) })
            }
          },
        }),
      'schedule-badges: routes',
    )
  })

  /** 把 catalog 捞成 [{id,title,...}]，供工具按标题找人。 */
  const catalogOf = async () => {
    const schedule = serviceOf(ctx, 'schedule')
    if (schedule === undefined || typeof schedule.catalog !== 'function') return undefined
    try {
      return (await schedule.catalog()) ?? []
    } catch {
      return undefined
    }
  }

  /** 按 id 或标题定位一条任务；同名时返回候选而不是瞎猜。 */
  const locate = async (args) => {
    const id = typeof args?.id === 'string' ? args.id.trim() : ''
    const title = typeof args?.title === 'string' ? args.title.trim() : ''
    const catalog = await catalogOf()
    if (catalog === undefined) return { ok: false, error: '宿主没有 schedule 服务，无法读取自动化任务。' }
    if (id !== '') {
      const found = catalog.find((row) => row?.id === id)
      if (found !== undefined) return { ok: true, task: found }
      return { ok: false, error: `没有 id 为 ${id} 的自动化任务。可以先调 schedule_list 查 id。` }
    }
    if (title === '') return { ok: false, error: 'id 与 title 至少给一个。' }
    const exact = catalog.filter((row) => String(row?.title ?? '').trim() === title)
    const loose = exact.length > 0 ? exact : catalog.filter((row) => String(row?.title ?? '').includes(title))
    if (loose.length === 1) return { ok: true, task: loose[0] }
    if (loose.length === 0) return { ok: false, error: `没有标题含「${title}」的自动化任务。` }
    return {
      ok: false,
      ambiguous: true,
      error: `「${title}」匹配到 ${loose.length} 条任务，请用 id 指定。`,
      candidates: loose.slice(0, 10).map((row) => ({ id: row.id, title: row.title, scheduledAt: row.scheduledAt, status: row.status })),
    }
  }

  // ── 模型侧工具 ───────────────────────────────────────────────────────
  // defineTool 走动态 import：某个版本里包不可解析时，只失去这两个工具，
  // 列表徽章（本插件的主要功能）不受影响。
  ctx.inject(['tools'], (toolCtx) => {
    toolCtx.effect(() => {
      let disposed = false
      const toolDisposers = new Set()
      void (async () => {
        let defineTool
        try {
          ;({ defineTool } = await import('@deepseek-ai/dsh-tools'))
        } catch (failure) {
          beacon({ tag: 'tools-unavailable', error: String(failure?.message ?? failure).slice(0, 160) })
          return
        }
        if (disposed || typeof defineTool !== 'function') return

        const render = (_args, value) => [{ type: 'text', text: JSON.stringify(value, null, 2) }]
        const output = {
          schema: { type: 'object', additionalProperties: true, properties: { ok: { type: 'boolean', required: true } } },
          render,
        }
        // 工具输出必须是无损 JSON：undefined 会让宿主判成 "not lossless JSON"（踩过）。
        // 统一过一遍 JSON 往返，顺便把 NaN/Infinity 变成 null。
        const plain = (value) => JSON.parse(JSON.stringify(value ?? null))

        try {
          toolDisposers.add(toolCtx.tools.register(defineTool({
            name: 'schedule_run',
            description:
              '立即补跑一次自动化任务：把它的提示词现在投进它绑定的会话，**不改变原计划**（下次时间照旧）。'
              + '用在两种情况：①任务错过了计划时间（电脑没开 / DSH 没启动 / 会话忙导致晚到），用户要补一次；'
              + '②用户说「现在就跑一下那个任务」。'
              + '它和「自动化任务」列表里那颗「补跑」按钮是同一个动作。'
              + '注意：宿主对同一任务有 60 秒最小投递间隔，上一次还在跑时会返回 schedule_execution_pending（不是失败，等一会儿）。',
            parameters: {
              id: { type: 'string', description: '任务 id（schedule_list 里的 id）。和 title 二选一，优先用 id。' },
              title: { type: 'string', description: '任务标题；只在不知道 id 时用，同名多条会返回候选让你确认。' },
            },
            output,
            execute: async (args) => {
              const located = await locate(args)
              if (located.ok !== true) {
                return plain({
                  ok: false,
                  error: located.error,
                  ...(located.candidates === undefined ? {} : { candidates: located.candidates }),
                })
              }
              const task = located.task
              const result = await runTask(task.id)
              if (result.ok !== true) {
                return plain({
                  ok: false,
                  task: { id: task.id, title: task.title },
                  code: result.code,
                  error: result.error,
                  ...(result.code === 'schedule_execution_pending'
                    ? { hint: '上一次投递还没结束（或未满最小投递间隔），过一会儿再补。' }
                    : {}),
                })
              }
              return plain({
                ok: true,
                task: { id: task.id, title: task.title },
                target: { kind: task.target?.kind, sessionId: task.target?.sessionId ?? '' },
                deliveredAt: result.deliveredAt,
                occurrenceAt: result.scheduledAt,
                note: '已投进目标会话；原计划的下次时间没有改变。',
              })
            },
          })))
        } catch (failure) {
          beacon({ tag: 'tool-register-failed', tool: 'schedule_run', error: String(failure?.message ?? failure).slice(0, 160) })
        }

        try {
          toolDisposers.add(toolCtx.tools.register(defineTool({
            name: 'schedule_missed',
            description:
              '列出最近「错过 / 晚到 / 到点未投」的自动化任务，带具体的计划时间、实际投递时间和晚了多久。'
              + '判据看投递回执，不看「下次计划时间是否过期」：'
              + 'catchup = 宿主停机期间错过、开机后补投（DSH 只补最近一次，更早的直接跳过）；'
              + 'late = 宿主一直活着但投递晚了（会话忙 / 失败重试）；'
              + 'overdue = 到点了还没投出去。'
              + '用户在问「哪些任务没按时跑 / 我关机那几天漏了什么」时用它，别靠 schedule_list 自己猜。',
            parameters: {
              hours: { type: 'number', description: '只看最近多少小时内的错过，默认 168（7 天）。' },
              limit: { type: 'number', description: '最多回几条任务，默认 20。' },
            },
            output,
            execute: async (args) => {
              const hours = Number.isFinite(args?.hours) && args.hours > 0 ? args.hours : 168
              const limit = Number.isFinite(args?.limit) && args.limit > 0 ? Math.min(100, Math.floor(args.limit)) : 20
              const schedule = serviceOf(ctx, 'schedule')
              if (schedule === undefined || typeof schedule.catalog !== 'function') {
                return plain({ ok: false, error: '宿主没有 schedule 服务，无法读取自动化任务。' })
              }
              const now = Date.now()
              const floor = now - hours * 3600_000
              const rows = []
              let catalog = []
              try {
                catalog = (await schedule.catalog()) ?? []
              } catch (failure) {
                return plain({ ok: false, error: `读取自动化任务失败：${String(failure?.message ?? failure)}` })
              }
              for (const rec of catalog) {
                const history = await historyOf(schedule, rec.id)
                const miss = describeMiss(rec, history, { bootedAt: BOOTED_AT, now })
                if (miss === null) continue
                const entries = []
                for (const row of miss.recent) {
                  if (Date.parse(row.deliveredAt) < floor) continue
                  entries.push({
                    kind: row.kind,
                    scheduledAt: row.scheduledAt,
                    scheduledAtLocal: formatLocalStamp(row.scheduledAt, now),
                    deliveredAt: row.deliveredAt,
                    deliveredAtLocal: formatLocalStamp(row.deliveredAt, now),
                    lateMs: row.lateMs,
                    late: formatDuration(row.lateMs),
                    text: describeMissText(row, now),
                  })
                }
                const overdue = miss.overdue === null ? null : {
                  scheduledAt: miss.overdue.scheduledAt,
                  scheduledAtLocal: formatLocalStamp(miss.overdue.scheduledAt, now),
                  waitedMs: miss.overdue.waitedMs,
                  waited: formatDuration(miss.overdue.waitedMs),
                  text: describeOverdueText(miss.overdue, now),
                }
                if (entries.length === 0 && overdue === null) continue
                rows.push({
                  id: rec.id,
                  title: rec.title,
                  status: rec.status,
                  target: { kind: rec.target?.kind, sessionId: rec.target?.sessionId ?? '' },
                  nextScheduledAt: rec.scheduledAt,
                  nextScheduledAtLocal: formatLocalStamp(rec.scheduledAt, now),
                  overdue,
                  missed: entries.slice(0, 5),
                })
              }
              rows.sort((left, right) => {
                const rank = (row) => (row.overdue !== null ? 0 : 1)
                return rank(left) - rank(right) || String(left.title).localeCompare(String(right.title))
              })
              return plain({
                ok: true,
                windowHours: hours,
                bootedAt: new Date(BOOTED_AT).toISOString(),
                ...(BOOTED_AT < now - 3_600_000
                  ? { note: '本次宿主已运行超过 1 小时；catchup 指的是「本次启动时补投的那一次」。' }
                  : {}),
                count: rows.length,
                tasks: rows.slice(0, limit),
              })
            },
          })))
        } catch (failure) {
          beacon({ tag: 'tool-register-failed', tool: 'schedule_missed', error: String(failure?.message ?? failure).slice(0, 160) })
        }

        beacon({ tag: 'tools-ready', registered: [...toolDisposers].length, expected: 2 })
      })()

      return () => {
        disposed = true
        for (const dispose of toolDisposers) {
          try {
            dispose()
          } catch {
            /* 卸载失败不影响进程继续 */
          }
        }
        toolDisposers.clear()
      }
    }, 'schedule-badges: tools')
  })
}
