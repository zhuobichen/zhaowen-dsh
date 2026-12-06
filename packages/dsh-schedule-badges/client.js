/**
 * dsh-schedule-badges · 浏览器半边
 *
 * 做两件事（都只是往官方列表里插 DOM，不改官方 UI 一行代码）：
 *   1. 每行一枚「投递目标」徽章：`工作区 · 会话`（原有功能）。
 *   2. 每行标出**错过**，并给一颗「补跑」按钮：
 *        `⚠ 错过 11-29 19:00 · 11-30 03:24 补投（停机 8小时24分）`  [补跑]
 *      「错过」的判定在主机侧（要看投递回执 + 进程启动时刻），客户端只画。
 *      按钮点的 `POST /run` 和模型工具 `schedule_run` 是同一个动作，
 *      所以人和 AI 能按的是同一件事，不是两套逻辑。
 *
 * 行定位靠 CSS module 哈希类名的**稳定后缀**（`_row` / `_rowTitle` / `_rowSummary`），
 * 并要求有 `[data-global-panel]` 祖先——只作用于「自动化任务」全局面板。
 * 行 → 任务 id 从行内元数据 span 的 `id="<detailId>-metadata-<schedule-id>"` 取，
 * 不再靠标题匹配（同名任务会串行）。
 *
 * ⚠ 客户端模块 ABI：`window.__ModuleLoader__.load({id, factory})` 信封，
 *   少了会「加载了但没注册」；信封 id 必须等于**包名**（带 scope）。
 */
window.__ModuleLoader__.load({
  id: '@zhuobichen/dsh-schedule-badges',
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
      // ── 错过：三档色调分开，别让「停机错过」和「只是晚到」看起来一样 ──
      '.sb-miss{font-weight:600}',
      '.sb-miss[data-kind="catchup"]{border-color:#d97706;color:#92400e;background:#fef3c7}',
      '.sb-miss[data-kind="late"]{border-color:#94a3b8;color:#334155;background:#f1f5f9;font-weight:500}',
      '.sb-miss[data-kind="overdue"]{border-color:#dc2626;color:#991b1b;background:#fee2e2}',
      // 只在“最近一次是准时的、但历史上错过过”时出现：虚线+淡一档，别和当下的告警抢注意力
      '.sb-miss[data-kind="history"]{border-style:dashed;font-weight:400;opacity:.9}',
      // ── 补跑按钮：人和 AI 共用的那个动作 ──
      '.sb-run{display:inline-flex;align-items:center;margin-left:8px;padding:1px 10px;border-radius:999px;',
      'font-size:11px;line-height:1.7;white-space:nowrap;cursor:pointer;user-select:none;',
      'border:1px solid var(--dsw-alias-accent,#2f54c9);color:var(--dsw-alias-accent,#2f54c9);background:transparent}',
      '.sb-run:hover{background:var(--dsw-alias-interactive-bg-hover,rgba(47,84,201,.08))}',
      '.sb-run[data-state="pending"]{opacity:.6;cursor:progress}',
      '.sb-run[data-state="ok"]{border-color:#16a34a;color:#166534}',
      '.sb-run[data-state="fail"]{border-color:#dc2626;color:#991b1b}',
      '.sb-run[aria-disabled="true"]{opacity:.45;cursor:not-allowed;border-style:dashed}',
      'html[data-ds-dark-theme] .sb-chip{border-color:#5b6472;background:#2a2f36;color:#e8eaed}',
      'html[data-ds-dark-theme] .sb-chip b{color:#8fb0ff}',
      'html[data-ds-dark-theme] .sb-chip-related{background:transparent}',
      'html[data-ds-dark-theme] .sb-miss[data-kind="catchup"]{border-color:#f59e0b;color:#fcd34d;background:#3a2c12}',
      'html[data-ds-dark-theme] .sb-miss[data-kind="late"]{border-color:#64748b;color:#cbd5e1;background:#2a2f36}',
      'html[data-ds-dark-theme] .sb-miss[data-kind="overdue"]{border-color:#ef4444;color:#fca5a5;background:#3b1a1a}',
      'html[data-ds-dark-theme] .sb-run[data-state="ok"]{border-color:#22c55e;color:#86efac}',
      'html[data-ds-dark-theme] .sb-run[data-state="fail"]{border-color:#ef4444;color:#fca5a5}',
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

      /** id → 徽章信息；title → 同一条（行里取不到 id 时兜底） */
      let byId = new Map()
      let byTitle = new Map()
      /** 补跑按钮的即时状态：id → {state, message, at} */
      const runState = new Map()
      const RUN_STATE_TTL_MS = 60_000

      const stateOf = (id) => {
        const entry = runState.get(id)
        if (entry === undefined) return undefined
        if (Date.now() - entry.at > RUN_STATE_TTL_MS) {
          runState.delete(id)
          return undefined
        }
        return entry
      }

      async function refresh() {
        try {
          const res = await fetch(BASE + '/map', { cache: 'no-store' })
          const body = await res.json().catch(() => ({}))
          if (!res.ok || body.ok !== true) {
            beacon('map-error', { status: res.status, code: body.code, error: String(body.error || '').slice(0, 160) })
            return
          }
          const nextById = new Map()
          const nextByTitle = new Map()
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
            const info = {
              id: task.id,
              key: task.kind + '|' + task.workspace + '|' + sessionLabel,
              kind: task.kind,
              workspace: task.workspace || '',
              sessionLabel,
              involved: Array.isArray(task.involved) ? task.involved : [],
              status: task.status,
              busy: task.executionActive === true
                || (typeof task.deliveryFloorEndsAt === 'string' && task.deliveryFloorEndsAt !== ''
                  && Date.parse(task.deliveryFloorEndsAt) > Date.now()),
              miss: task.miss || null,
              tooltip:
                (task.kind === 'session'
                  ? '每次投递进同一条已有会话'
                  : task.kind === 'new_once'
                    ? '首次投递时开一条新会话，之后一直复用它'
                    : '每次投递都开一条新会话') +
                (task.sessionId ? '（' + task.sessionId + '）' : ''),
            }
            nextById.set(task.id, info)
            if (!nextByTitle.has(title)) nextByTitle.set(title, info)
          }
          byId = nextById
          byTitle = nextByTitle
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

      const TASK_ID = /-metadata-(schedule-[0-9a-zA-Z-]+)$/

      /** 行 → 任务 id：元数据 span 的 id 里带着它，比标题可靠。 */
      const taskIdOf = (card) => {
        for (const el of card.querySelectorAll('[id]')) {
          const match = TASK_ID.exec(el.id || '')
          if (match !== null) return match[1]
        }
        return ''
      }

      let probed = false

      const rowCandidates = () => {
        const scopes = document.querySelectorAll('[data-global-panel]')
        const roots = scopes.length > 0 ? scopes : [document]
        const found = []
        for (const root of roots) {
          for (const el of root.querySelectorAll('[class*="_row"]')) {
            if (hasToken(el, '_row') && el.querySelector('[class*="_rowTitle"]') !== null) found.push(el)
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

      /** 补跑：POST /run，把结果挂到按钮上；等服务端确认后重拉一次 map。 */
      const runTask = async (id) => {
        runState.set(id, { state: 'pending', message: '正在投递…', at: Date.now() })
        decorate()
        let payload = {}
        try {
          const res = await fetch(BASE + '/run', {
            method: 'POST',
            headers: { 'content-type': 'application/json' },
            body: JSON.stringify({ id }),
          })
          payload = await res.json().catch(() => ({}))
          if (res.ok && payload.ok === true) {
            runState.set(id, {
              state: 'ok',
              message: '已补投' + (payload.deliveredAt ? ' · ' + String(payload.deliveredAt).slice(11, 16) + ' UTC' : ''),
              at: Date.now(),
            })
            beacon('run-click-ok', { id })
          } else {
            runState.set(id, {
              state: 'fail',
              message: String(payload.error || payload.code || ('HTTP ' + res.status)),
              at: Date.now(),
            })
            beacon('run-click-fail', { id, code: payload.code, error: String(payload.error || '').slice(0, 120) })
          }
        } catch (failure) {
          runState.set(id, { state: 'fail', message: String(failure && failure.message ? failure.message : failure), at: Date.now() })
          beacon('run-click-throw', { id, error: String(failure && failure.message ? failure.message : failure).slice(0, 120) })
        }
        decorate()
        // 让「已补投」的状态活得久一点看得见，再拉新数据把过期的「错过」标签抹掉
        setTimeout(refresh, 1200)
      }

      const makeRunButton = (info) => {
        const state = stateOf(info.id)
        const chip = document.createElement('span')
        chip.className = 'sb-run'
        chip.setAttribute('role', 'button')
        chip.setAttribute('tabindex', '0')
        chip.dataset.id = info.id

        if (state !== undefined) {
          chip.dataset.state = state.state
          chip.textContent = state.state === 'pending' ? '补跑中…'
            : state.state === 'ok' ? '已补投 ✓'
              : '补跑失败'
          chip.title = state.message + '（点击可再试一次）'
          if (state.state === 'pending') {
            chip.setAttribute('aria-disabled', 'true')
            return chip
          }
        } else {
          chip.textContent = '补跑'
          chip.title = info.busy
            ? '上一次投递还没结束（或未满 60 秒最小间隔）——宿主会拒绝，等一会儿再按'
            : '现在把这条任务投一次（不改变原计划的下次时间）；和 AI 的 schedule_run 同一个动作'
          if (info.busy) {
            chip.setAttribute('aria-disabled', 'true')
            return chip
          }
        }

        const activate = (event) => {
          // 行本身是一个按钮（点开详情），不拦住就会顺带把详情面板打开
          event.preventDefault()
          event.stopPropagation()
          if (chip.getAttribute('aria-disabled') === 'true') return
          void runTask(info.id)
        }
        chip.addEventListener('click', activate)
        chip.addEventListener('keydown', (event) => {
          if (event.key !== 'Enter' && event.key !== ' ') return
          activate(event)
        })
        return chip
      }

      const makeMissChip = (info) => {
        const miss = info.miss
        if (miss === null || typeof miss !== 'object') return null
        const overdue = typeof miss.overdue === 'object' && miss.overdue !== null
        const last = typeof miss.last === 'object' && miss.last !== null
        const history = Array.isArray(miss.recent) ? miss.recent : []
        if (!overdue && !last && history.length === 0) return null
        const chip = document.createElement('span')
        chip.className = 'sb-chip sb-miss'
        if (!overdue && !last) {
          // 最近一次是准时的，只是历史上错过过：画一枚淡徽章，把“什么时候错过”留在悬浮提示里，
          // 不假装现在是告警状态。
          chip.dataset.kind = 'history'
          chip.textContent = '历史错过 ' + history.length + ' 次'
        } else {
          chip.dataset.kind = overdue ? 'overdue' : last.kind
          // 徽章用主机侧给的短文案（一行塞得下）；完整时刻在悬浮提示里
          chip.textContent = (miss.text && miss.text.chip) || (overdue ? '到点未投' : '未按时')
        }
        const detail = []
        if (overdue && last) detail.push('上次：' + (miss.text.last || ''))
        if (Array.isArray(miss.text?.recent)) {
          for (const line of miss.text.recent.slice(0, 3)) if (line !== '') detail.push(line)
        }
        // 「晚到」不宣称原因：宿主活着时也会晚（会话忙/失败重试）。推断只放在悬浮提示里，
        // 让读数的人自己判断，而不是把「你关机了」写死在徽章上。
        if (last && last.kind === 'late') {
          detail.push('（延迟投递。如果那段时间宿主没在运行，这次就是停机后补投的那一次）')
        }
        chip.title = detail.length > 0 ? '最近几次没按时：\n' + detail.join('\n') : String(chip.textContent)
        return chip
      }

      function decorate() {
        if (typeof document === 'undefined' || byId.size === 0) return
        let inserted = 0
        for (const card of rowCandidates()) {
          const id = taskIdOf(card)
          let titleEl = null
          for (const el of card.querySelectorAll('[class*="_rowTitle"], [class*="_title"]')) {
            if (hasToken(el, '_rowTitle') || hasToken(el, '_title')) {
              titleEl = el
              break
            }
          }
          if (titleEl === null) continue
          const title = (titleEl.textContent || '').trim()
          const info = (id !== '' ? byId.get(id) : undefined) ?? byTitle.get(title)
          if (info === undefined) continue

          const state = stateOf(info.id)
          const signature = [
            info.key,
            info.miss === null ? '' : (info.miss.text?.overdue || '') + '|' + (info.miss.text?.last || ''),
            info.busy ? 'busy' : 'idle',
            state === undefined ? '' : state.state + state.at,
          ].join('~')
          if (card.getAttribute('data-sb') === signature) continue

          // 换内容：把它身上的**所有**旧徽章都摘掉（目标徽章 + 关联徽章 + 错过徽章 + 补跑按钮），
          // 只摘一枚会留下上一版的「关联 · 会话 xxx」残影。
          for (const stale of card.querySelectorAll('.sb-chip, .sb-run')) stale.remove()
          card.setAttribute('data-sb', signature)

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
          const anchor = meta || titleEl.parentElement || card
          anchor.appendChild(chip)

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
            anchor.appendChild(related)
          }

          const missChip = makeMissChip(info)
          if (missChip !== null) anchor.appendChild(missChip)

          // 只在「错过过」的行上给补跑按钮：没误过点的任务不需要这颗钉子，
          // 要点的话详情页本来就有官方的「立即执行」。
          if (missChip !== null) anchor.appendChild(makeRunButton(info))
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
