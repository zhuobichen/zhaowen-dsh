/**
 * dsh-session-finder · 浏览器半边
 *
 * 「对话 / 轨迹」那一行加「检索」标签：输入一句人话，背后主机侧用 JEV 判意图 +
 * 自建 FTS 索引检索，这里只负责把结果画成「会话 → 命中轮次」两层，点一下打开会话。
 *
 * 设计上的两个克制：
 *   1. 不在客户端做检索——所有打分、分词、意图都在主机侧（一份实现，工具和 UI 共用）。
 *   2. 不假装能高亮到具体消息：DSH 没给"跳转到第 N 轮"的客户端接口，所以
 *      "打开"只到会话级别；片段高亮留在列表里，避免跳过去却高亮错位置。
 *
 * ⚠ 信封 id 必须等于包名（check-plugins.mjs 会校验，写错浏览器静默丢弃）。
 */
window.__ModuleLoader__.load({
  id: '@zhuobichen/dsh-session-finder',
  factory(require) {
    var module = { exports: {} }
    var exports = module.exports

    const react = require('react')
    const el = react.createElement
    const { useState, useEffect, useCallback } = react

    const BASE = '/dsh-session-finder'
    const TAB_ID = 'session-finder-main'
    // 侧栏面板与主面板共用这个 key（和 IG5 / 自动化任务同一套注册方式）
    const PANEL_ID = 'session-finder-view'
    const TAB_LABEL = '检索'

    const CSS = [
      '.sf-wrap{display:flex;flex-direction:column;gap:12px;padding:16px 18px 40px;height:100%;overflow:auto;font-size:13px;color:var(--dsw-alias-fg-1)}',
      '.sf-head{display:flex;align-items:center;gap:10px;flex-wrap:wrap}',
      '.sf-title{font-size:15px;font-weight:600}',
      '.sf-pill{display:inline-flex;align-items:center;gap:5px;padding:2px 9px;border-radius:999px;font-size:11px;border:1px solid var(--dsw-alias-border-l2);color:var(--dsw-alias-fg-2)}',
      '.sf-box{display:flex;gap:8px}',
      '.sf-input{flex:1;min-width:0;background:var(--dsw-alias-bg-1);color:var(--dsw-alias-fg-1);border:1px solid var(--dsw-alias-border-l2);border-radius:8px;padding:8px 12px;font-size:13px}',
      '.sf-btn{border:1px solid var(--dsw-alias-accent,#2f54c9);color:var(--dsw-alias-accent,#2f54c9);background:transparent;border-radius:8px;padding:0 14px;font-size:12px;cursor:pointer}',
      '.sf-btn:hover{background:var(--dsw-alias-bg-3)}',
      '.sf-card{border:1px solid var(--dsw-alias-border-l2);border-radius:10px;padding:10px 12px;background:var(--dsw-alias-bg-2)}',
      '.sf-row{display:flex;align-items:baseline;gap:8px;padding:6px 4px;border-radius:8px}',
      '.sf-row:hover{background:var(--dsw-alias-bg-1)}',
      '.sf-name{font-weight:600;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;max-width:52%}',
      '.sf-meta{font-size:11px;color:var(--dsw-alias-fg-3)}',
      '.sf-hit{margin:4px 0 0 12px;font-size:12px;line-height:1.65;color:var(--dsw-alias-fg-2)}',
      '.sf-hit mark{background:color-mix(in srgb, var(--dsw-alias-accent,#2f54c9) 22%, transparent);color:inherit;padding:0 1px;border-radius:3px}',
      '.sf-role{display:inline-block;font-size:10px;padding:0 5px;border-radius:4px;background:var(--dsw-alias-bg-3);color:var(--dsw-alias-fg-3);margin-right:6px}',
      '.sf-empty{font-size:12px;color:var(--dsw-alias-fg-3);padding:6px 2px}',
      '.sf-err{font-size:12px;color:#c0504d}',
    ].join('')

    const cssId = 'dsh-session-finder/style'
    if (typeof document !== 'undefined' && document.querySelector('style[data-plugin-css=' + JSON.stringify(cssId) + ']') === null) {
      const tag = document.createElement('style')
      tag.dataset.plugin = 'dsh-session-finder'
      tag.dataset.pluginCss = cssId
      tag.textContent = CSS
      document.head.appendChild(tag)
    }

    /** 片段里的「命中」标记（主机侧用 « » 包）→ <mark> */
    const renderSnippet = (text) => {
      const value = String(text ?? '')
      const parts = []
      let rest = value
      let guard = 0
      while (guard < 20) {
        guard += 1
        const start = rest.indexOf('«')
        if (start < 0) break
        const end = rest.indexOf('»', start + 1)
        if (end < 0) break
        if (start > 0) parts.push(rest.slice(0, start))
        parts.push(el('mark', { key: 'm' + guard }, rest.slice(start + 1, end)))
        rest = rest.slice(end + 1)
      }
      if (rest !== '') parts.push(rest)
      return parts.length === 0 ? value : parts
    }

    function Panel(props) {
      const openSession = props && typeof props.openSession === 'function' ? props.openSession : null
      const [query, setQuery] = useState('')
      const [busy, setBusy] = useState(false)
      const [result, setResult] = useState(null)
      const [error, setError] = useState('')
      const [status, setStatus] = useState(null)
      const [history, setHistory] = useState([])

      const loadStatus = useCallback(async () => {
        try {
          const res = await fetch(BASE + '/status', { cache: 'no-store' })
          setStatus(await res.json())
        } catch {
          /* 主机没起来：保持上一次状态 */
        }
      }, [])

      const loadHistory = useCallback(async () => {
        try {
          const res = await fetch(BASE + '/history?limit=12', { cache: 'no-store' })
          const body = await res.json()
          if (body.ok === true) setHistory(body.items ?? [])
        } catch {
          /* 历史读不到不影响检索 */
        }
      }, [])

      useEffect(() => {
        loadStatus()
        loadHistory()
        const timer = setInterval(loadStatus, 8000)
        return () => clearInterval(timer)
      }, [loadStatus, loadHistory])

      const runSearch = async () => {
        const text = query.trim()
        if (text === '' || busy) return
        setBusy(true)
        setError('')
        try {
          const res = await fetch(BASE + '/search?q=' + encodeURIComponent(text) + '&limit=12', { cache: 'no-store' })
          const body = await res.json()
          if (body.ok !== true) setError(body.error || body.code || '检索失败')
          setResult(body)
        } catch (failure) {
          setError(String(failure?.message ?? failure))
        } finally {
          setBusy(false)
          loadHistory()
        }
      }

      const rerun = (text) => {
        setQuery(text)
        setBusy(true)
        setError('')
        fetch(BASE + '/search?q=' + encodeURIComponent(text) + '&limit=12', { cache: 'no-store' })
          .then((res) => res.json())
          .then((body) => {
            if (body.ok !== true) setError(body.error || body.code || '检索失败')
            setResult(body)
          })
          .catch((failure) => setError(String(failure?.message ?? failure)))
          .finally(() => {
            setBusy(false)
            loadHistory()
          })
      }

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
          setError('这个入口拿不到 uiWorkspace，打不开会话（可在侧栏手动点）。')
          return
        }
        try {
          openSession(id)
        } catch (failure) {
          setError('打不开会话：' + String(failure?.message ?? failure))
        }
      }

      const intent = result?.ok === true ? result.intent : null
      const sessions = result?.ok === true ? result.sessions ?? [] : []

      return el(
        'div',
        { className: 'sf-wrap' },
        el(
          'div',
          { className: 'sf-head' },
          el('span', { className: 'sf-title' }, '会话检索'),
          status?.ok === true
            ? el('span', { className: 'sf-pill' }, '已索引 ' + status.sessions + ' 条会话 / ' + status.docs + ' 轮')
            : el('span', { className: 'sf-pill' }, status === null ? '索引状态未知' : '索引未就绪'),
          status?.indexing === true ? el('span', { className: 'sf-pill' }, '正在建索引…') : null,
        ),

        el(
          'div',
          { className: 'sf-box' },
          el('input', {
            className: 'sf-input',
            placeholder: '用一句人话找：比如「会话检索插件是哪次做的」「改过 session-finder 的会话」',
            value: query,
            onChange: (event) => setQuery(event.target.value),
            onKeyDown: (event) => {
              if (event.key === 'Enter') runSearch()
            },
          }),
          el('button', { className: 'sf-btn', onClick: runSearch, disabled: busy }, busy ? '检索中…' : '检索'),
        ),

        error !== '' ? el('div', { className: 'sf-err' }, error) : null,

        intent !== null
          ? el(
              'div',
              { className: 'sf-meta' },
              '意图：' +
                intent.source +
                '/' +
                intent.intent +
                '（范围 ' +
                intent.scope +
                '，窗口 ' +
                intent.window +
                (typeof intent.confidence === 'number' ? '，置信 ' + intent.confidence.toFixed(2) : '') +
                '）' +
                (intent.error ? ' · JEV 降级：' + intent.error : ''),
            )
          : null,

        result !== null && sessions.length === 0 && result.ok === true
          ? el('div', { className: 'sf-empty' }, '没有命中。换更短的关键词试试——中文单字也能搜。')
          : null,

        history.length > 0
          ? el(
              'div',
              { className: 'sf-card' },
              el(
                'div',
                { className: 'sf-row', style: { paddingBottom: 2 } },
                el('span', { className: 'sf-meta', style: { fontWeight: 600, color: 'var(--dsw-alias-fg-2)' } }, '最近检索'),
                el('span', { style: { flex: 1 } }),
                el('button', { className: 'sf-btn', onClick: clearHistory, title: '清空历史' }, '清空'),
              ),
              ...history.map((item, index) =>
                el(
                  'div',
                  { className: 'sf-row', key: String(item.at) + index },
                  el('span', { className: 'sf-role' }, item.source === 'agent' ? 'AI' : '我'),
                  el('span', { className: 'sf-meta', style: { minWidth: 78 } }, String(item.at || '').slice(5, 16).replace('T', ' ')),
                  el(
                    'button',
                    {
                      className: 'sf-btn',
                      style: { border: 'none', padding: '0 4px', textAlign: 'left', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', maxWidth: 360 },
                      title: item.query,
                      onClick: () => rerun(item.query),
                    },
                    item.query,
                  ),
                  el('span', { className: 'sf-meta' }, '命中 ' + item.hits + (item.top ? ' · ' + String(item.top).slice(0, 18) : '')),
                ),
              ),
            )
          : null,

        ...sessions.map((session) =>
          el(
            'div',
            { className: 'sf-card', key: session.id },
            el(
              'div',
              { className: 'sf-row' },
              el('span', { className: 'sf-name', title: session.title || session.id }, session.title || '（未命名会话）'),
              el('span', { className: 'sf-meta' }, (session.workspace || '-') + ' · 分数 ' + session.score),
              el('span', { style: { flex: 1 } }),
              el('button', { className: 'sf-btn', onClick: () => open(session.id) }, '打开'),
            ),
            ...session.hits.map((hit, index) =>
              el(
                'div',
                { className: 'sf-hit', key: String(hit.seq) + index },
                el('span', { className: 'sf-role' }, hit.role),
                el('span', { className: 'sf-meta' }, (hit.time || '').slice(0, 16) + '  '),
                renderSnippet(hit.snippet),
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

      // 1) 对话里的标签（在会话中随手搜）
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

      // 2) 侧栏面板列表里的入口：跟在「IG5 逆向工作台」后面（IG5 的 order 是 55）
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

      // 3) 对应的全局面板（侧栏点它时渲染到中间）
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
