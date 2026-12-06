/**
 * dsh-session-finder · 浏览器半边（终端风）
 *
 * 设计参考：设计工作台 fe-ph-terminal（terminal-portfolio，satnaing 那套）——
 * 整页就是一个终端窗口：提示符 `you@dsh:~$`、等宽字体 14px/1.6、深色底，
 * 用户敲命令、结果当命令行输出打印下来。
 *
 * 对齐规范的三条硬要求：
 *   1. **保留常见命令**（help / about / history / clear / open），别自造语法；
 *   2. **必须有 Tab 补全与 ↑ 历史**，否则键盘用户立刻出戏；
 *   3. 字号 14–15px 等宽、行高 1.6，深色底对比足够。
 *
 * 配色直接取自样张（不新造颜色）：
 *   底 #1e2127 · 正文 #dcdfe4 · 提示符绿 #b5bd68 · 路径蓝 #81a2be
 *   链接/高亮琥珀 #e8bf6a · 次要灰 #a6adb8 · 错误 #d16d6d
 *   （次要灰已从样张的 #7f8692 提亮到 #a6adb8：4.4:1 不满足规范要求的 ≥7:1，现 7.1:1）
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
    const PROMPT_USER = 'you@dsh'
    const PROMPT_PATH = '~'
    const MAX_LINES = 400

    const COMMANDS = ['help', 'about', 'history', 'clear', 'open']

    const CSS = `
.sf-term{display:flex;flex-direction:column;height:100%;background:#1e2127;color:#dcdfe4;
  font-family:"Cascadia Code","JetBrains Mono",Consolas,"Courier New",monospace;
  font-size:14px;line-height:1.6;letter-spacing:0}
.sf-bar{display:flex;align-items:center;gap:8px;padding:7px 12px;background:#22262e;
  border-bottom:1px solid #2c313a;flex:0 0 auto}
.sf-dot{width:10px;height:10px;border-radius:50%}
.sf-bar-title{flex:1;text-align:center;color:#a6adb8;font-size:12px}
.sf-scroll{flex:1;min-height:0;overflow:auto;padding:14px 16px 18px}
.sf-line{white-space:pre-wrap;word-break:break-word}
.sf-prompt{color:#b5bd68}
.sf-path{color:#81a2be}
.sf-cmd{color:#dcdfe4}
.sf-dim{color:#a6adb8}
.sf-amber{color:#e8bf6a}
.sf-err{color:#d16d6d}
.sf-hit{color:#c9cdd4}
.sf-mark{background:#e8bf6a22;color:#e8bf6a;border-radius:2px;padding:0 1px}
.sf-title{color:#dcdfe4;cursor:pointer;text-decoration:none}
.sf-title:hover{color:#e8bf6a;text-decoration:underline}
.sf-row{display:flex;align-items:center;gap:8px;padding:12px 16px;background:#1e2127;
  border-top:1px solid #2c313a;flex:0 0 auto}
.sf-input{flex:1;min-width:0;background:transparent;border:none;outline:none;color:#dcdfe4;
  font:inherit;caret-color:#b5bd68}
.sf-input::placeholder{color:#8b929e}
.sf-caret{display:inline-block;width:8px;height:15px;background:#b5bd68;vertical-align:-2px;
  animation:sf-blink 1.1s steps(1) infinite}
@keyframes sf-blink{0%,49%{opacity:1}50%,100%{opacity:0}}
`

    const cssId = 'dsh-session-finder/style'
    if (typeof document !== 'undefined' && document.querySelector('style[data-plugin-css=' + JSON.stringify(cssId) + ']') === null) {
      const tag = document.createElement('style')
      tag.dataset.plugin = 'dsh-session-finder'
      tag.dataset.pluginCss = cssId
      tag.textContent = CSS
      document.head.appendChild(tag)
    }

    const HELP = [
      ['<任意词>', '检索会话（后端 session_find）'],
      ['open <n>', '打开第 n 条结果的会话'],
      ['history', '最近的检索记录（UI 与 AI 共用）'],
      ['clear', '清屏'],
      ['about', '这个面板在做什么'],
      ['help', '这段说明'],
    ]

    function Panel(props) {
      const openSession = props && typeof props.openSession === 'function' ? props.openSession : null
      const [lines, setLines] = useState([])
      const [input, setInput] = useState('')
      const [busy, setBusy] = useState(false)
      const [results, setResults] = useState([])
      const [cmdHistory, setCmdHistory] = useState([])
      const [histIndex, setHistIndex] = useState(-1)
      const scrollRef = useRef(null)
      const inputRef = useRef(null)

      const push = useCallback((next) => {
        setLines((prev) => {
          const merged = prev.concat(next)
          return merged.length > MAX_LINES ? merged.slice(merged.length - MAX_LINES) : merged
        })
      }, [])

      const text = (value, cls) => ({ kind: 'text', value: String(value ?? ''), cls })

      // 开场
      useEffect(() => {
        let alive = true
        const boot = async () => {
          const out = [
            text('session finder · 终端模式', 'sf-dim'),
            text('输入一句话检索会话；`help` 看命令。', 'sf-dim'),
            text(''),
          ]
          try {
            const res = await fetch(BASE + '/status', { cache: 'no-store' })
            const s = await res.json()
            if (alive && s.ok === true) {
              out.push(text('index: ' + s.sessions + ' sessions / ' + s.docs + ' turns / ' + (s.bytes / 1048576).toFixed(1) + 'MB', 'sf-dim'))
              out.push(text(''))
            }
          } catch {
            /* 状态读不到不影响用 */
          }
          if (alive) push(out)
        }
        boot()
        return () => {
          alive = false
        }
      }, [push])

      // 新内容滚到底
      useEffect(() => {
        const node = scrollRef.current
        if (node !== null) node.scrollTop = node.scrollHeight
      }, [lines])

      const showResults = (query, body) => {
        const sessions = body.sessions ?? []
        const out = []
        const intent = body.intent ?? {}
        out.push(
          text(
            '  ' + sessions.length + ' 会话 · ' + (body.totalHits ?? 0) + ' 轮命中 · intent ' + (intent.source || '?') + '/' + (intent.intent || '?') +
              (typeof intent.confidence === 'number' ? ' (' + intent.confidence.toFixed(2) + ')' : '') +
              (body.plan?.relaxed ? ' · relaxed ' + body.plan.relaxed : ''),
            'sf-dim',
          ),
        )
        if (sessions.length === 0) out.push(text('  没有命中。换更短的词试试——中文单字也能搜。', 'sf-err'))

        sessions.forEach((session, index) => {
          out.push({
            kind: 'session',
            index: index + 1,
            id: session.id,
            title: session.title || '(未命名会话)',
            meta: '  ' + (session.workspace || '-') + ' · ' + session.score,
          })
          for (const hit of session.hits ?? []) {
            out.push({ kind: 'hit', role: hit.role, time: String(hit.time || '').slice(5, 16).replace('T', ' '), snippet: hit.snippet })
          }
        })
        setResults(sessions)
        push(out)
      }

      const runQuery = async (query) => {
        setBusy(true)
        push([text('')])
        try {
          const res = await fetch(BASE + '/search?limit=8&q=' + encodeURIComponent(query), { cache: 'no-store' })
          const body = await res.json()
          if (body.ok !== true) {
            push([text('  ' + (body.error || body.code || '检索失败'), 'sf-err')])
          } else {
            showResults(query, body)
          }
        } catch (failure) {
          push([text('  ' + String(failure?.message ?? failure), 'sf-err')])
        } finally {
          setBusy(false)
        }
      }

      const showHistory = async () => {
        try {
          const res = await fetch(BASE + '/history?limit=10', { cache: 'no-store' })
          const body = await res.json()
          if (body.ok !== true) {
            push([text('  历史读取失败', 'sf-err')])
            return
          }
          if ((body.items ?? []).length === 0) {
            push([text('  还没有检索记录。', 'sf-dim')])
            return
          }
          push(
            (body.items ?? []).map((item) =>
              text(
                '  ' + String(item.at).slice(5, 16).replace('T', ' ') + '  [' + (item.source === 'agent' ? 'ai' : 'me') + ']  ' + item.query + '  (' + item.hits + ')',
                'sf-dim',
              ),
            ),
          )
        } catch (failure) {
          push([text('  ' + String(failure?.message ?? failure), 'sf-err')])
        }
      }

      const showAbout = () => {
        push([
          text(''),
          text('  跨会话检索：把每条会话的对话建成一个本地索引（汉字二元组 + 首字），'),
          text('  用一句人话定位「哪条会话、第几轮、什么片段」。'),
          text(''),
          text('  意图由 JEV 判定（话题 / 原句 / 工具 / 时间窗口），检索词由它筛过；'),
          text('  结果只来自你自己的会话日志，索引是派生物，删掉可重建。'),
          text('  点结果标题或用 `open <n>` 打开那条会话。', 'sf-dim'),
          text(''),
        ])
      }

      const submit = () => {
        const raw = input.trim()
        if (raw === '' || busy) return
        setCmdHistory((prev) => prev.concat(raw).slice(-50))
        setHistIndex(-1)
        setInput('')

        const lower = raw.toLowerCase()
        push([{ kind: 'echo', value: raw }])

        if (lower === 'help' || lower === '?') {
          push([text(''), ...HELP.map(([cmd, desc]) => ({ kind: 'help', cmd, desc })), text('')])
          return
        }
        if (lower === 'clear') {
          setLines([])
          setResults([])
          return
        }
        if (lower === 'about') {
          showAbout()
          return
        }
        if (lower === 'history' || lower === 'h') {
          showHistory()
          return
        }
        const openMatch = /^open\s+(\d+)$/i.exec(raw)
        if (openMatch !== null) {
          const index = Number(openMatch[1]) - 1
          const target = results[index]
          if (target === undefined) {
            push([text('  没有第 ' + (index + 1) + ' 条结果。先检索一次。', 'sf-err')])
            return
          }
          open(target.id)
          push([text('  打开：' + (target.title || target.id), 'sf-dim')])
          return
        }
        // 其余一律当查询
        runQuery(raw)
      }

      const open = (id) => {
        if (openSession === null) {
          push([text('  这个入口拿不到 uiWorkspace，打不开会话。', 'sf-err')])
          return
        }
        try {
          openSession(id)
        } catch (failure) {
          push([text('  打不开会话：' + String(failure?.message ?? failure), 'sf-err')])
        }
      }

      const onKeyDown = (event) => {
        if (event.key === 'Enter') {
          event.preventDefault()
          submit()
          return
        }
        if (event.key === 'ArrowUp') {
          event.preventDefault()
          if (cmdHistory.length === 0) return
          const next = histIndex < 0 ? cmdHistory.length - 1 : Math.max(0, histIndex - 1)
          setHistIndex(next)
          setInput(cmdHistory[next] ?? '')
          return
        }
        if (event.key === 'ArrowDown') {
          event.preventDefault()
          if (histIndex < 0) return
          const next = histIndex + 1
          if (next >= cmdHistory.length) {
            setHistIndex(-1)
            setInput('')
            return
          }
          setHistIndex(next)
          setInput(cmdHistory[next] ?? '')
          return
        }
        if (event.key === 'Tab') {
          event.preventDefault()
          const value = input.trim()
          if (value === '') return
          const hit = COMMANDS.find((cmd) => cmd.startsWith(value.toLowerCase()))
          if (hit !== undefined) setInput(hit + ' ')
          return
        }
        if (event.key === 'Escape') {
          setInput('')
        }
      }

      const renderLine = (line, index) => {
        const key = 'l' + index
        if (line.kind === 'echo') {
          return el(
            'div',
            { className: 'sf-line', key },
            el('span', { className: 'sf-prompt' }, PROMPT_USER),
            el('span', { className: 'sf-dim' }, ':'),
            el('span', { className: 'sf-path' }, PROMPT_PATH),
            el('span', { className: 'sf-dim' }, '$ '),
            el('span', { className: 'sf-cmd' }, line.value),
          )
        }
        if (line.kind === 'session') {
          return el(
            'div',
            { className: 'sf-line', key },
            el('span', { className: 'sf-dim' }, '  ' + line.index + '. '),
            el('span', { className: 'sf-title', onClick: () => open(line.id), title: line.id }, line.title),
            el('span', { className: 'sf-dim' }, line.meta),
          )
        }
        if (line.kind === 'hit') {
          return el(
            'div',
            { className: 'sf-line', key },
            el('span', { className: 'sf-dim' }, '     ' + line.role.padEnd(9) + line.time + '  '),
            el('span', { className: 'sf-hit' }, renderSnippet(line.snippet)),
          )
        }
        if (line.kind === 'help') {
          return el(
            'div',
            { className: 'sf-line', key },
            el('span', { className: 'sf-amber' }, '  ' + line.cmd.padEnd(12)),
            el('span', { className: 'sf-dim' }, line.desc),
          )
        }
        return el('div', { className: 'sf-line ' + (line.cls || ''), key }, line.value)
      }

      return el(
        'div',
        { className: 'sf-term' },
        el(
          'div',
          { className: 'sf-bar' },
          el('span', { className: 'sf-dot', style: { background: '#ff5f57' } }),
          el('span', { className: 'sf-dot', style: { background: '#febc2e' } }),
          el('span', { className: 'sf-dot', style: { background: '#28c840' } }),
          el('span', { className: 'sf-bar-title' }, PROMPT_USER + ':' + PROMPT_PATH + ' — session finder'),
        ),
        el('div', { className: 'sf-scroll', ref: scrollRef, onClick: () => inputRef.current && inputRef.current.focus() }, lines.map(renderLine)),
        el(
          'div',
          { className: 'sf-row' },
          el('span', { className: 'sf-prompt' }, PROMPT_USER),
          el('span', { className: 'sf-dim' }, ':'),
          el('span', { className: 'sf-path' }, PROMPT_PATH),
          el('span', { className: 'sf-dim' }, '$ '),
          el('input', {
            className: 'sf-input',
            ref: inputRef,
            value: input,
            placeholder: busy ? '检索中…' : '敲一句话，或 help 看命令',
            onChange: (event) => setInput(event.target.value),
            onKeyDown,
            spellCheck: false,
            autoComplete: 'off',
          }),
          el('span', { className: 'sf-caret' }),
        ),
      )
    }

    /** 片段里的 «命中» → 琥珀高亮 */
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
                el('circle', { cx: 6.8, cy: 6.8, r: 4.4, fill: 'none', stroke: 'currentColor', 'stroke-width': 1.6 }),
                el('path', { d: 'M10.2 10.2l3.6 3.6', stroke: 'currentColor', 'stroke-width': 1.6, 'stroke-linecap': 'round', fill: 'none' }),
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
