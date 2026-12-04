/**
 * dsh-schedule-badges —— 主机半边。
 *
 * 给浏览器半边喂两份东西：
 *   1. `GET /dsh-schedule-badges/map` —— 每条自动化任务的投递目标，
 *      并且**已经把 id 翻译成人话**：会话标题、工作区标题。
 *      为什么不在客户端自己拼：客户端拿会话标题/工作区标题要绕好几层
 *      （remote 面在各版本里形状不稳），主机侧 sessionController /
 *      workspaceRegistry 两个服务一次就能拿全。
 *   2. `POST /dsh-schedule-badges/beacon` —— 浏览器半边的自检回报。
 *      装饰类插件最怕"静默失败"：页面不画东西，服务端一无所知。
 *      有了 beacon，哪一步断了在 ledger 里一眼就能看到。
 */
import { appendFileSync, existsSync, mkdirSync } from 'node:fs'
import { homedir } from 'node:os'
import { join } from 'node:path'

export const name = 'schedule-badges'

export const inject = ['tools']

const ROUTE = '/dsh-schedule-badges'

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
          if (typeof workspace?.path === 'string') {
            workspaces.push({ path: workspace.path.replace(/[\\/]+$/, '').toLowerCase(), title: workspace.title || baseName(workspace.path) })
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

      tasks.push({
        id: rec.id,
        title,
        kind,
        sessionId: sid,
        sessionTitle: session?.title ?? '',
        cwd,
        workspace: workspaceOf(cwd) || baseName(cwd),
        involved,
      })
    }

    return { ok: true, tasks }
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
}
