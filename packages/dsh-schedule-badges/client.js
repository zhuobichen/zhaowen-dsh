/**
 * dsh-schedule-badges · 浏览器半边
 *
 * 问题：DSH 自带的「自动化任务」列表每行只有 标题 / 频率 / 下次时间，
 * 想看这条任务跑在哪个会话、哪个工作区，必须点进去。
 *
 * 做法（纯装饰，不改官方 UI 一行代码）：
 *   1. 从主机侧 `GET /dsh-schedule-badges/map` 拿「标题 → 工作区/会话」映射
 *      （主机侧已经把 sessionId 翻译成会话标题、cwd 翻译成工作区标题）。
 *      **不用客户端 remote**：remote 面在各版本里形状不稳，错了还会静默吞掉。
 *   2. 在列表行里插一枚徽章：`工作区 · 会话`。
 *      行定位靠 CSS module 哈希类名的稳定后缀（`_card` / `_title` / `_metadata`），
 *      并要求有 `[data-global-panel]` 祖先——只作用于「自动化任务」全局面板。
 *   3. 每个阶段往 `POST /dsh-schedule-badges/beacon` 打一条自检：
 *      装饰类插件最怕静默失败，beacon 让"哪一步断了"在服务端可见。
 *   4. MutationObserver + 定时刷新：React 重渲染会重建行，徽章要持续补；
 *      已插过的行用 data-sb 内容哈希，避免重复插或插旧值。
 *
 * ⚠ 客户端模块 ABI：`window.__ModuleLoader__.load({id, factory})` 信封，
 *   少了会「加载了但没注册」。
 */
window.__ModuleLoader__.load({
  id: '@zhuobichen/dsh-schedule-badges',
  // ⚠ 信封 id 必须等于**包名**（带 scope）。写错时加载器直接丢弃本模块，
  // 页面静默无效果（loaded without registering ...）。
  factory(require) {
    var module = { exports: {} }
    var exports = module.exports

    const BASE = '/dsh-schedule-badges'

    const beacon = (tag, extra) => {
      try {
        fetch(BASE + '/beacon', {
          method: 'POST',
          headers: { 'content-type': 'application/json' },
          body: JSON.stringify(Object.assign({ tag, at: Date.now(), ua: navigator.userAgent.slice(0, 80) }, extra || {})),
        }).catch(() => {})
      } catch {
        /* 自检失败不能影响页面 */
      }
    }

    const CSS = [
      // 对比度刻意做高：徽章是这行里唯一"补充信息"，太淡就等于没有。
      '.sb-chip{display:inline-flex;align-items:center;gap:4px;margin-left:10px;padding:1px 9px;',
      'border-radius:999px;font-size:11px;line-height:1.7;white-space:nowrap;',
      'border:1px solid var(--dsw-alias-border-l1,#9aa4b2);color:var(--dsw-alias-fg-1,#1f2328);',
      'background:var(--dsw-alias-bg-3,#e8ecf1);vertical-align:middle}',
      '.sb-chip b{font-weight:600;color:var(--dsw-alias-accent,#2f54c9)}',
      '.sb-chip[data-kind="new"]{border-style:dashed}',
      // 关联会话：刻意比目标徽章淡一档，避免和"投递目标"抢注意力
      '.sb-chip-related{border-style:dotted;background:transparent;font-weight:400;opacity:.92}',
      'html[data-ds-dark-theme] .sb-chip{border-color:#5b6472;background:#2a2f36;color:#e8eaed}',
      'html[data-ds-dark-theme] .sb-chip b{color:#8fb0ff}',
      'html[data-ds-dark-theme] .sb-chip-related{background:transparent}',
    ].join('')

    const cssId = 'dsh-schedule-badges/style'
    if (typeof document !== 'undefined' && document.querySelector('style[data-plugin-css=' + JSON.stringify(cssId) + ']') === null) {
      const tag = document.createElement('style')
      tag.dataset.plugin = 'dsh-schedule-badges'
      tag.dataset.pluginCss = cssId
      tag.textContent = CSS
      document.head.appendChild(tag)
    }

    function apply(ctx) {
      beacon('apply')

      /** title → 徽章信息 */
      let badges = new Map()

      async function refresh() {
        try {
          const res = await fetch(BASE + '/map', { cache: 'no-store' })
          const body = await res.json().catch(() => ({}))
          if (!res.ok || body.ok !== true) {
            beacon('map-error', { status: res.status, code: body.code, error: String(body.error || '').slice(0, 160) })
            return
          }
          const next = new Map()
          for (const task of body.tasks || []) {
            const title = String(task.title || '').trim()
            if (title === '') continue
            const short = String(task.sessionId || '').replace(/^session-/, '').slice(0, 8)
            // 文案原则：策略词和会话名分开写，别让用户以为「固定新会话」是个会话名。
            // new_once 的 sessionId 是**预留**的：首次投递才真建会话，之前没有标题是正常状态。
            const sessionLabel =
              task.kind === 'session'
                ? task.sessionTitle || (short ? '会话 ' + short : '（会话已不存在）')
                : task.kind === 'new_once'
                  ? task.sessionTitle
                    ? '新会话(复用) · ' + task.sessionTitle
                    : '待首次投递 · 将开新会话并复用'
                  : '每次投递开新会话'
            next.set(title, {
              key: task.kind + '|' + task.workspace + '|' + sessionLabel,
              kind: task.kind,
              workspace: task.workspace || '',
              sessionLabel,
              involved: Array.isArray(task.involved) ? task.involved : [],
              tooltip:
                (task.kind === 'session'
                  ? '每次投递进同一条已有会话'
                  : task.kind === 'new_once'
                    ? '首次投递时开一条新会话，之后一直复用它'
                    : '每次投递都开一条新会话') +
                (task.sessionId ? '（' + task.sessionId + '）' : ''),
            })
          }
          badges = next
          beacon('map-ok', { tasks: (body.tasks || []).length })
          decorate()
        } catch (failure) {
          beacon('map-throw', { error: String(failure && failure.message ? failure.message : failure).slice(0, 160) })
        }
      }

      /**
       * 行候选。
       *
       * 官方列表行在 TaskManagerPage 模块里：行 = `*_row`，标题 = `*_rowTitle`，
       * 摘要行 = `*_rowSummary`（CSS module 哈希前缀 + 稳定后缀）。
       * 注意 `_row` 是 `_rowContent/_rowTitle/...` 的公共前缀，所以必须按
       * **完整 class token** 匹配（endsWith），不能用 class*="_row" 一把抓。
       */
      const hasToken = (el, suffix) => {
        for (const c of el.classList) if (c.endsWith(suffix)) return true
        return false
      }

      let probed = false

      const rowCandidates = () => {
        const scopes = document.querySelectorAll('[data-global-panel]')
        const roots = scopes.length > 0 ? scopes : [document]
        const found = []
        for (const root of roots) {
          for (const el of root.querySelectorAll('[class*="_row"]')) {
            if (hasToken(el, '_row')) found.push(el)
          }
        }
        if (found.length === 0 && !probed) {
          probed = true
          beacon('dom-probe', {
            panels: scopes.length,
            rowAny: document.querySelectorAll('[class*="_row"]').length,
            cardAny: document.querySelectorAll('[class*="_card"]').length,
            sample: (document.querySelector('[data-global-panel]')?.innerHTML || '').slice(0, 200),
          })
        }
        return found
      }

      function decorate() {
        if (typeof document === 'undefined' || badges.size === 0) return
        let inserted = 0
        for (const card of rowCandidates()) {
          let titleEl = null
          for (const el of card.querySelectorAll('[class*="_rowTitle"], [class*="_title"]')) {
            if (hasToken(el, '_rowTitle') || hasToken(el, '_title')) {
              titleEl = el
              break
            }
          }
          if (titleEl === null) continue
          const title = (titleEl.textContent || '').trim()
          const info = badges.get(title)
          if (info === undefined) continue

          const old = card.getAttribute('data-sb')
          if (old === info.key) continue

          // 换内容：把它身上的**所有**旧徽章都摘掉（目标徽章 + 关联徽章），
          // 只摘一枚会留下上一版的「关联 · 会话 xxx」残影。
          for (const stale of card.querySelectorAll('.sb-chip')) stale.remove()
          card.setAttribute('data-sb', info.key)

          const chip = document.createElement('span')
          chip.className = 'sb-chip'
          chip.dataset.kind = info.kind
          chip.title = info.tooltip || '投递目标（dsh-schedule-badges 补充显示）'
          if (info.workspace !== '') {
            const w = document.createElement('b')
            w.textContent = info.workspace
            chip.appendChild(w)
            chip.appendChild(document.createTextNode(' · '))
          }
          chip.appendChild(document.createTextNode(info.sessionLabel))

          // 挂到摘要行（频率/下次时间那一行）；没有就挂标题后面
          let meta = null
          for (const el of card.querySelectorAll('[class*="_rowSummary"], [class*="_metadata"]')) {
            if (hasToken(el, '_rowSummary') || hasToken(el, '_metadata')) {
              meta = el
              break
            }
          }
          ;(meta || titleEl.parentElement || card).appendChild(chip)

          // 「关联」与「投递目标」是两件事：⏰ 标记看的是 involvedSessionIds，
          // 投递看的是 target。两条信息分开画，别让人以为任务就是投给那条会话。
          if (info.involved.length > 0) {
            const related = document.createElement('span')
            related.className = 'sb-chip sb-chip-related'
            related.title = '与本任务有关联的会话（DSH 用它画会话旁的 ⏰ 标记）；任务实际投递目标见左侧徽章'
            const names = info.involved
              .map((row) => row.title || '会话 ' + String(row.id || '').replace(/^session-/, '').slice(0, 8))
              .filter((name) => name !== '')
            related.textContent = '关联 · ' + names.join('、')
            ;(meta || titleEl.parentElement || card).appendChild(related)
          }
          inserted += 1
        }
        if (inserted > 0) beacon('decorated', { inserted })
      }

      let scheduled = false
      const queueDecorate = () => {
        if (scheduled) return
        scheduled = true
        requestAnimationFrame(() => {
          scheduled = false
          decorate()
        })
      }

      ctx.effect(() => {
        refresh()
        const timer = setInterval(refresh, 10_000)
        let observer
        if (typeof MutationObserver !== 'undefined') {
          observer = new MutationObserver(queueDecorate)
          observer.observe(document.body, { childList: true, subtree: true })
        }
        return () => {
          clearInterval(timer)
          if (observer) observer.disconnect()
        }
      }, 'schedule-badges: decorate')
    }

    exports.name = '@zhuobichen/dsh-schedule-badges'
    exports.inject = []
    exports.apply = apply
    return module.exports
  },
})
