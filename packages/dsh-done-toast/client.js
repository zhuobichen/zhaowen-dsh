/**
 * dsh-done-toast · 浏览器半边（只发系统通知，不做页面浮层）
 *
 * 决定：会话完成的通知**只走系统级**（浏览器 Notification → Windows 通知中心）。
 * 页面内浮层已删除——它只在"你正看着页面"时有用，而那恰恰是你不需要提醒的时候。
 *
 * 链路：
 *   宿主 agent-loop 状态变化 → api-session/status 事件
 *     → 浏览器记 running 起点，running→idle 时取一次 /info（标题/工作区/最后一句）
 *     → 页面不可见/失焦 → new Notification(...)（点击回窗口并跳会话）
 *
 * 权限：Notification.requestPermission 需要用户手势，所以首次 pointerdown/keydown
 * 时申请一次；权限状态会回报到 /mode，排障不用猜（granted / denied / default）。
 *
 * 降级：remote.$on 不可用时退回轮询 /list?since=；权限没拿到时只回报 blocked，
 * 不在页面上补浮层（按产品决定：宁可安静，也不要一个"只有你能看见"的假通知）。
 *
 * ⚠ 信封 id 必须等于包名（check-plugins 校验，写错浏览器静默丢弃）。
 */
window.__ModuleLoader__.load({
  id: '@zhuobichen/dsh-done-toast',
  factory(require) {
    var module = { exports: {} }
    var exports = module.exports

    const BASE = '/dsh-done-toast'
    const CURSOR_KEY = 'dsh.done-toast.cursor'
    const FALLBACK_POLL_MS = 5000

    const permission = () => (typeof Notification === 'undefined' ? 'unsupported' : Notification.permission)

    /** 只在用户看不到页面时通知——看得到的时候不需要打扰。 */
    const pageHidden = () => {
      try {
        if (document.visibilityState === 'hidden') return true
        if (typeof document.hasFocus === 'function') return !document.hasFocus()
      } catch {
        /* 判断不了就当可见 */
      }
      return false
    }

    const report = (payload) => {
      try {
        fetch(BASE + '/shown', {
          method: 'POST',
          headers: { 'content-type': 'application/json' },
          body: JSON.stringify(payload),
        }).catch(() => {})
      } catch {
        /* 回报失败不影响通知 */
      }
    }

    const fmtDuration = (ms) => {
      const sec = Math.max(0, Math.round((Number(ms) || 0) / 1000))
      if (sec < 60) return sec + ' 秒'
      return Math.floor(sec / 60) + ' 分 ' + (sec % 60) + ' 秒'
    }

    function apply(ctx) {
      let remote
      try {
        remote = typeof ctx.get === 'function' ? ctx.get('remote') : undefined
      } catch {
        remote = undefined
      }
      if (remote === undefined && typeof ctx.remote === 'object') remote = ctx.remote

      const eventDriven = remote !== undefined && typeof remote.$on === 'function'

      // 上报路径与权限状态：售后看到的就是这个
      report({ kind: 'mode', mode: eventDriven ? 'event' : 'poll', permission: permission() })

      // 权限申请（用户手势时）
      let asked = false
      const askPermission = () => {
        if (asked || permission() !== 'default') return
        asked = true
        try {
          Notification.requestPermission().then((result) => {
            report({ kind: 'permission', permission: result })
          })
        } catch {
          /* 老浏览器忽略 */
        }
      }
      window.addEventListener('pointerdown', askPermission, { once: true })
      window.addEventListener('keydown', askPermission, { once: true })

      const openSession = (sessionId) => {
        let workspace
        try {
          workspace = typeof ctx.get === 'function' ? ctx.get('uiWorkspace') : undefined
        } catch {
          workspace = undefined
        }
        if (workspace === undefined || typeof workspace.openSession !== 'function') return
        try {
          workspace.openSession(sessionId)
        } catch {
          workspace.openSession({ sessionId })
        }
      }

      const notify = async (sessionId, durationMs, at) => {
        if (typeof sessionId !== 'string' || sessionId === '') return
        if (!pageHidden()) return // 你正看着页面：不打扰

        const state = permission()
        if (state !== 'granted') {
          report({ kind: 'blocked', sessionId, permission: state, at })
          return
        }

        let info = {}
        try {
          const res = await fetch(BASE + '/info?id=' + encodeURIComponent(sessionId), { cache: 'no-store' })
          const body = await res.json()
          if (body.ok === true) info = body
        } catch {
          /* 详情拿不到就发个只有会话的 */
        }

        try {
          const title = (info.workspace ? info.workspace + ' · ' : '') + (info.title || String(sessionId).slice(0, 8))
          const body = (info.text || '跑完了') + '（' + fmtDuration(durationMs) + '）'
          // requireInteraction：**不自动消失**，停在屏幕上直到用户点它或手动关掉。
          // 默认行为是 Windows 自己 5 秒收起——人一转身就错过了，等于没通知。
          // tag 用 sessionId：同一条会话连续跑完只替换上一条，不堆积。
          const note = new Notification(title, {
            body,
            tag: sessionId,
            silent: false,
            requireInteraction: true,
          })
          note.onclick = () => {
            try {
              window.focus()
            } catch {
              /* 聚焦失败不影响跳转 */
            }
            openSession(sessionId)
            try {
              note.close()
            } catch {
              /* 已经关掉就算了 */
            }
          }
          report({ kind: 'shown', channel: 'system', sessionId, title, workspace: info.workspace ?? '', durationMs, at })
        } catch (failure) {
          report({ kind: 'blocked', sessionId, permission: state, error: String(failure?.message ?? failure).slice(0, 120), at })
        }
      }

      // 主路径：订阅宿主事件，自己算 running→idle
      if (eventDriven) {
        const runningSince = new Map()
        try {
          ctx.effect(
            () =>
              remote.$on('api-session/status', (sessionId, running) => {
                if (typeof sessionId !== 'string') return
                if (running === true) {
                  if (!runningSince.has(sessionId)) runningSince.set(sessionId, Date.now())
                  return
                }
                const since = runningSince.get(sessionId)
                runningSince.delete(sessionId)
                const at = Date.now()
                notify(sessionId, since === undefined ? 0 : at - since, at).catch(() => {})
              }),
            'done-toast: status subscription',
          )
        } catch {
          /* 订阅失败就什么都没有，不崩 */
        }
        return
      }

      // 降级：拿不到 remote.$on 时轮询（功能相同，慢一点）
      let cursor = (() => {
        try {
          const value = Number(window.localStorage.getItem(CURSOR_KEY))
          if (Number.isFinite(value) && value > 0) return value
        } catch {
          /* 首次 */
        }
        return Date.now() - 15 * 60_000
      })()

      const poll = async () => {
        try {
          const res = await fetch(BASE + '/list?since=' + cursor, { cache: 'no-store' })
          const body = await res.json()
          if (body.ok !== true) return
          for (const item of (body.items ?? []).slice().reverse()) {
            if (typeof item.at !== 'number' || item.at <= cursor) continue
            cursor = Math.max(cursor, item.at)
            try {
              window.localStorage.setItem(CURSOR_KEY, String(cursor))
            } catch {
              /* 存不上就每次重补最近 15 分钟 */
            }
            notify(item.sessionId, item.durationMs, item.at).catch(() => {})
          }
        } catch {
          /* 主机没起来：下一轮 */
        }
      }
      poll()
      ctx.effect(() => {
        const timer = setInterval(poll, FALLBACK_POLL_MS)
        return () => clearInterval(timer)
      }, 'done-toast: fallback poll')
    }

    exports.name = '@zhuobichen/dsh-done-toast'
    exports.inject = []
    exports.apply = apply
    return module.exports
  },
})
