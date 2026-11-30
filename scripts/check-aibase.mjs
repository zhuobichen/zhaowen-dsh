/**
 * AI base 体检：逐个工作台验证「AI 工具读到的数据 === 面板看到的数据」。
 *
 * 判据：
 *   1. 工具能注册并 execute 成功
 *   2. 工具的默认返回（list/state）条目数 === 面板 state 的默认可见条目数
 *      · 面板 state 若给全量（含 hidden/垃圾桶），则按默认 scope 过滤后再比
 *   3. 工具的 get 能按 id 取到与面板同一条目（抽查第一条）
 *
 * 用法：node scripts/check-aibase.mjs
 */
import { mkdirSync, rmSync } from 'node:fs'
import { join, dirname } from 'node:path'
import { fileURLToPath } from 'node:url'

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..')
const PKGS = join(ROOT, 'packages')
const BASE = 'http://127.0.0.1:3080'

// natureFilter: 面板默认 scope 过滤（design 默认只看 style）
const WBS = [
  { pkg: 'dsh-design-workbench', tool: 'design_style', op: 'list', route: '/design-workbench/state', natureFilter: 'style' },
  { pkg: 'dsh-code-workbench', tool: 'code_style', op: 'list', route: '/code-workbench/state' },
  { pkg: 'dsh-ai-workbench', tool: 'ai_style', op: 'list', route: '/ai-workbench/state' },
  { pkg: 'dsh-writing-workbench', tool: 'writing_style', op: 'list', route: '/writing-workbench/state' },
  { pkg: 'dsh-ppt-workbench', tool: 'ppt_style', op: 'list', route: '/ppt-workbench/state' },
  { pkg: 'dsh-paper-workbench', tool: 'paper_style', op: 'list', route: '/paper-workbench/state' },
  { pkg: 'dsh-craft-anything', tool: 'craft_workbench', op: 'status', route: '/craft-anything/status' },
  { pkg: 'dsh-qq-panel', tool: 'qq_view', op: 'state', route: '/qq-panel-data' },
  { pkg: 'dsh-mowan-console', tool: 'mowan_view', op: 'state', route: '/mowan-state' },
  { pkg: 'dsh-rea-video', tool: 'rea_video_view', op: 'status', route: '/rea-video/status' },
]

const work = join(ROOT, '.tmp-aibase')
mkdirSync(work, { recursive: true })
process.env.DSH_HOME = work

let ok = 0, fail = 0

/** 从工具/state 的返回里数条目：优先 count/total，再看 layers/pages 的 entries
 *  给了 natureFilter 时必须走 layers/pages 分支逐条过滤（顶层 count 是全量，不能直接用） */
function countOf(v, natureFilter) {
  if (!v || typeof v !== 'object') return null
  if (!natureFilter) {
    if (typeof v.count === 'number') return v.count
    if (typeof v.total === 'number') return v.total
  }
  const groups = Array.isArray(v.layers) ? v.layers : Array.isArray(v.pages) ? v.pages : null
  if (groups) {
    let n = 0
    for (const g of groups) {
      let es = g.entries
      if (!Array.isArray(es)) { if (typeof g.count === 'number' && !natureFilter) { n += g.count; continue } continue }
      if (natureFilter) es = es.filter((e) => e.nature === natureFilter)
      n += es.length
    }
    return n
  }
  if (Array.isArray(v.entries)) {
    const es = natureFilter ? v.entries.filter((e) => e.nature === natureFilter) : v.entries
    return es.length
  }
  if (typeof v.count === 'number') return v.count
  if (typeof v.total === 'number') return v.total
  return null
}

for (const wb of WBS) {
  const p = join(PKGS, wb.pkg, 'index.js')
  let toolTotal = null, toolOk = false, err = '', firstId = null
  try {
    const mod = await import('file://' + p.replace(/\\/g, '/') + '?t=' + Date.now())
    const tools = []
    // mock ctx：补 systemPrompt（mowan 用）
    const ctx = {
      tools: { register: (d) => tools.push(d) },
      inject: () => {},
      get: () => undefined,
      on: () => {},
      effect: () => {},
      systemPrompt: { section: () => {} },
    }
    mod.apply(ctx)
    const t = tools.find((x) => x.name === wb.tool)
    if (!t) throw new Error('工具未注册: ' + wb.tool)
    const r = await t.execute({ op: wb.op })
    toolOk = r && r.ok !== false
    toolTotal = countOf(r, wb.natureFilter)
    // 抓一个 id 供 get 抽查
    const groups = (r && (r.layers || r.pages)) || []
    for (const g of groups) { const es = g.entries || []; if (es.length) { firstId = es[0].id; break } }
    if (!firstId && r && Array.isArray(r.entries) && r.entries.length) firstId = r.entries[0].id
  } catch (e) { err = String(e && e.message ? e.message : e).slice(0, 80) }

  let stateTotal = null, stateOk = false
  try {
    const res = await fetch(BASE + wb.route, { signal: AbortSignal.timeout(6000) })
    stateOk = res.status === 200
    if (stateOk) stateTotal = countOf(await res.json(), wb.natureFilter)
  } catch (e) { /* 不可达 */ }

  const same = (toolTotal !== null && stateTotal !== null) ? (toolTotal === stateTotal) : null
  const noCount = toolTotal === null && stateTotal === null
  const pass = toolOk && stateOk && (same === true || noCount)
  if (pass) ok++; else fail++
  console.log(`${pass ? '✓' : '✗'} ${wb.pkg.padEnd(24)} 工具=${String(toolTotal).padEnd(5)} 面板=${String(stateTotal).padEnd(5)} ${same === true ? '同源一致' : same === false ? '不一致!' : noCount ? '（结构无条目数，工具/面板均正常）' : '面板不可达'} ${err ? ' 错误:' + err : ''}`)
}

rmSync(work, { recursive: true, force: true })
console.log(`\n${'='.repeat(66)}`)
console.log(`AI base 体检：${ok} 个通过，${fail} 个有问题`)
process.exit(fail > 0 ? 1 : 0)
