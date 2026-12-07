/**
 * dsh-done-toast · 浏览器半边：右下角浮层。
 *
 * 只做三件事：轮询主机侧的完成事件 → 画成卡片 → 点一下跳过去。
 * 不自己判断"谁跑完了"（那是主机侧 agent/status 的活），也不读会话日志。
 *
 * 为什么放在 `shell.overlay`：它横跨所有列、在滚动容器之外，正好放浮层；
 * 注意浮层本身 `pointer-events: none`，卡片刻意开 `auto`，否则点不动。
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
    const POLL_MS = 5000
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

    const readCursor = () => {
      try {
        const raw = window.localStorage.getItem(CURSOR_KEY)
        const value = Number(raw)
        if (Number.isFinite(value) && value > 0) return value
      } catch {
        /* 读不到就当首次 */
      }
      // 首次进入：只补最近 15 分钟的，避免把历史完成全部弹一遍
      return Date.now() - 15 * 60_000
    }

    const writeCursor = (value) => {
      try {
        window.localStorage.setItem(CURSOR_KEY, String(value))
      } catch {
        /* 存不上就每次重新补，反正只弹最近 15 分钟 */
      }
    }

    const ago = (at) => {
      const diff = Math.max(0, Date.now() - at)
      if (diff < 60_000) return '刚刚'
      if (diff < 3_600_000) return Math.floor(diff / 60_000) + ' 分钟前'
      return Math.floor(diff / 3_600_000) + ' 小时前'
    }

    const fmtDuration = (ms) => {
      const sec = Math.round((Number(ms) || 0) / 1000)
      if (sec < 60) return sec + ' 秒'
      const min = Math.floor(sec / 60)
      return min + ' 分 ' + (sec % 60) + ' 秒'
    }

    function Toasts(props) {
      const openSession = props && typeof props.openSession === 'function' ? props.openSession : null
      const [items, setItems] = useState([])
      const cursor = useRef(readCursor())

      const dismiss = useCallback((id) => {
        setItems((prev) => prev.filter((item) => item.id !== id))
      }, [])

      const poll = useCallback(async () => {
        try {
          const res = await fetch(BASE + '/list?since=' + cursor.current, { cache: 'no-store' })
          const body = await res.json()
          if (body.ok !== true) return
          // 抑制：**你正在看的那条会话**不弹（不然每轮对话都弹一次，纯噪音）。
          // 当前会话标题来自 document.title（布局层会写成 `<会话标题> — <产品名>`）。
          const activeTitle = String(document.title || '').split(' — ')[0].trim()
          const fresh = (body.items ?? []).filter(
            (item) =>
              typeof item.at === 'number' &&
              item.at > cursor.current &&
              !(activeTitle !== '' && String(item.title || '').trim() === activeTitle),
          )
          if (fresh.length === 0) {
            if (typeof body.latest === 'number' && body.latest > cursor.current) cursor.current = body.latest
            return
          }
          cursor.current = Math.max(cursor.current, ...fresh.map((item) => item.at))
          writeCursor(cursor.current)
          setItems((prev) => {
            const known = new Set(prev.map((item) => item.id))
            const add = fresh.filter((item) => !known.has(item.id))
            return add.concat(prev).slice(0, 4)
          })
        } catch {
          /* 主机没起来：下一轮再试 */
        }
      }, [])

      useEffect(() => {
        poll()
        const timer = setInterval(poll, POLL_MS)
        return () => clearInterval(timer)
      }, [poll])

      // 自动消失：每条到点自己走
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
                if (openSession === null) return
                try {
                  openSession(item.sessionId)
                } catch {
                  /* 会话没了就只是点了没反应 */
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
            el('div', { className: 'dt-meta' }, '跑了 ' + fmtDuration(item.durationMs) + ' · ' + ago(item.at) + ' 完成'),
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
        /* 浮层注册失败就安静地没有通知，不影响其它功能 */
      }
    }

    exports.name = '@zhuobichen/dsh-done-toast'
    exports.inject = ['slots']
    exports.apply = apply
    return module.exports
  },
})
