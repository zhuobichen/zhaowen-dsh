/**
 * dsh-done-toast · 浏览器半边（事件驱动，不轮询）
 *
 * 「某条会话跑完了」这件事在浏览器里**能直接收到**：客户端 remote 面导出了
 * `api-session/status` 事件（`ui-session` 自己就是这么感知 running 变化的）。
 * 所以这里订阅它、自己算 running→idle，只有需要标题/工作区/最后一句时才向宿主
 * 请求一次 `/info`——**一次完成一个请求**，没有轮询。
 *
 * 降级：万一 `remote.$on` 不可用（版本差异），退回轮询 `/list?since=`，
 * 功能不变、只是慢一点。
 *
 * ⚠ 信封 id 必须等于包名（check-plugins 校验，写错浏览器静默丢弃）。
 */
window.__ModuleLoader__.load({
  id: '@zhuobichen/dsh-done-toast',
  factory(require) {
    var module = { exports: {} }
    var exports = module.exports

    const react = require('react')
    const el = react.createElement
    const { useState, useEffect, useCallback, useRef } = react

    const BASE = '/dsh-done-toast'
    const CURSOR_KEY = 'dsh.done-toast.cursor'
    const FALLBACK_POLL_MS = 5000
    const AUTO_DISMISS_MS = 15000

    const CSS = `
.dt-stack{position:absolute;right:18px;bottom:18px;display:flex;flex-direction:column;gap:10px;
  width:330px;max-width:calc(100vw - 36px);pointer-events:none;z-index:40}
.dt-card{pointer-events:auto;background:var(--dsw-alias-bg-1,#1f2328);color:var(--dsw-alias-fg-1,#e8eaed);
  border:1px solid var(--dsw-alias-border-l2,#3a4048);border-radius:12px;
  box-shadow:0 10px 28px rgba(0,0,0,.28);padding:11px 12px;cursor:pointer;
  display:flex;flex-direction:column;gap:5px;animation:dt-in .18s ease-out}
.dt-card:hover{border-color:var(--dsw-alias-accent,#4d6bfe)}
@keyframes dt-in{from{opacity:0;transform:translateY(8px)}to{opacity:1;transform:none}}
.dt-head{display:flex;align-items:baseline;gap:6px}
.dt-ws{font-size:11px;color:var(--dsw-alias-fg-3,#9aa4b2);white-space:nowrap}
.dt-name{font-size:13px;font-weight:600;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.dt-x{margin-left:auto;border:none;background:none;color:var(--dsw-alias-fg-3,#9aa4b2);cursor:pointer;
  font-size:14px;line-height:1;padding:0 2px}
.dt-x:hover{color:var(--dsw-alias-fg-1,#e8eaed)}
.dt-text{font-size:12px;line-height:1.55;color:var(--dsw-alias-fg-2,#c9cdd4);display:-webkit-box;
  -webkit-line-clamp:3;-webkit-box-orient:vertical;overflow:hidden}
.dt-meta{font-size:11px;color:var(--dsw-alias-fg-3,#9aa4b2)}
.dt-dot{width:6px;height:6px;border-radius:50%;background:#28c840;display:inline-block;margin-right:5px}
`

    const cssId = 'dsh-done-toast/style'
    if (typeof document !== 'undefined' && document.querySelector('style[data-plugin-css=' + JSON.stringify(cssId) + ']') === null) {
      const tag = document.createElement('style')
      tag.dataset.plugin = 'dsh-done-toast'
      tag.dataset.pluginCss = cssId
      tag.textContent = CSS
      document.head.appendChild(tag)
    }

    /**
     * 系统级通知（浏览器 Notification）：标签页切走/最小化时由操作系统弹出。
     *
     * 为什么要它：页面内浮层只在页面可见时有意义；真离开浏览器就没用了。
     * 权限模型：Notification.requestPermission 需要用户手势，所以在第一次
     * 点击/按键时申请一次（挂一次性监听）。
     */
    const notifyState = { asked: false }

    const ensurePermission = () => {
      if (typeof Notification === 'undefined') return
      if (Notification.permission !== 'default') return
      if (notifyState.asked) return
      notifyState.asked = true
      try {
        Notification.requestPermission().catch(() => {})
      } catch {
        /* 老浏览器：忽略 */
      }
    }

    /** 只有在"用户看不到页面"时才走系统通知，避免和浮层重复打扰。 */
    const pageHidden = () => {
      try {
        if (document.visibilityState === 'hidden') return true
        if (typeof document.hasFocus === 'function') return !document.hasFocus()
      } catch {
        /* 判断不了就当可见 */
      }
      return false
    }

    const fireSystemNotification = (item, openSession) => {
      if (typeof Notification === 'undefined') return false
      if (Notification.permission !== 'granted') return false
      if (!pageHidden()) return false
      try {
        const title = (item.workspace ? item.workspace + ' · ' : '') + (item.title || String(item.sessionId).slice(0, 8))
        const body = (item.text || '跑完了') + '（' + fmtDuration(item.durationMs) + '）'
        const note = new Notification(title, { body, tag: item.id, silent: false })
        note.onclick = () => {
          try {
            window.focus()
          } catch {
            /* 聚焦失败不影响跳转 */
          }
          if (openSession !== null) {
            try {
              openSession(item.sessionId)
            } catch {
              /* 会话没了 */
            }
          }
          note.close()
        }
        return true
      } catch {
        return false
      }
    }

    const fmtDuration = (ms) => {
      const sec = Math.max(0, Math.round((Number(ms) || 0) / 1000))
      if (sec < 60) return sec + ' 秒'
      return Math.floor(sec / 60) + ' 分 ' + (sec % 60) + ' 秒'
    }

    function Toasts(props) {
      const openSession = props && typeof props.openSession === 'function' ? props.openSession : null
      const [items, setItems] = useState([])
      const seen = useRef(new Set())
      const runningSince = useRef(new Map())

      const dismiss = useCallback((id) => {
        setItems((prev) => prev.filter((item) => item.id !== id))
      }, [])

      /** 收到"某会话跑完了"：补一次详情，然后弹卡片。 */
      const handleDone = useCallback(async (sessionId, durationMs, at) => {
        if (typeof sessionId !== 'string' || sessionId === '') return
        let info = {}
        try {
          const res = await fetch(BASE + '/info?id=' + encodeURIComponent(sessionId), { cache: 'no-store' })
          const body = await res.json()
          if (body.ok === true) info = body
        } catch {
          /* 详情拿不到就画个只有时间和 id 的卡片 */
        }
        // 抑制：你正在看的那条会话不弹（否则每轮对话都弹一次）
        const activeTitle = String(document.title || '').split(' — ')[0].trim()
        const title = String(info.title || '')
        if (activeTitle !== '' && title !== '' && title === activeTitle) return

        const id = 'done-' + sessionId + '-' + at
        if (seen.current.has(id)) return
        seen.current.add(id)

        const item = {
          id,
          sessionId,
          at,
          durationMs,
          title,
          workspace: String(info.workspace || ''),
          text: String(info.text || ''),
        }
        // 页面在前台 → 浮层；不在前台 → 系统通知（两者只出一个，不重复打扰）
        if (fireSystemNotification(item, openSession)) {
          try {
            fetch(BASE + '/shown', {
              method: 'POST',
              headers: { 'content-type': 'application/json' },
              body: JSON.stringify({ sessionId, title: item.title, workspace: item.workspace, durationMs, at, channel: 'system' }),
            }).catch(() => {})
          } catch {
            /* 回执失败不影响通知 */
          }
          return
        }

        setItems((prev) => [item].concat(prev).slice(0, 4))
        // 回执：证明卡片真的渲染了（服务端可查，不靠人眼）
        try {
          fetch(BASE + '/shown', {
            method: 'POST',
            headers: { 'content-type': 'application/json' },
            body: JSON.stringify({ sessionId, title: item.title, workspace: item.workspace, durationMs, at, channel: 'toast' }),
          }).catch(() => {})
        } catch {
          /* 回执失败不影响通知 */
        }
      }, [])

      // 主路径：订阅宿主事件，自己在浏览器里算 running→idle
      useEffect(() => {
        // 权限申请需要用户手势：挂一次性监听
        const ask = () => ensurePermission()
        window.addEventListener('pointerdown', ask, { once: true })
        window.addEventListener('keydown', ask, { once: true })

        let dispose
        try {
          const ctxRemote = window.__DSH_DONE_TOAST_REMOTE__
          if (ctxRemote !== undefined && typeof ctxRemote.$on === 'function') {
            dispose = ctxRemote.$on('api-session/status', (sessionId, running) => {
              if (typeof sessionId !== 'string') return
              if (running === true) {
                if (!runningSince.current.has(sessionId)) runningSince.current.set(sessionId, Date.now())
                return
              }
              const since = runningSince.current.get(sessionId)
              runningSince.current.delete(sessionId)
              const at = Date.now()
              handleDone(sessionId, since === undefined ? 0 : at - since, at)
            })
          }
        } catch {
          dispose = undefined
        }
        return () => {
          if (typeof dispose === 'function') dispose()
        }
      }, [handleDone])

      // 降级路径：拿不到 remote.$on 时轮询（功能相同，只是慢）
      useEffect(() => {
        if (window.__DSH_DONE_TOAST_EVENT_DRIVEN__ === true) return undefined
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
              handleDone(item.sessionId, item.durationMs, item.at)
            }
          } catch {
            /* 主机没起来：下一轮 */
          }
        }
        poll()
        const timer = setInterval(poll, FALLBACK_POLL_MS)
        return () => clearInterval(timer)
      }, [handleDone])

      // 到点自动消失
      useEffect(() => {
        if (items.length === 0) return undefined
        const timers = items.map((item) => setTimeout(() => dismiss(item.id), AUTO_DISMISS_MS))
        return () => timers.forEach((timer) => clearTimeout(timer))
      }, [items, dismiss])

      if (items.length === 0) return null

      return el(
        'div',
        { className: 'dt-stack' },
        ...items.map((item) =>
          el(
            'div',
            {
              className: 'dt-card',
              key: item.id,
              onClick: () => {
                if (openSession !== null) {
                  try {
                    openSession(item.sessionId)
                  } catch {
                    /* 会话没了就只是点了没反应 */
                  }
                }
                dismiss(item.id)
              },
              title: '点击打开这条会话',
            },
            el(
              'div',
              { className: 'dt-head' },
              el('span', { className: 'dt-dot' }),
              el('span', { className: 'dt-ws' }, (item.workspace || '未知工作区') + ' ·'),
              el('span', { className: 'dt-name' }, item.title || String(item.sessionId).slice(0, 8)),
              el(
                'button',
                {
                  className: 'dt-x',
                  onClick: (event) => {
                    event.stopPropagation()
                    dismiss(item.id)
                  },
                  title: '关闭',
                },
                '×',
              ),
            ),
            item.text !== '' ? el('div', { className: 'dt-text' }, item.text) : null,
            el('div', { className: 'dt-meta' }, '跑了 ' + fmtDuration(item.durationMs) + ' · 刚刚完成'),
          ),
        ),
      )
    }

    function apply(ctx) {
      try {
        const off = JSON.parse(window.localStorage.getItem('dsh-workbench-off') || '{}')
        if (off['done-toast'] === true) return
      } catch {
        /* localStorage 不可用就当全开 */
      }

      // 把 remote 面交给组件（组件在 render 里拿不到 ctx）；同时标记事件驱动是否可用
      let remote
      try {
        remote = typeof ctx.get === 'function' ? ctx.get('remote') : undefined
      } catch {
        remote = undefined
      }
      // 有些版本 remote 是 ctx 上的属性而不是 get() 得到的服务
      if (remote === undefined && typeof ctx.remote === 'object') remote = ctx.remote
      const eventDriven = remote !== undefined && typeof remote.$on === 'function'
      try {
        window.__DSH_DONE_TOAST_REMOTE__ = remote
        window.__DSH_DONE_TOAST_EVENT_DRIVEN__ = eventDriven
      } catch {
        /* 只读环境忽略 */
      }
      // 上报一次：事后可以看到浏览器到底走的哪条路
      try {
        fetch(BASE + '/mode', {
          method: 'POST',
          headers: { 'content-type': 'application/json' },
          body: JSON.stringify({
            mode: eventDriven ? 'event' : 'poll',
            reason: remote === undefined ? 'remote 不可用' : 'remote.$on 不可用',
          }),
        }).catch(() => {})
      } catch {
        /* 忽略 */
      }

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

      try {
        ctx.slots.inject('shell.overlay', function () {
          return ctx.slots.register(
            { name: 'shell.overlay', id: 'done-toast', order: 90 },
            function (props) {
              return el(Toasts, Object.assign({}, props, { openSession }))
            },
          )
        })
      } catch {
        /* 浮层注册失败就安静地没有通知 */
      }
    }

    exports.name = '@zhuobichen/dsh-done-toast'
    exports.inject = ['slots']
    exports.apply = apply
    return module.exports
  },
})
