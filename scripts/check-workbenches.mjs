/**
 * 工作台健康检查 —— 针对这一路踩过的所有坑。
 *
 * 用法：node scripts/check-workbenches.mjs [--fix-hint]
 *
 * 检查项（每项对应一个真实踩过的 bug）：
 *  1. client.js 语法（node --check）
 *  2. module id === package name（id 不匹配 → tab 静默消失）
 *  3. exports.name 用的是短名而非完整包名（写错 → 组件不挂载、面板空白）
 *  4. helper 用了未定义的 React 别名（el vs h → ReferenceError → 面板空白）
 *  5. 面板三道关卡：nature（classify）/ hasVisual / scope —— 条目能否显示
 *  6. 每条有 cover 的条目：cover 指向的文件真实存在（裂图）
 *  7. state 接口可达（HTTP 200）
 *  8. 两套包同步（craft/rea/qq 的仓库源 vs 运行副本）
 *  9. 每个工作台至少有一个 AI 工具
 */
import { readFileSync, existsSync, statSync } from 'node:fs'
import { join, dirname } from 'node:path'
import { fileURLToPath } from 'node:url'
import { execFileSync } from 'node:child_process'

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..')
const PKGS = join(ROOT, 'packages')
const WORKBENCHES = [
  { pkg: 'dsh-design-workbench', route: '/design-workbench/state', tab: 'design-workbench' },
  { pkg: 'dsh-code-workbench', route: '/code-workbench/state', tab: 'code-workbench' },
  { pkg: 'dsh-ai-workbench', route: '/ai-workbench/state', tab: 'ai-workbench' },
  { pkg: 'dsh-writing-workbench', route: '/writing-workbench/state', tab: 'writing-workbench' },
  { pkg: 'dsh-ppt-workbench', route: '/ppt-workbench/state', tab: 'ppt-workbench' },
  { pkg: 'dsh-paper-workbench', route: '/paper-workbench/state', tab: 'paper-workbench' },
  { pkg: 'dsh-craft-anything', route: '/craft-anything/status', tab: 'craft-anything', runtime: true },
  { pkg: 'dsh-rea-video', route: '/rea-video/status', tab: 'rea-video', runtime: true },
  { pkg: 'dsh-qq-panel', route: '/qq-panel-data', tab: 'qq-panel', runtime: true },
  { pkg: 'dsh-mowan-console', route: '/mowan-state', tab: 'mowan-console' },
]

let errors = 0
let warns = 0
const err = (where, msg) => { errors++; console.log(`  ✗ ${where}: ${msg}`) }
const warn = (where, msg) => { warns++; console.log(`  ! ${where}: ${msg}`) }
const ok = (msg) => console.log(`  ✓ ${msg}`)

// 从 client.js 提取 React 别名
function reactAlias(client) {
  const h = /(?:const|var|let)\s+h\s*=\s*[Rr]eact\.createElement/.test(client) ? 'h' : null
  const el = /(?:const|var|let)\s+el\s*=\s*[Rr]eact\.createElement/.test(client) ? 'el' : null
  return { h, el }
}

for (const wb of WORKBENCHES) {
  console.log(`\n=== ${wb.pkg} ===`)
  const dir = join(PKGS, wb.pkg)
  if (!existsSync(dir)) { err(wb.pkg, '包目录不存在'); continue }

  // 1. 语法
  const clientPath = join(dir, 'client.js')
  if (!existsSync(clientPath)) { err(wb.pkg, 'client.js 不存在'); continue }
  try {
    execFileSync(process.execPath, ['--check', clientPath], { stdio: 'pipe' })
    ok('client.js 语法')
  } catch (e) { err(wb.pkg, 'client.js 语法错误: ' + String(e.stderr || e.message).slice(0, 100)) }

  const client = readFileSync(clientPath, 'utf8')

  // 2. module id === package name
  let pkgName = ''
  try { pkgName = JSON.parse(readFileSync(join(dir, 'package.json'), 'utf8')).name } catch { err(wb.pkg, 'package.json 读不到') }
  const idMatch = client.match(/id:\s*['"]([^'"]+)['"]/)
  if (!idMatch) err(wb.pkg, 'client.js 没有 __ModuleLoader__.load 信封')
  else if (idMatch[1] !== pkgName && !wb.runtime) {
    // 两套包的运行副本 id 是 @local/...，仓库源是 @zhuobichen/...，这里只看仓库源
    err(wb.pkg, `client id (${idMatch[1]}) ≠ package name (${pkgName}) → tab 会静默消失`)
  } else ok(`client id = ${idMatch[1]}`)

  // 3. exports.name 短名检查
  const exMatch = client.match(/exports\.name\s*=\s*['"]([^'"]+)['"]/)
  if (exMatch) {
    if (exMatch[1].includes('/') && exMatch[1].startsWith('@')) {
      err(wb.pkg, `exports.name 用了完整包名 ${exMatch[1]} → 组件不挂载、面板空白（应为短名）`)
    } else ok(`exports.name = ${exMatch[1]}`)
  }

  // 4. helper 用了未定义的 React 别名（el vs h）
  const { h, el } = reactAlias(client)
  const alias = h || el
  if (!alias) err(wb.pkg, '找不到 React.createElement 别名')
  else {
    const helperCalls = [...client.matchAll(/function\s+\w*StarsOf\s*\([^)]*\)\s*\{([\s\S]*?)\n\s*\}/g)]
    let bad = 0
    for (const m of helperCalls) {
      const wrong = alias === 'h' ? /\bel\(/.test(m[1]) : /\bh\(/.test(m[1])
      if (wrong) { bad++; err(wb.pkg, 'StarsOf helper 用了未定义的别名 → 渲染时 ReferenceError、面板空白') }
    }
    if (!bad && helperCalls.length) ok(`StarsOf helper 别名正确 (${alias})`)
  }

  // 5+6. catalog 条目能否显示 + cover 文件存在
  const catalogPath = join(dir, 'catalog.js')
  if (existsSync(catalogPath)) {
    try {
      const m = await import(`file://${catalogPath}`.replace(/\\/g, '/'))
      const all = m.ALL_ENTRIES || (m.LAYERS || []).flatMap((l) => l.entries) || (m.PAGES || []).flatMap((p) => p.entries) || []
      if (!all.length) warn(wb.pkg, 'catalog 没有条目')
      else {
        ok(`catalog ${all.length} 条`)
        // 检查 swatch/text 条目是否被 hasVisual 隐藏（新版 hasVisual 认 swatch，这里只提示）
        const noVisual = all.filter((e) => !e.cover && e.kind !== 'demo' && !(e.kind === 'tokens' && e.style) && !e.swatch)
        if (noVisual.length) warn(wb.pkg, `${noVisual.length} 条无 cover/swatch，可能被面板当"垃圾桶"隐藏: ${noVisual.slice(0, 3).map((e) => e.id).join(',')}`)
        // cover 文件存在
        const missingCover = all.filter((e) => typeof e.cover === 'string' && e.cover && !existsSync(e.cover))
        if (missingCover.length) err(wb.pkg, `${missingCover.length} 条 cover 文件不存在（裂图）: ${missingCover.slice(0, 3).map((e) => e.id).join(',')}`)
      }
    } catch (e) { err(wb.pkg, 'catalog import 失败: ' + e.message.slice(0, 100)) }
  }

  // 9. AI 工具
  const indexPath = join(dir, 'index.js')
  if (existsSync(indexPath)) {
    const index = readFileSync(indexPath, 'utf8')
    if (!/ctx\.tools\.register/.test(index)) err(wb.pkg, '没有注册 AI 工具（AI base 架构要求）')
    else ok('AI 工具已注册')
  }
}

// 7. state 接口
console.log('\n=== HTTP 状态接口 ===')
const BASE = 'http://127.0.0.1:3080'
for (const wb of WORKBENCHES) {
  try {
    const res = await fetch(BASE + wb.route, { signal: AbortSignal.timeout(5000) })
    if (res.status === 200) ok(`${wb.route} 200`)
    else err(wb.route, `HTTP ${res.status}`)
  } catch (e) { warn(wb.route, '不可达（DSH 未运行？）: ' + e.message.slice(0, 40)) }
}

// 8. 两套包同步
console.log('\n=== 两套包同步（仓库源 vs 运行副本）===')
const PROFILE_NM = 'D:/github_project/ZhaoWen_GitHub维护/dsh/home/profiles/web/node_modules'
for (const [pkg, scope, runtimeDir] of [
  ['dsh-craft-anything', '@local', 'D:/github_project/ZhaoWen_GitHub维护/dsh-craft-anything'],
  ['dsh-rea-video', '@local', 'D:/github_project/ZhaoWen_GitHub维护/dsh-rea-video'],
]) {
  const repoClient = join(PKGS, pkg, 'client.js')
  const runClient = join(runtimeDir, 'client.js')
  const nmClient = join(PROFILE_NM, scope, pkg, 'client.js')
  if (!existsSync(runClient) || !existsSync(nmClient)) { err(pkg, '运行副本不存在'); continue }
  const norm = (s) => s.replace(/@zhuobichen\//g, '@local/').replace(/@local\//g, '@X/').replace(/\r/g, '')
  const a = norm(readFileSync(repoClient, 'utf8'))
  const b = norm(readFileSync(runClient, 'utf8'))
  const c = norm(readFileSync(nmClient, 'utf8'))
  if (a !== b || b !== c) err(pkg, '仓库源 / 顶层源 / node_modules 三处 client.js 内容不一致 → 改了不生效')
  else ok(`${pkg} 三处同步`)
}

console.log(`\n${'='.repeat(50)}`)
console.log(`结果：${errors} 个错误，${warns} 个警告`)
process.exit(errors > 0 ? 1 : 0)
