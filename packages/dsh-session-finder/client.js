/**
 * dsh-session-finder · 浏览器半边（新拟态 / Soft UI）
 *
 * 设计参考：设计工作台 ui-neumorphism（neumorphism.io 那套）——同一底色上靠
 * 「左上亮、右下暗」的双阴影把控件凸起来，按下/输入框则用 inset 变凹，几乎没有边框。
 *
 * 对齐规范的三条：
 *   1. **底色 = 控件色**（浅色 #e0e0e0 / 暗色 #2b3038），换色就破功，所以卡片、输入框、
 *      按钮全部用同一个底，只靠阴影分层；
 *   2. **双阴影定生死**：`box-shadow: 10px 10px 24px <暗>, -10px -10px 24px <亮>`，
 *      凹进去的控件加 `inset`；
 *   3. **可访问性是硬伤**：规范说灰底灰字通常不到 3:1。所以文字一律用深海军蓝
 *      `#1b2733`（在 #e0e0e0 上 12.3:1），次要信息 `#4c5a68`（6.2:1），
 *      高亮不用淡黄，用深蓝底白字。
 *
 * 另一条克制：规范提醒"别做大面积，只用在控件上"。所以**不做整页软阴影**——
 * 页面留白、层级靠字号/间距，只有搜索框、卡片、按钮、历史胶囊是拟态件。
 *
 * ⚠ 信封 id 必须等于包名（check-plugins.mjs 校验，写错浏览器静默丢弃）。
 */
window.__ModuleLoader__.load({
  id: '@zhuobichen/dsh-session-finder',
  factory(require) {
    var module = { exports: {} }
    var exports = module.exports

    const react = require('react')
    const el = react.createElement
    const { useState, useEffect, useCallback, useRef } = react

    const BASE = '/dsh-session-finder'
    const TAB_ID = 'session-finder-main'
    const PANEL_ID = 'session-finder-view'
    const TAB_LABEL = '检索'

    const CSS = `
.sf-page{--sf-base:#e0e0e0;--sf-dark:#bebebe;--sf-light:#ffffff;--sf-ink:#1b2733;--sf-ink-2:#4c5a68;--sf-accent:#22405e;
  height:100%;overflow:auto;background:transparent;color:var(--sf-ink);
  font-family:ui-sans-serif,system-ui,"Segoe UI","Microsoft YaHei",sans-serif;font-size:13.5px;line-height:1.65}
html[data-ds-dark-theme] .sf-page{--sf-base:#2b3038;--sf-dark:#1c2026;--sf-light:#3a4048;--sf-ink:#eef1f4;--sf-ink-2:#b6bec8;--sf-accent:#9ec3e8}
.sf-wrap{display:flex;flex-direction:column;gap:16px;padding:20px 22px 44px;max-width:920px;margin:0 auto}

.sf-raise{background:var(--sf-base);border-radius:16px;
  box-shadow:8px 8px 20px var(--sf-dark),-8px -8px 20px var(--sf-light)}
.sf-sink{background:var(--sf-base);border-radius:14px;
  box-shadow:inset 5px 5px 12px var(--sf-dark),inset -5px -5px 12px var(--sf-light)}

.sf-head{display:flex;align-items:flex-end;gap:10px;flex-wrap:wrap}
.sf-title{font-size:17px;font-weight:650;letter-spacing:.2px}
.sf-sub{font-size:12px;color:var(--sf-ink-2)}
.sf-spacer{flex:1}

.sf-search{display:flex;gap:10px;align-items:stretch}
.sf-field{display:flex;align-items:center;gap:8px;flex:1;min-width:0;padding:10px 14px}
.sf-field input{flex:1;min-width:0;border:none;outline:none;background:transparent;color:var(--sf-ink);font:inherit}
.sf-field input::placeholder{color:var(--sf-ink-2);opacity:.85}
.sf-go{padding:0 20px;font:inherit;font-weight:600;color:var(--sf-accent);background:var(--sf-base);
  border:none;border-radius:14px;cursor:pointer;
  box-shadow:6px 6px 14px var(--sf-dark),-6px -6px 14px var(--sf-light)}
.sf-go:active{box-shadow:inset 4px 4px 10px var(--sf-dark),inset -4px -4px 10px var(--sf-light)}
.sf-go[disabled]{color:var(--sf-ink-2);cursor:default}

.sf-intent{font-size:12px;color:var(--sf-ink-2);padding:0 4px}

.sf-label{font-size:12px;font-weight:600;color:var(--sf-ink-2);letter-spacing:.3px;padding:0 4px;display:flex;align-items:center;gap:8px}
.sf-chip-row{display:flex;flex-wrap:wrap;gap:8px}
.sf-chip{padding:5px 12px;font-size:12px;color:var(--sf-ink);background:var(--sf-base);border:none;border-radius:999px;cursor:pointer;
  box-shadow:4px 4px 10px var(--sf-dark),-4px -4px 10px var(--sf-light)}
.sf-chip:hover{color:var(--sf-accent)}
.sf-chip:active{box-shadow:inset 3px 3px 8px var(--sf-dark),inset -3px -3px 8px var(--sf-light)}
.sf-chip small{color:var(--sf-ink-2);margin-left:6px}
.sf-textbtn{background:none;border:none;color:var(--sf-ink-2);font:inherit;font-size:12px;cursor:pointer;padding:0 2px;text-decoration:underline;text-underline-offset:2px}

.sf-card{padding:14px 16px;display:flex;flex-direction:column;gap:8px}
.sf-card-head{display:flex;align-items:center;gap:10px;flex-wrap:wrap}
.sf-name{font-size:14px;font-weight:650;color:var(--sf-ink);cursor:pointer}
.sf-name:hover{color:var(--sf-accent);text-decoration:underline;text-underline-offset:2px}
.sf-meta{font-size:11.5px;color:var(--sf-ink-2)}
.sf-open{padding:4px 14px;font:inherit;font-size:12px;font-weight:600;color:var(--sf-accent);background:var(--sf-base);
  border:none;border-radius:10px;cursor:pointer;
  box-shadow:4px 4px 9px var(--sf-dark),-4px -4px 9px var(--sf-light)}
.sf-open:active{box-shadow:inset 3px 3px 7px var(--sf-dark),inset -3px -3px 7px var(--sf-light)}
.sf-hits{display:flex;flex-direction:column;gap:6px}
.sf-hit{font-size:12.5px;color:var(--sf-ink-2);padding-left:10px;border-left:2px solid var(--sf-dark)}
.sf-hit b{color:var(--sf-ink);font-weight:600}
.sf-mark{background:var(--sf-accent);color:#fdfefe;border-radius:4px;padding:0 3px;font-weight:600}
.sf-empty{padding:18px 4px;font-size:12.5px;color:var(--sf-ink-2)}
.sf-err{font-size:12.5px;color:#9c2b2b}
html[data-ds-dark-theme] .sf-err{color:#f0b4b4}
`

    const cssId = 'dsh-session-finder/style'
    if (typeof document !== 'undefined' && document.querySelector('style[data-plugin-css=' + JSON.stringify(cssId) + ']') === null) {
      const tag = document.createElement('style')
      tag.dataset.plugin = 'dsh-session-finder'
      tag.dataset.pluginCss = cssId
      tag.textContent = CSS
      document.head.appendChild(tag)
    }

    /** 片段里的 «命中» → 深底白字的高亮块 */
    const renderSnippet = (value) => {
      const parts = []
      let rest = String(value ?? '')
      let guard = 0
      while (guard < 40) {
        guard += 1
        const start = rest.indexOf('«')
        if (start < 0) break
        const end = rest.indexOf('»', start + 1)
        if (end < 0) break
        if (start > 0) parts.push(rest.slice(0, start))
        parts.push(el('span', { className: 'sf-mark', key: 'm' + guard }, rest.slice(start + 1, end)))
        rest = rest.slice(end + 1)
      }
      if (rest !== '') parts.push(rest)
      return parts.length === 0 ? String(value ?? '') : parts
    }

    function Panel(props) {
      const openSession = props && typeof props.openSession === 'function' ? props.openSession : null
      const [query, setQuery] = useState('')
      const [busy, setBusy] = useState(false)
      const [result, setResult] = useState(null)
      const [error, setError] = useState('')
      const [status, setStatus] = useState(null)
      const [history, setHistory] = useState([])
      const inputRef = useRef(null)

      const loadSide = useCallback(async () => {
        try {
          const [sRes, hRes] = await Promise.all([
            fetch(BASE + '/status', { cache: 'no-store' }),
            fetch(BASE + '/history?limit=10', { cache: 'no-store' }),
          ])
          const s = await sRes.json()
          const h = await hRes.json()
          if (s.ok === true) setStatus(s)
          if (h.ok === true) setHistory(h.items ?? [])
        } catch {
          /* 侧信息读不到不影响检索 */
        }
      }, [])

      useEffect(() => {
        loadSide()
        const timer = setInterval(loadSide, 15000)
        return () => clearInterval(timer)
      }, [loadSide])

      const run = useCallback(
        async (text) => {
          const value = String(text ?? '').trim()
          if (value === '' || busy) return
          setBusy(true)
          setError('')
          try {
            const res = await fetch(BASE + '/search?limit=10&q=' + encodeURIComponent(value), { cache: 'no-store' })
            const body = await res.json()
            if (body.ok !== true) setError(body.error || body.code || '检索失败')
            else setResult(body)
          } catch (failure) {
            setError(String(failure?.message ?? failure))
          } finally {
            setBusy(false)
            loadSide()
          }
        },
        [busy, loadSide],
      )

      const clearHistory = async () => {
        try {
          await fetch(BASE + '/history/clear', { method: 'POST' })
          setHistory([])
        } catch {
          /* 清不掉就算了 */
        }
      }

      const open = (id) => {
        if (openSession === null) {
          setError('这个入口拿不到 uiWorkspace，打不开会话。')
          return
        }
        try {
          openSession(id)
        } catch (failure) {
          setError('打不开会话：' + String(failure?.message ?? failure))
        }
      }

      // ↑ 把上一次查询填回输入框（键盘顺手，不引入命令模式）
      const onKeyDown = (event) => {
        if (event.key === 'Enter') {
          event.preventDefault()
          run(query)
          return
        }
        if (event.key === 'ArrowUp' && history.length > 0 && query === '') {
          event.preventDefault()
          setQuery(history[0].query ?? '')
        }
      }

      const intent = result?.ok === true ? result.intent : null
      const sessions = result?.ok === true ? result.sessions ?? [] : []

      return el(
        'div',
        { className: 'sf-page' },
        el(
          'div',
          { className: 'sf-wrap' },
          el(
            'div',
            { className: 'sf-head' },
            el('div', null, el('div', { className: 'sf-title' }, '会话检索'), el('div', { className: 'sf-sub' }, '按意思找「这件事在哪条会话里聊过」')),
            el('div', { className: 'sf-spacer' }),
            status?.ok === true
              ? el('div', { className: 'sf-sub' }, status.sessions + ' 条会话 · ' + status.docs + ' 轮 · ' + (status.bytes / 1048576).toFixed(1) + ' MB')
              : null,
          ),

          el(
            'div',
            { className: 'sf-search' },
            el(
              'div',
              { className: 'sf-sink sf-field' },
              el('input', {
                ref: inputRef,
                value: query,
                placeholder: '例如：定时任务是什么时候加的 / 上次改 cordis.patch.yml 是哪次',
                onChange: (event) => setQuery(event.target.value),
                onKeyDown,
                spellCheck: false,
              }),
            ),
            el('button', { className: 'sf-go', onClick: () => run(query), disabled: busy }, busy ? '检索中' : '检索'),
          ),

          intent !== null
            ? el(
                'div',
                { className: 'sf-intent' },
                '意图 ' +
                  intent.source +
                  '/' +
                  intent.intent +
                  (typeof intent.confidence === 'number' ? ' · ' + intent.confidence.toFixed(2) : '') +
                  ' · 命中 ' +
                  sessions.length +
                  ' 会话' +
                  (result.plan?.relaxed ? ' · 已放宽（' + result.plan.relaxed + '）' : ''),
              )
            : null,

          error !== '' ? el('div', { className: 'sf-err' }, error) : null,

          history.length > 0
            ? el(
                'div',
                { style: { display: 'flex', flexDirection: 'column', gap: 8 } },
                el(
                  'div',
                  { className: 'sf-label' },
                  '最近检索',
                  el('div', { className: 'sf-spacer' }),
                  el('button', { className: 'sf-textbtn', onClick: clearHistory }, '清空'),
                ),
                el(
                  'div',
                  { className: 'sf-chip-row' },
                  ...history.map((item, index) =>
                    el(
                      'button',
                      {
                        className: 'sf-chip',
                        key: String(item.at) + index,
                        title: (item.source === 'agent' ? 'AI · ' : '我 · ') + item.at + ' · 命中 ' + item.hits,
                        onClick: () => {
                          setQuery(item.query)
                          run(item.query)
                        },
                      },
                      (item.source === 'agent' ? '🤖 ' : '') + item.query,
                      el('small', null, String(item.hits)),
                    ),
                  ),
                ),
              )
            : null,

          result !== null && sessions.length === 0 && result.ok === true
            ? el('div', { className: 'sf-empty' }, '没有命中。换更短的关键词试试——中文单字也能搜。')
            : null,

          ...sessions.map((session) =>
            el(
              'div',
              { className: 'sf-raise sf-card', key: session.id },
              el(
                'div',
                { className: 'sf-card-head' },
                el('span', { className: 'sf-name', onClick: () => open(session.id), title: session.id }, session.title || '（未命名会话）'),
                el('span', { className: 'sf-meta' }, (session.workspace || '-') + ' · ' + session.score),
                el('div', { className: 'sf-spacer' }),
                el('button', { className: 'sf-open', onClick: () => open(session.id) }, '打开'),
              ),
              el(
                'div',
                { className: 'sf-hits' },
                ...(session.hits ?? []).map((hit, index) =>
                  el(
                    'div',
                    { className: 'sf-hit', key: String(hit.seq) + index },
                    el('b', null, hit.role === 'user' ? '你' : hit.role === 'assistant' ? '助手' : '工具'),
                    el('span', { className: 'sf-meta' }, ' ' + String(hit.time || '').slice(5, 16).replace('T', ' ') + '　'),
                    renderSnippet(hit.snippet),
                  ),
                ),
              ),
            ),
          ),
        ),
      )
    }

    function apply(ctx) {
      try {
        const off = JSON.parse(window.localStorage.getItem('dsh-workbench-off') || '{}')
        if (off['session-finder'] === true) return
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
        if (workspace === undefined || typeof workspace.openSession !== 'function') {
          throw new Error('当前版本没有 uiWorkspace.openSession')
        }
        try {
          workspace.openSession(sessionId)
        } catch {
          workspace.openSession({ sessionId })
        }
      }

      try {
        ctx.slots.inject('conversation.view', function () {
          return ctx.slots.register(
            { name: 'conversation.view', id: TAB_ID, order: 27, label: function () { return TAB_LABEL } },
            function (props) {
              return el(Panel, Object.assign({}, props, { openSession }))
            },
          )
        })
      } catch {
        /* 标签注册失败不影响侧栏入口 */
      }

      try {
        ctx.slots.inject('sidebar.panellist', function () {
          return ctx.slots.register(
            { name: 'sidebar.panellist', id: PANEL_ID, order: 56, label: function () { return TAB_LABEL } },
            function () {
              return el(
                'svg',
                { width: 16, height: 16, viewBox: '0 0 16 16', fill: 'currentColor' },
                el('circle', { cx: 7, cy: 7, r: 4.6, fill: 'none', stroke: 'currentColor', 'stroke-width': 1.8 }),
                el('path', { d: 'M10.4 10.4l3.4 3.4', stroke: 'currentColor', 'stroke-width': 1.8, 'stroke-linecap': 'round', fill: 'none' }),
              )
            },
          )
        })
      } catch {
        /* 同上 */
      }

      try {
        ctx.slots.inject('main', function () {
          return ctx.slots.register({ name: 'main', key: PANEL_ID }, function (props) {
            return el(Panel, Object.assign({}, props, { openSession }))
          })
        })
      } catch {
        /* 同上 */
      }
    }

    exports.name = '@zhuobichen/dsh-session-finder'
    exports.inject = ['slots']
    exports.apply = apply
    return module.exports
  },
})
