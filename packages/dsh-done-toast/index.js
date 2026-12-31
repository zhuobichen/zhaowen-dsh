/**
 * dsh-done-toast —— 主机半边：谁跑完了、在哪个工作区、跑了多久、最后说了啥。
 *
 * 为什么要有：DSH 里没有任何"完成通知"。`ui-session` 只有 `completionUnread`
 * 这个**每会话布尔标记**（画在侧栏行上的小点），既没有文字也没法点过去，
 * 所以"任务做完了没有"只能自己切回去翻。
 *
 * 这里的判断很朴素：订阅 `agent/status`，某个会话从 running 变 idle 且跑够
 * `minRunMs` 就记一条完成事件；标题/工作区/最后一句都在主机侧解析好，
 * 客户端只负责画卡片，不用自己拼。
 *
 * 刻意不做的事：
 *   - 不读全量会话日志（只取最后一条 assistant 文本，用内存快照）；
 *   - 不推送、不订阅事件流（客户端轮询 /list?since= 就够，少一层连接要维护）。
 */
import { existsSync } from 'node:fs'
import { homedir } from 'node:os'
import { join } from 'node:path'
import { readBody } from './request-body.js'

export const name = 'done-toast'

export const inject = ['tools']

const ROUTE = '/dsh-done-toast'

// minRunMs 默认 0 = **不设门槛**：跑完就通知。
// 之前默认 8 秒是想"别为问一句答一句打扰"，但那等于把短任务的通知全吞了，
// 用户要的是"每次跑完都告诉我"，所以门槛默认关；需要静音短任务时再调大。
const DEFAULTS = {
  minRunMs: 0,
  keep: 50,
  textChars: 120,
  // 浏览器外通道：填了 url 就在完成时 POST 一次（可接 qchat-cli 的 say、邮件网关、任意 webhook）。
  // 默认空 = 不启用。超时 5 秒，失败只记日志，不重试、不阻塞。
  webhook: { url: '', headers: {} },
}

const serviceOf = (ctx, key) => {
  try {
    return typeof ctx.get === 'function' ? ctx.get(key) : undefined
  } catch {
    return undefined
  }
}

const messageOf = (failure) => (failure instanceof Error ? failure.message : String(failure))

const baseName = (p) => {
  const value = String(p || '').replace(/[\\/]+$/, '')
  if (value === '') return ''
  const parts = value.split(/[\\/]/)
  return parts[parts.length - 1] || value
}

export function apply(ctx, config = {}) {
  const settings = { ...DEFAULTS, ...config }
  const events = []
  const running = new Map()
  // 客户端上报"我走的是哪条路"：event = 订阅 remote.$on；poll = 降级轮询
  let lastMode = { mode: '', at: 0, reason: '' }
  // 回执："卡片真的画出来了"。用来验证 宿主事件 → 浏览器 → 渲染 整条链路，
  // 不靠人眼确认（轮询/事件的差异也在这里暴露）。
  const shown = []
  let seq = 0

  /** 会话标题：先问 sessionTitle，再折 session/title 事件。 */
  const titleOf = (session) => {
    if (session === undefined || session === null) return ''
    const titles = serviceOf(ctx, 'sessionTitle')
    if (titles !== undefined && typeof titles.get === 'function') {
      try {
        const snapshot = titles.get(session)
        if (typeof snapshot?.title === 'string' && snapshot.title.trim() !== '') return snapshot.title.trim()
      } catch {
        /* 退到折事件 */
      }
    }
    try {
      const list = typeof session.snapshotEvents === 'function' ? session.snapshotEvents() : []
      for (let i = list.length - 1; i >= 0; i -= 1) {
        if (list[i]?.type === 'session/title' && typeof list[i].data?.title === 'string') return list[i].data.title.trim()
      }
    } catch {
      /* 读不到就空着 */
    }
    return ''
  }

  /** 最后一句 assistant 文本（只在内存快照上取，不读盘）。 */
  const lastTextOf = (session) => {
    try {
      const list = typeof session.snapshotEvents === 'function' ? session.snapshotEvents() : []
      for (let i = list.length - 1; i >= 0; i -= 1) {
        const event = list[i]
        if (event?.type !== 'assistant/message') continue
        if (event.surfaceOp !== undefined && event.surfaceOp !== 'append') continue
        const content = event.data?.message?.content
        if (!Array.isArray(content)) continue
        const text = content
          .filter((block) => block?.type === 'text' && typeof block.text === 'string')
          .map((block) => block.text)
          .join(' ')
          .replace(/\s+/g, ' ')
          .trim()
        if (text !== '') return text.slice(0, Math.max(20, Number(settings.textChars) || 120))
      }
    } catch {
      /* 读不到就不带摘要 */
    }
    return ''
  }

  /** 工作区标题：workspaceRegistry 有就用人起的名字，否则用目录名。 */
  let workspaceCache = { at: 0, list: [] }
  const workspaceOf = (cwd) => {
    const now = Date.now()
    if (now - workspaceCache.at > 30_000) {
      const registry = serviceOf(ctx, 'workspaceRegistry')
      const list = []
      if (registry !== undefined && typeof registry.list === 'function') {
        try {
          for (const item of registry.list() ?? []) {
            if (typeof item?.path === 'string') list.push({ path: item.path.replace(/[\\/]+$/, '').toLowerCase(), title: item.title || baseName(item.path) })
          }
        } catch {
          /* 拿不到就用目录名 */
        }
      }
      workspaceCache = { at: now, list }
    }
    const value = String(cwd || '').replace(/[\\/]+$/, '').toLowerCase()
    if (value === '') return { workspace: '', cwd: '' }
    const exact = workspaceCache.list.find((item) => item.path === value)
    const under = workspaceCache.list
      .filter((item) => value.startsWith(item.path + '/') || value.startsWith(item.path + '\\'))
      .sort((a, b) => b.path.length - a.path.length)
    return { workspace: (exact ?? under[0])?.title ?? baseName(cwd), cwd: String(cwd || '') }
  }

  const webhookOf = settings.webhook !== null && typeof settings.webhook === 'object' ? settings.webhook : { url: '' }

  /** 浏览器外通道：完成时打一次 webhook。失败只记，不影响页面通知。 */
  const fireWebhook = (record) => {
    const url = typeof webhookOf.url === 'string' ? webhookOf.url.trim() : ''
    if (url === '') return
    const body = JSON.stringify({
      kind: 'session-done',
      workspace: record.workspace,
      title: record.title,
      sessionId: record.sessionId,
      durationMs: record.durationMs,
      text: record.text,
      at: record.at,
    })
    ;(async () => {
      try {
        const headers = { 'content-type': 'application/json', ...(webhookOf.headers ?? {}) }
        const res = await fetch(url, { method: 'POST', headers, body, signal: AbortSignal.timeout(5000) })
        if (!res.ok) lastWebhookError = 'HTTP ' + res.status
      } catch (failure) {
        lastWebhookError = messageOf(failure).slice(0, 120)
      }
    })()
  }

  let lastWebhookError = ''

  const pushEvent = (event) => {
    seq += 1
    const record = { id: 'done-' + seq, ...event }
    events.unshift(record)
    const keep = Math.max(5, Number(settings.keep) || 50)
    while (events.length > keep) events.pop()
    fireWebhook(record)
    return record
  }

  // ── 订阅状态 ─────────────────────────────────────────────────────
  const onStatus = (payload) => {
    const agent = payload?.agent
    const session = agent?.session
    const sessionId = typeof session?.id === 'string' ? session.id : ''
    if (sessionId === '') return
    const status = payload?.status

    if (status === 'running') {
      const cwd = typeof session.header?.cwd === 'string' ? session.header.cwd : ''
      running.set(sessionId, { since: Date.now(), cwd, title: titleOf(session) })
      return
    }

    const previous = running.get(sessionId)
    if (previous === undefined) return
    running.delete(sessionId)

    const duration = Date.now() - previous.since
    const floor = Math.max(0, Number(settings.minRunMs) || 0)
    if (floor > 0 && duration < floor) return

    const place = workspaceOf(previous.cwd)
    pushEvent({
      at: Date.now(),
      sessionId,
      title: titleOf(session) || previous.title,
      workspace: place.workspace,
      cwd: place.cwd,
      durationMs: duration,
      text: lastTextOf(session),
    })
  }

  try {
    ctx.on('agent/status', onStatus)
  } catch (failure) {
    // 拿不到事件就退化成"没有通知"：不影响别的功能
    void messageOf(failure)
  }

  // ── 路由：客户端轮询 ──────────────────────────────────────────────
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
              pathname = new URL(String(req.url ?? '/'), 'indexeddb://x').pathname.replace(ROUTE, '') || '/'
            } catch {
              pathname = '/'
            }
            const method = String(req.method ?? 'GET').toUpperCase()

            if (pathname === '/mode' && method === 'POST') {
              let body
              try {
                const raw = await readBody(req)
                body = raw === '' ? {} : JSON.parse(raw)
                if (!body || typeof body !== 'object' || Array.isArray(body)) throw new Error('invalid body')
              } catch (error) {
                if (!res.destroyed) json(error.status ?? 400, { ok: false, error: 'invalid request body' })
                return
              }
              lastMode = { mode: String(body.mode ?? ''), reason: String(body.reason ?? ''), at: Date.now() }
              json(200, { ok: true, mode: lastMode })
              return
            }

            if (pathname === '/shown' && method === 'POST') {
              let body
              try {
                const raw = await readBody(req)
                body = raw === '' ? {} : JSON.parse(raw)
                if (!body || typeof body !== 'object' || Array.isArray(body)) throw new Error('invalid body')
              } catch (error) {
                if (!res.destroyed) json(error.status ?? 400, { ok: false, error: 'invalid request body' })
                return
              }
              shown.unshift({ at: Date.now(), ...body })
              while (shown.length > 20) shown.pop()
              json(200, { ok: true })
              return
            }

            if (pathname === '/shown' && method === 'GET') {
              json(200, { ok: true, count: shown.length, items: shown, clientMode: lastMode })
              return
            }

            if (pathname === '/list' && method === 'GET') {
              const url = new URL(String(req.url ?? '/'), 'http://localhost')
              const since = Number(url.searchParams.get('since') ?? '0') || 0
              const items = events.filter((event) => event.at > since)
              json(200, {
                ok: true,
                items: items.slice(0, 20),
                latest: events[0]?.at ?? 0,
                total: events.length,
                running: running.size,
                clientMode: lastMode,
                webhook: { enabled: (webhookOf.url ?? '') !== '', lastError: lastWebhookError },
              })
              return
            }

            // 事件驱动路径用：客户端收到 api-session/status 的"跑完了"之后，
            // 只要标题/工作区/最后一句，所以是一次性查询，不是列表轮询。
            if (pathname === '/info' && method === 'GET') {
              const url = new URL(String(req.url ?? '/'), 'http://localhost')
              const id = url.searchParams.get('id') ?? ''
              if (id === '') {
                json(400, { ok: false, code: 'MISSING_ID' })
                return
              }
              const sessions = serviceOf(ctx, 'sessions')
              let session
              try {
                session = sessions !== undefined && typeof sessions.get === 'function' ? sessions.get(id) : undefined
              } catch {
                session = undefined
              }
              const cwd = typeof session?.header?.cwd === 'string' ? session.header.cwd : running.get(id)?.cwd ?? ''
              const place = workspaceOf(cwd)
              json(200, {
                ok: true,
                sessionId: id,
                live: session !== undefined,
                title: titleOf(session) || running.get(id)?.title || '',
                workspace: place.workspace,
                cwd: place.cwd,
                text: session === undefined ? '' : lastTextOf(session),
              })
              return
            }

            // 冒烟用：造一条假事件，验证"右侧浮层能不能画出来"（不依赖真跑一次会话）
            if (pathname === '/test' && method === 'POST') {
              const place = workspaceOf(process.cwd())
              const record = pushEvent({
                at: Date.now(),
                sessionId: 'session-test-done-toast',
                title: '测试会话（点我没用，这是假事件）',
                workspace: place.workspace || '测试工作区',
                cwd: place.cwd,
                durationMs: 42_000,
                text: '这是一条测试完成通知：宿主 → 路由 → 客户端浮层 的通路是否通。',
              })
              json(200, { ok: true, event: record })
              return
            }

            json(404, { ok: false, code: 'NOT_FOUND', path: pathname })
          },
        }),
      'done-toast: routes',
    )
  })

  return { events, running }
}
