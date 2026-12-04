/**
 * dsh-one · 浏览器半边
 *
 * 两件事：
 *   1. 在「对话 / 轨迹」那一行加一个「一号」标签 —— 它就是"派发会话的列表"。
 *      会话列表、派发台账、待批审批、监管通知全在这里看。
 *   2. 一号模式开启时，把侧栏里除「一号」以外的会话行藏起来（注入 CSS + 打标记），
 *      让界面只有一个入口。关掉模式立刻恢复。
 *
 * 为什么用 CSS 藏而不是改宿主源码：DSH 的侧栏会话行是宿主渲染的，插件唯一
 * 拿得到的钩子是 slot（`sidebar.session.row.leading` 之类）和 DOM 属性
 * `data-row-key="session:<id>"`。dsh-favorite-sessions 已经验证过这条路可行，
 * 这里沿用同一套做法，只是判据从"常用"换成"是不是一号"。
 *
 * ⚠ 客户端模块 ABI 是 `window.__ModuleLoader__.load({id, factory})` 信封。
 *   少这层会「加载了但没注册」；factory 里的 require 只认静态表（react 等）。
 */
window.__ModuleLoader__.load({
  id: '@zhuobichen/dsh-one',
  // ⚠ 信封 id 必须等于**包名**（带 scope），不是 patch 行 id、也不是自起短名。
  // 写错时加载器会「loaded without registering ... via __ModuleLoader__.load」直接丢弃，
  // 页面静默无徽章/无标签——踩过一次。
  factory(require) {
    var module = { exports: {} }
    var exports = module.exports

    const react = require('react')

    const PLUGIN_ID = 'dsh-one'
    const TAB_LABEL = '一号'
    const PANEL_ID = 'one-main'
    const BASE = '/dsh-one'
    const POLL_MS = 5000

    const el = react.createElement
    const { useState, useEffect, useCallback, useMemo, useRef } = react

    //#region 数据
    async function getJson(path) {
      const res = await fetch(BASE + path, { cache: 'no-store' })
      const body = await res.json().catch(() => ({}))
      if (!res.ok) throw new Error(body?.error || body?.code || 'HTTP ' + res.status)
      return body
    }

    async function postJson(path, payload) {
      const res = await fetch(BASE + path, {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify(payload ?? {}),
      })
      const body = await res.json().catch(() => ({}))
      if (!res.ok) throw new Error(body?.error || body?.code || 'HTTP ' + res.status)
      return body
    }
    //#endregion

    //#region 样式（只注入一次）
    const CSS = [
      '.one-wrap{display:flex;flex-direction:column;gap:12px;padding:16px 18px 40px;height:100%;overflow:auto;font-size:13px;color:var(--dsw-alias-fg-1)}',
      '.one-head{display:flex;align-items:center;gap:10px;flex-wrap:wrap}',
      '.one-title{font-size:15px;font-weight:600}',
      '.one-pill{display:inline-flex;align-items:center;gap:5px;padding:2px 9px;border-radius:999px;font-size:11px;border:1px solid var(--dsw-alias-border-l2);color:var(--dsw-alias-fg-2)}',
      '.one-dot{width:7px;height:7px;border-radius:50%;display:inline-block}',
      '.one-card{border:1px solid var(--dsw-alias-border-l2);border-radius:10px;padding:10px 12px;background:var(--dsw-alias-bg-2)}',
      '.one-card h4{margin:0 0 6px;font-size:12px;font-weight:600;color:var(--dsw-alias-fg-2);display:flex;justify-content:space-between;align-items:center;gap:8px}',
      '.one-row{display:flex;align-items:center;gap:8px;padding:6px 8px;border-radius:8px;border:1px solid transparent}',
      '.one-row:hover{border-color:var(--dsw-alias-border-l2);background:var(--dsw-alias-bg-1)}',
      '.one-row .one-grow{flex:1;min-width:0}',
      '.one-name{font-weight:500;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}',
      '.one-meta{font-size:11px;color:var(--dsw-alias-fg-3);overflow:hidden;text-overflow:ellipsis;white-space:nowrap}',
      '.one-btn{border:1px solid var(--dsw-alias-border-l2);background:transparent;color:var(--dsw-alias-fg-1);border-radius:7px;padding:3px 9px;font-size:11px;cursor:pointer}',
      '.one-btn:hover{background:var(--dsw-alias-bg-3)}',
      '.one-btn.primary{border-color:var(--dsw-alias-accent,#4d6bfe);color:var(--dsw-alias-accent,#4d6bfe)}',
      '.one-btn.danger{border-color:#c0504d;color:#c0504d}',
      '.one-input{flex:1;min-width:0;background:var(--dsw-alias-bg-1);color:var(--dsw-alias-fg-1);border:1px solid var(--dsw-alias-border-l2);border-radius:7px;padding:4px 8px;font-size:12px}',
      '.one-tag{display:inline-block;font-size:10px;padding:0 6px;border-radius:999px;background:var(--dsw-alias-bg-3);color:var(--dsw-alias-fg-3);margin-right:4px}',
      '.one-empty{font-size:12px;color:var(--dsw-alias-fg-3);padding:4px 2px}',
      '.one-err{font-size:12px;color:#c0504d}',
      '.one-split{height:1px;background:var(--dsw-alias-border-l2);margin:2px 0}',
      // ── 一号模式：整条左栏（新会话 / 插件入口 / 工作区 / 会话行）与右栏一起收起 ──
      // 布局层把网格列写成行内 style，只有 !important 的样式表规则能压过去。
      'html[data-one-mode="1"] [data-one-frame]{grid-template-columns:0px minmax(0px,1fr) 0px!important}',
      'html[data-one-mode="1"] [data-one-sidebar]{display:none!important}',
      'html[data-one-mode="1"] [data-one-handle]{display:none!important}',
    ].join('\n')

    const cssId = 'dsh-one/style'
    if (typeof document !== 'undefined' && document.querySelector('style[data-plugin-css=' + JSON.stringify(cssId) + ']') === null) {
      const tag = document.createElement('style')
      tag.dataset.plugin = 'dsh-one'
      tag.dataset.pluginCss = cssId
      tag.textContent = CSS
      document.head.appendChild(tag)
    }
    //#endregion

    //#region 侧栏：一号模式下整条左栏收起，页面只剩对话
    //
    // 为什么不是「只藏会话行」：左侧栏里除了会话，还有新会话按钮、插件/自动化任务入口、
    // 工作区分组——只要它们在，一号模式就还是"一个能开新东西的界面"。用户要的是
    // **只有一个入口**：中间是「一号」的对话，别的一律进面板列表看。
    //
    // 怎么做到不改宿主源码：
    //   · 布局层（dsh-client-ui-layout）把整个 AppFrame 画成 CSS Grid，
    //     `grid-template-columns: <侧栏>px minmax(...) <右栏>px` 是**行内样式**。
    //     行内样式只能被带 !important 的样式表规则压过去 —— 所以用 !important。
    //   · 侧栏列本身没有稳定的 data 属性（class 名是构建期哈希），所以从
    //     `[data-sidebar-scrollport]` / `[data-sidebar-toggle]` 这类稳定锚点
    //     往上找到 frame 的直接子节点，给它打个自己的标记。
    //   · 标记只做一次（幂等）；真正的显隐由 html[data-one-mode] 控，所以标记残留
    //     在普通模式下没有任何副作用。
    function findFrame() {
      if (typeof document === 'undefined') return null
      const overlay = document.querySelector('[data-shell-overlay]')
      return overlay !== null && overlay.parentElement !== null ? overlay.parentElement : null
    }

    function markSidebar(frame) {
      if (frame === null) return
      if (frame.getAttribute('data-one-frame') !== '1') frame.setAttribute('data-one-frame', '1')

      if (frame.querySelector('[data-one-sidebar]') === null) {
        // 锚点：展开时是滚动区，收起时是展开按钮，抽屉模式是 dialog
        const anchor = frame.querySelector(
          '[data-sidebar-scrollport],[data-sidebar-toggle],[data-shortcut-modal="sidebar"]',
        )
        if (anchor !== null) {
          let node = anchor
          while (node !== null && node.parentElement !== frame) node = node.parentElement
          if (node !== null && node.parentElement === frame) node.setAttribute('data-one-sidebar', '1')
        }
      }

      // 侧栏与右栏之间的拖拽把手也要藏，否则屏幕上留一条 col-resize 热区
      for (const handle of frame.querySelectorAll('[data-side]')) {
        if (handle.getAttribute('data-one-handle') !== '1') handle.setAttribute('data-one-handle', '1')
      }
    }

    /** 把当前模式落实到 DOM。幂等：重复调用只补标记。 */
    function applyShellMode(mode) {
      if (typeof document === 'undefined') return
      const one = mode === 'one'
      document.documentElement.setAttribute('data-one-mode', one ? '1' : '0')
      if (one) markSidebar(findFrame())
    }

    /**
     * React 重渲染会重建节点/重写行内 style，所以标记与模式要持续补。
     * 观察器里只做属性比较后再写，避免自己把自己再触发一遍（mutual recursion）。
     */
    function useShellMode(mode) {
      useEffect(() => {
        applyShellMode(mode)
        if (typeof MutationObserver === 'undefined') return undefined
        let scheduled = false
        const observer = new MutationObserver(() => {
          if (scheduled) return
          scheduled = true
          // 合并同一帧里的多次 DOM 变更，别每次 childList 都同步扫一遍
          requestAnimationFrame(() => {
            scheduled = false
            applyShellMode(mode)
          })
        })
        observer.observe(document.body, { childList: true, subtree: true, attributes: true, attributeFilter: ['style', 'class'] })
        return () => observer.disconnect()
      }, [mode])
    }
    //#endregion

    //#region 小零件
    const fmtTime = (ms) => {
      if (typeof ms !== 'number' || !ms) return ''
      try {
        const d = new Date(ms)
        const pad = (n) => String(n).padStart(2, '0')
        return pad(d.getMonth() + 1) + '-' + pad(d.getDate()) + ' ' + pad(d.getHours()) + ':' + pad(d.getMinutes())
      } catch {
        return ''
      }
    }

    const STATUS_COLOR = {
      dispatched: '#8a8a8a',
      queued: '#b08a2e',
      running: '#4d6bfe',
      done: '#2e9e5b',
      stalled: '#c0504d',
      pending: '#b08a2e',
      approved: '#2e9e5b',
      denied: '#8a8a8a',
    }

    const statusChip = (status) =>
      el(
        'span',
        {
          className: 'one-pill',
          style: { color: STATUS_COLOR[status] || 'inherit', borderColor: STATUS_COLOR[status] || undefined },
          title: status,
        },
        status,
      )
    //#endregion

    //#region 面板
    /**
     * `openSession` 由 apply 里包一层传进来（因为 uiWorkspace 是服务，得从 ctx 取，
     * 组件自己拿不到）。拿不到时按钮点了没反应，不会崩。
     */
    function Panel(props) {
      const openSession = props && typeof props.openSession === 'function' ? props.openSession : null
      const [state, setState] = useState(null)
      const [error, setError] = useState('')
      const [filter, setFilter] = useState('')
      const [busy, setBusy] = useState('')
      const [draftFor, setDraftFor] = useState('')
      const [draft, setDraft] = useState('')

      const refresh = useCallback(async () => {
        try {
          const body = await getJson('/state')
          setState(body)
          setError('')
        } catch (failure) {
          setError(String(failure?.message ?? failure))
        }
      }, [])

      useEffect(() => {
        refresh()
        const timer = setInterval(refresh, POLL_MS)
        return () => clearInterval(timer)
      }, [refresh])

      const mode = state?.mode === 'one' ? 'one' : 'normal'
      const oneId = state?.one?.id || ''
      useShellMode(mode)

      const setMode = async (next) => {
        setBusy('mode')
        try {
          await postJson('/mode', { mode: next })
          await refresh()
          // 开一号模式时把页面挪到「一号」本身：左栏马上会被收起，
          // 如果停在别的会话上，用户会看到一条不属于自己的对话而没有退路。
          if (next === 'one' && oneId !== '' && openSession !== null) {
            try {
              openSession(oneId)
            } catch {
              /* 跳转失败不影响模式切换 */
            }
          }
        } catch (failure) {
          setError(String(failure?.message ?? failure))
        } finally {
          setBusy('')
        }
      }

      const settle = async (id, decision) => {
        setBusy(id)
        try {
          await postJson('/approve', { id, decision })
          await refresh()
        } catch (failure) {
          setError(String(failure?.message ?? failure))
        } finally {
          setBusy('')
        }
      }

      const doDispatch = async (sessionId) => {
        if (draft.trim() === '') return
        setBusy(sessionId)
        try {
          await postJson('/dispatch', { sessionId, text: draft })
          setDraft('')
          setDraftFor('')
          await refresh()
        } catch (failure) {
          setError(String(failure?.message ?? failure))
        } finally {
          setBusy('')
        }
      }

      const open = (sessionId) => {
        if (openSession === null) {
          setError('这个入口拿不到 uiWorkspace，打不开会话（可以在侧栏手动点）。')
          return
        }
        try {
          openSession(sessionId)
        } catch (failure) {
          setError('打不开会话：' + String(failure?.message ?? failure))
        }
      }

      const sessions = useMemo(() => {
        const rows = Array.isArray(state?.sessions) ? state.sessions : []
        const q = filter.trim().toLowerCase()
        if (q === '') return rows
        return rows.filter(
          (row) =>
            String(row.title || '').toLowerCase().includes(q) ||
            String(row.id || '').toLowerCase().includes(q) ||
            (row.tags || []).some((tag) => String(tag).toLowerCase().includes(q)) ||
            String(row.topic || '').toLowerCase().includes(q),
        )
      }, [state, filter])

      const activeCount = (state?.dispatches || []).filter((row) =>
        ['dispatched', 'queued', 'running', 'stalled'].includes(row.status),
      ).length

      return el(
        'div',
        { className: 'one-wrap' },
        el(
          'div',
          { className: 'one-head' },
          el('span', { className: 'one-title' }, '一号'),
          el('span', { className: 'one-pill' }, '模式 ' + (mode === 'one' ? '一号（只留入口）' : '普通')),
          state?.stats
            ? el('span', { className: 'one-pill' }, '会话 ' + state.stats.total + ' · 关键词 ' + state.stats.tags)
            : null,
          activeCount > 0 ? el('span', { className: 'one-pill', style: { color: '#4d6bfe' } }, '进行中 ' + activeCount) : null,
          (state?.approvals || []).length > 0
            ? el('span', { className: 'one-pill', style: { color: '#b08a2e' } }, '待批 ' + state.approvals.length)
            : null,
          el('span', { style: { flex: 1 } }),
          el(
            'button',
            {
              className: 'one-btn' + (mode === 'one' ? '' : ' primary'),
              disabled: busy === 'mode',
              onClick: () => setMode(mode === 'one' ? 'normal' : 'one'),
              title: '一号模式：侧栏只留「一号」，其余会话在这个列表里看',
            },
            mode === 'one' ? '关掉一号模式' : '开启一号模式',
          ),
          el('button', { className: 'one-btn', onClick: refresh }, '刷新'),
        ),

        error !== '' ? el('div', { className: 'one-err' }, error) : null,

        mode === 'one'
          ? el(
              'div',
              { className: 'one-meta' },
              '一号模式：左栏（新会话 / 工作区 / 会话行）已收起，页面只留这条对话。要进别的会话点下面列表里的「打开」；想恢复左栏点右上角「关掉一号模式」。',
            )
          : null,

        state === null
          ? el('div', { className: 'one-empty' }, '正在读 /dsh-one/state …')
          : null,

        // 待批审批
        (state?.approvals || []).length > 0
          ? el(
              'div',
              { className: 'one-card' },
              el('h4', null, '等号主批准的新会话'),
              ...state.approvals.map((row) =>
                el(
                  'div',
                  { className: 'one-row', key: row.id },
                  el('span', { className: 'one-pill' }, row.id),
                  el(
                    'div',
                    { className: 'one-grow' },
                    el('div', { className: 'one-name' }, row.title || '（未命名）'),
                    el('div', { className: 'one-meta' }, row.reason || row.task || '没有写理由'),
                  ),
                  el('button', { className: 'one-btn primary', disabled: busy === row.id, onClick: () => settle(row.id, 'allow') }, '批准'),
                  el('button', { className: 'one-btn danger', disabled: busy === row.id, onClick: () => settle(row.id, 'deny') }, '拒绝'),
                ),
              ),
            )
          : null,

        // 派发台账
        el(
          'div',
          { className: 'one-card' },
          el('h4', null, el('span', null, '派发台账'), el('span', { className: 'one-meta' }, '监管 Bot 在盯这些')),
          (state?.dispatches || []).length === 0
            ? el('div', { className: 'one-empty' }, '还没派过活。在一号里说完事，它会派给最像的会话。')
            : null,
          ...(state?.dispatches || []).slice(0, 12).map((row) =>
            el(
              'div',
              { className: 'one-row', key: row.id },
              el('span', { className: 'one-pill' }, row.id),
              statusChip(row.status),
              el(
                'div',
                { className: 'one-grow' },
                el('div', { className: 'one-name' }, row.sessionTitle || String(row.sessionId || '').slice(0, 8)),
                el('div', { className: 'one-meta' }, (row.text || '').slice(0, 90)),
                row.result ? el('div', { className: 'one-meta' }, '结论：' + String(row.result).slice(0, 120)) : null,
              ),
              el('button', { className: 'one-btn', onClick: () => open(row.sessionId) }, '打开'),
            ),
          ),
        ),

        // 监管通知
        (state?.notices || []).length > 0
          ? el(
              'div',
              { className: 'one-card' },
              el(
                'h4',
                null,
                el('span', null, '监管通知'),
                el(
                  'button',
                  {
                    className: 'one-btn',
                    onClick: async () => {
                      try {
                        await postJson('/notices/clear', {})
                        await refresh()
                      } catch (failure) {
                        setError(String(failure?.message ?? failure))
                      }
                    },
                  },
                  '清空',
                ),
              ),
              ...state.notices.slice(0, 6).map((row, index) =>
                el(
                  'div',
                  { className: 'one-row', key: String(row.at) + index },
                  el('div', { className: 'one-grow' },
                    el('div', { className: 'one-meta' }, fmtTime(row.at) + ' · ' + row.kind),
                    el('div', { className: 'one-name', style: { whiteSpace: 'normal', fontWeight: 400 } }, String(row.text || '').slice(0, 200)),
                  ),
                ),
              ),
            )
          : null,

        // 会话列表：一号模式下这就是唯一的"看别的会话"的地方
        el(
          'div',
          { className: 'one-card' },
          el(
            'h4',
            null,
            el('span', null, '会话（' + sessions.length + '）'),
            el('input', {
              className: 'one-input',
              style: { maxWidth: 240 },
              placeholder: '按标题 / 关键词 / id 过滤',
              value: filter,
              onChange: (event) => setFilter(event.target.value),
            }),
          ),
          sessions.length === 0 ? el('div', { className: 'one-empty' }, '没有匹配的会话。') : null,
          ...sessions.slice(0, 120).map((row) =>
            el(
              'div',
              { key: row.id, style: { display: 'flex', flexDirection: 'column' } },
              el(
                'div',
                { className: 'one-row' },
                el('span', {
                  className: 'one-dot',
                  style: { background: row.running ? '#4d6bfe' : row.blank ? '#8a8a8a' : '#2e9e5b' },
                  title: row.running ? '正在跑' : row.blank ? '空会话' : '空闲',
                }),
                el(
                  'div',
                  { className: 'one-grow' },
                  el('div', { className: 'one-name' }, (row.isOne ? '★ ' : '') + (row.title || '（未命名）')),
                  el(
                    'div',
                    { className: 'one-meta' },
                    String(row.id).slice(0, 8) + ' · ' + fmtTime(row.updatedAt) + (row.cwd ? ' · ' + String(row.cwd).split(/[\\/]/).pop() : ''),
                  ),
                  (row.tags || []).length > 0
                    ? el('div', { className: 'one-meta' }, ...(row.tags || []).slice(0, 6).map((tag) => el('span', { className: 'one-tag', key: tag }, tag)))
                    : null,
                ),
                el('button', { className: 'one-btn', onClick: () => open(row.id) }, '打开'),
                el(
                  'button',
                  {
                    className: 'one-btn',
                    onClick: () => {
                      setDraftFor(draftFor === row.id ? '' : row.id)
                      setDraft('')
                    },
                  },
                  draftFor === row.id ? '收起' : '派活',
                ),
              ),
              draftFor === row.id
                ? el(
                    'div',
                    { style: { display: 'flex', gap: 6, padding: '4px 8px 8px' } },
                    el('input', {
                      className: 'one-input',
                      placeholder: '直接派给这条会话（不经一号模型）',
                      value: draft,
                      onChange: (event) => setDraft(event.target.value),
                      onKeyDown: (event) => {
                        if (event.key === 'Enter') doDispatch(row.id)
                      },
                    }),
                    el('button', { className: 'one-btn primary', disabled: busy === row.id, onClick: () => doDispatch(row.id) }, '派出'),
                  )
                : null,
            ),
          ),
        ),

        // 页脚：图谱与审计
        el(
          'div',
          { className: 'one-card' },
          el('h4', null, '图谱 / 审计'),
          el('div', { className: 'one-meta' },
            '图谱：' + (state?.stats ? state.stats.total + ' 条会话 / ' + state.stats.tags + ' 个关键词 / 已补摘要 ' + state.stats.enriched : '—') +
            (state?.stats?.builtAt ? ' · 建图 ' + fmtTime(state.stats.builtAt) : '')),
          el('div', { className: 'one-split' }),
          ...(state?.ledger || []).slice(-8).reverse().map((row, index) =>
            el('div', { className: 'one-meta', key: index }, fmtTime(Date.parse(row.at)) + ' · ' + (row.kind || '?') + (row.id ? ' · ' + row.id : '')),
          ),
        ),
      )
    }
    //#endregion

    function apply(ctx) {
      // 关上某个工作台的隐藏开关（沿用本机其它工作台的约定）
      try {
        const off = JSON.parse(window.localStorage.getItem('dsh-workbench-off') || '{}')
        if (off['one'] === true) return
      } catch {
        /* localStorage 不可用就当全开 */
      }

      /** 打开一条会话：uiWorkspace 是客户端服务，必须从 ctx 取。 */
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
        // 入参形态在版本间有差异：先按 id 传，失败再按对象传
        try {
          workspace.openSession(sessionId)
        } catch {
          workspace.openSession({ sessionId })
        }
      }

      ctx.slots.inject('conversation.view', function () {
        return ctx.slots.register(
          { name: 'conversation.view', id: PANEL_ID, order: 26, label: function () { return TAB_LABEL } },
          function (props) {
            return el(Panel, Object.assign({}, props, { openSession }))
          },
        )
      })
    }

    exports.name = '@zhuobichen/dsh-one'
    exports.inject = ['slots']
    exports.apply = apply

    return module.exports
  },
})
