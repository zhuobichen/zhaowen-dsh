/**
 * Host half of the Craft Anything bundle.
 *
 * It does two things:
 *   1. answers the workbench panel (`GET /craft-anything/status`) with a cached report of the
 *      CLI version, its toolsets and the engines it can see;
 *   2. leaves the analysis itself to the MCP row (`craft-anything-cli mcp`), which the bundle's
 *      patch inserts beside this one.
 */
import { execFile } from 'node:child_process'
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { homedir } from 'node:os'
import { fileURLToPath } from 'node:url'
import { dirname, join } from 'node:path'

import { defineTool } from '@deepseek-ai/dsh-tools'

const DEFAULT_CLI = String.raw`D:\github_project\ZhaoWen_GitHub维护\craft-anything-plugin\vendor\craft-anything\craft-anything-0.3.0-windows-x64-portable\craft-anything-cli.exe`

const CACHE_MS = 60_000
let cache = { at: 0, value: null }

function run(exe, args, timeout = 20_000) {
  return new Promise((resolve) => {
    execFile(exe, args, { timeout, windowsHide: true, maxBuffer: 8 * 1024 * 1024 }, (error, stdout, stderr) => {
      if (error) {
        resolve({ ok: false, error: String(error.message || error) })
        return
      }
      resolve({ ok: true, stdout: String(stdout || ''), stderr: String(stderr || '') })
    })
  })
}

/** The CLI can answer as a JSON array, a one-line object or JSON-lines; accept all three. */
function extractEntries(stdout) {
  const text = String(stdout || '').trim()
  if (!text) return []
  try {
    const parsed = JSON.parse(text)
    if (Array.isArray(parsed)) return parsed
    if (parsed && Array.isArray(parsed.tools)) return parsed.tools
    if (parsed && Array.isArray(parsed.commands)) return parsed.commands
    if (parsed && typeof parsed === 'object') return [parsed]
  } catch {
    /* fall through to JSON-lines */
  }
  const rows = []
  for (const line of text.split(/\r?\n/)) {
    const candidate = line.trim()
    if (candidate.startsWith('{')) {
      try {
        rows.push(JSON.parse(candidate))
      } catch {
        /* ignore malformed line */
      }
      continue
    }
    if (candidate.startsWith('[')) {
      try {
        const parsed = JSON.parse(candidate)
        if (Array.isArray(parsed)) rows.push(...parsed)
      } catch {
        /* ignore malformed line */
      }
    }
  }
  return rows
}

function groupToolsets(stdout) {
  const groups = new Map()
  for (const entry of extractEntries(stdout)) {
    if (!entry || typeof entry !== 'object') continue
    if (!entry.toolset && !entry.tool && !entry.command) continue
    const id = entry.toolset || 'other'
    const current = groups.get(id) || { id, tools: 0, needsTarget: 0 }
    current.tools += 1
    if (entry.needs_target) current.needsTarget += 1
    groups.set(id, current)
  }
  return [...groups.values()].sort((a, b) => b.tools - a.tools)
}

function pickEngines(stdout) {
  let parsed
  try {
    parsed = JSON.parse(stdout)
  } catch {
    return []
  }
  const checks = Array.isArray(parsed?.checks) ? parsed.checks : []
  return checks
    .filter((check) => String(check?.name || '').startsWith('engine:'))
    .map((check) => ({
      name: String(check.name).slice('engine:'.length),
      ok: check.status === 'ok',
      message: String(check.message || ''),
    }))
    .sort((a, b) => Number(b.ok) - Number(a.ok) || a.name.localeCompare(b.name))
}

function summarizeCapabilities(parsed) {
  const toolsets = (Array.isArray(parsed?.toolsets) ? parsed.toolsets : []).map((group) => {
    const tools = Array.isArray(group?.tools) ? group.tools : []
    return {
      id: String(group?.id || 'other'),
      title: String(group?.title || group?.id || ''),
      total: tools.length,
      available: tools.filter((tool) => tool?.available !== false).length,
    }
  })
  toolsets.sort((a, b) => b.total - a.total)
  const engines = (Array.isArray(parsed?.engines) ? parsed.engines : []).map((engine) => ({
    id: String(engine?.id || ''),
    name: String(engine?.name || engine?.id || ''),
    found: engine?.found === true,
    neededFor: String(engine?.needed_for || ''),
  }))
  engines.sort((a, b) => Number(b.found) - Number(a.found) || a.name.localeCompare(b.name))
  return {
    analysisMode: String(parsed?.analysis_mode || ''),
    host: String(parsed?.host || ''),
    version: String(parsed?.version || ''),
    toolsets,
    engines,
    toolCount: toolsets.reduce((sum, item) => sum + item.total, 0),
    availableCount: toolsets.reduce((sum, item) => sum + item.available, 0),
  }
}

async function collect(cli) {
  if (!cli || !existsSync(cli)) {
    return { ok: false, cli, reason: 'missing-cli', message: `找不到 craft-anything-cli：${cli}` }
  }
  const capabilities = await run(cli, ['capabilities'], 40_000)
  const version = await run(cli, ['--version'], 8_000)
  if (!capabilities.ok) {
    return { ok: false, cli, reason: 'capabilities-failed', message: capabilities.error || 'capabilities 执行失败' }
  }
  let parsed
  try {
    parsed = JSON.parse(capabilities.stdout)
  } catch {
    return { ok: false, cli, reason: 'bad-json', message: 'capabilities 输出不是合法 JSON' }
  }
  const summary = summarizeCapabilities(parsed)
  const versionText = version.ok ? String(version.stdout || '').trim().split(/\r?\n/)[0] : summary.version
  return {
    ok: true,
    cli,
    version: versionText || summary.version || 'unknown',
    analysisMode: summary.analysisMode,
    host: summary.host,
    toolsets: summary.toolsets,
    toolCount: summary.toolCount,
    availableCount: summary.availableCount,
    engines: summary.engines,
    checkedAt: new Date().toISOString(),
  }
}

const MODULE_DIR = dirname(fileURLToPath(import.meta.url))

/** 面板与 AI 工具共用：4399 实战案例（case-4399.json，内置示例） */
function readCase() {
  try {
    return JSON.parse(readFileSync(join(MODULE_DIR, 'case-4399.json'), 'utf8'))
  } catch (e) {
    return null
  }
}

// ──────────────────────────────────────────────────────────────────────
// 案例库：AI 做完一次逆向/复刻后，把案例上传到这里，面板与工具读同一份
// ──────────────────────────────────────────────────────────────────────
function storeDir() {
  const home = process.env.DSH_HOME || join(homedir(), '.dsh')
  return join(home, 'plugins', 'dsh-craft-anything')
}
function casesPath() {
  return join(storeDir(), 'cases.json')
}
function ensureDir() {
  const d = storeDir()
  if (!existsSync(d)) mkdirSync(d, { recursive: true })
  return d
}

/** 用户上传的案例（不含内置示例） */
function readUserCases() {
  try {
    const arr = JSON.parse(readFileSync(casesPath(), 'utf8'))
    return Array.isArray(arr) ? arr.filter((c) => c && typeof c === 'object' && c.id) : []
  } catch {
    return []
  }
}
function writeUserCases(list) {
  ensureDir()
  writeFileSync(casesPath(), JSON.stringify(list, null, 2), 'utf8')
}

/** 全部案例：内置示例在前，用户上传在后（同 id 时以内置为准去重） */
function allCases() {
  const list = []
  const builtin = readCase()
  if (builtin) {
    list.push({
      id: 'case-4399',
      builtin: true,
      savedAt: builtin.grabbedAt || null,
      ...builtin,
    })
  }
  for (const c of readUserCases()) {
    if (!list.some((x) => x.id === c.id)) list.push({ ...c, builtin: false })
  }
  return list
}

/** 把 evidence 参数统一成 [{k,v,src}]，支持数组或「k | v | src」逐行文本 */
function normalizeEvidence(raw) {
  const out = []
  const pushOne = (k, v, src) => {
    const key = String(k ?? '').trim()
    const val = String(v ?? '').trim()
    if (key === '' && val === '') return
    out.push({ k: key || '(未命名)', v: val, src: String(src ?? '').trim() })
  }
  if (Array.isArray(raw)) {
    for (const e of raw) {
      if (e && typeof e === 'object') pushOne(e.k, e.v, e.src)
      else if (typeof e === 'string') {
        const parts = e.split('|').map((s) => s.trim())
        pushOne(parts[0], parts[1], parts[2])
      }
    }
    return out
  }
  const text = String(raw ?? '')
  if (text.trim() === '') return out
  for (const line of text.split(/\r?\n/)) {
    if (line.trim() === '') continue
    const parts = line.split('|').map((s) => s.trim())
    pushOne(parts[0], parts[1], parts[2])
  }
  return out
}

function slugId(name) {
  const base = String(name || '')
    .toLowerCase()
    .replace(/[^a-z0-9\u4e00-\u9fa5]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 40)
  const stamp = new Date().toISOString().replace(/[-:T]/g, '').slice(0, 12)
  return 'case-' + (base === '' ? stamp : base + '-' + stamp)
}

// 工作流四步（面板与工具共用同一份）
const FLOW = [
  { id: 'study', n: '01', name: 'Study', desc: '只读外部可见：截图、可见文本、实测布局、颜色、字距', cmd: 'list_toolsets' },
  { id: 'build', n: '02', name: 'Build', desc: '按证据复刻：结构、样式、交互，逐宽度对照', cmd: 'enable_toolset {"toolset":"browser"}' },
  { id: 'check', n: '03', name: 'Check', desc: '对照原作验收：布局差异、像素误差、交互一致性', cmd: 'core_evidence_show' },
  { id: 'ready', n: '04', name: 'Ready', desc: '交付：可复现的工程 + 一份诚实的自评', cmd: 'core_report_write' },
]

export const name = '@zhuobichen/dsh-craft-anything'
export const inject = { tools: { required: true }, webServer: { required: false } }

export function apply(ctx, config = {}) {
  const cli = config?.cliPath || DEFAULT_CLI

  // ── AI 通道：面板给人看，工具给 AI 读同一份数据 ────────────────────
  ctx.tools.register(
    defineTool({
      name: 'craft_workbench',
      description:
        '前端逆向工作台的数据通道：**面板上看到的东西，AI 用这个读同一份**。\n' +
        'op=status CLI/工具集/引擎/模式；op=toolsets 看 17 个工具集与可用率；op=engines 看引擎；\n' +
        'op=cases 列案例库（内置 4399 示例 + 用户上传）；op=case {id} 读一个案例的证据链；\n' +
        '**op=save_case 把一次逆向/复刻的成果上传成案例**（做完活必须调它，否则下次还得从零查）；\n' +
        'op=flow 看 Study→Build→Check→Ready 四步指令。\n' +
        '用户说「看工作台里那个 4399 案例」「按工作流来」时用这个读；\n' +
        '完成一次分析后主动用 op=save_case 沉淀（name/url/evidence/conclusion/tags）。',
      parameters: {
        op: { type: 'string', required: true, description: 'status | toolsets | engines | cases | case | save_case | flow | all' },
        id: { type: 'string', description: 'op=case 读哪个案例（id 或名称）；不传=第一个（内置 4399）' },
        name: { type: 'string', description: 'op=save_case 必填：案例名' },
        url: { type: 'string', description: 'op=save_case：目标网址/程序路径' },
        summary: { type: 'string', description: 'op=save_case：一句话这次逆向做了什么' },
        evidence: {
          type: 'string',
          description: 'op=save_case：证据链，逐行「k | v | src」（键 | 值 | 证据来源），如「导航列数 | 17 类 | 截图 980px 下数出」',
        },
        conclusion: { type: 'string', description: 'op=save_case：结论/复刻要点' },
        tags: { type: 'string', description: 'op=save_case：标签，逗号分隔，如「信息架构,游戏门户」' },
        mode: { type: 'string', description: 'op=save_case：分析模式（默认 clean-room）' },
      },
      output: {
        schema: { type: 'object', additionalProperties: true },
        render: (_args, value) => [{ type: 'text', text: typeof value?.note === 'string' ? value.note : JSON.stringify(value, null, 2) }],
      },
      execute: async (args) => {
        const op = String(args.op ?? 'status').trim()
        const value = await collect(cli)
        const casesAll = allCases()
        const caseData = casesAll[0] || null

        if (op === 'status' || op === 'all') {
          return {
            ...value,
            case: caseData,
            cases: casesAll,
            flow: FLOW,
            note: JSON.stringify({ ok: value.ok, version: value.version, toolCount: value.toolCount, availableCount: value.availableCount, analysisMode: value.analysisMode, toolsets: value.toolsets?.length ?? 0, engines: value.engines?.length ?? 0, cases: casesAll.length, case: caseData?.name, flow: FLOW.length }, null, 2),
          }
        }
        if (op === 'toolsets') {
          const rows = value.toolsets || []
          return {
            ok: true,
            count: rows.length,
            toolsets: rows,
            note: rows.length === 0
              ? '没读到工具集（CLI 可能没就绪）。'
              : rows.map((t) => `${String(t.id).padEnd(14)} ${t.available}/${t.total}  ${t.title || ''}`).join('\n'),
          }
        }
        if (op === 'engines') {
          const rows = value.engines || []
          const on = rows.filter((e) => e.found)
          const off = rows.filter((e) => !e.found)
          return {
            ok: true,
            found: on.length,
            total: rows.length,
            engines: rows,
            note: `已装 ${on.length}/${rows.length}\n` +
              on.map((e) => `  ● ${e.name} — ${e.neededFor || ''}`).join('\n') + '\n' +
              off.map((e) => `  ○ ${e.name} — ${e.neededFor || ''}`).join('\n'),
          }
        }
        if (op === 'cases') {
          const list = allCases()
          return {
            ok: true,
            count: list.length,
            cases: list.map((c) => ({
              id: c.id,
              name: c.name,
              url: c.url,
              builtin: c.builtin === true,
              evidenceCount: Array.isArray(c.evidence) ? c.evidence.length : 0,
              savedAt: c.savedAt || null,
              tags: c.tags || [],
              conclusion: c.conclusion || '',
            })),
            note: list.length === 0
              ? '案例库是空的。'
              : list.map((c) => `${c.builtin ? '★' : '·'} ${c.id} — ${c.name}${c.url ? '（' + c.url + '）' : ''}`).join('\n'),
          }
        }
        if (op === 'save_case') {
          const name = String(args.name ?? '').trim()
          if (name === '') return { ok: false, code: 'MISSING_NAME', error: '需要 name（案例名）。' }
          const evidence = normalizeEvidence(args.evidence)
          const conclusion = String(args.conclusion ?? '').trim()
          if (evidence.length === 0 && conclusion === '') {
            return { ok: false, code: 'EMPTY_CASE', error: '至少给一条 evidence（k | v | src 逐行）或 conclusion。' }
          }
          const tags = Array.isArray(args.tags)
            ? args.tags.map((t) => String(t).trim()).filter(Boolean)
            : String(args.tags ?? '').split(/[,，]/).map((t) => t.trim()).filter(Boolean)
          const one = {
            id: String(args.id ?? '').trim() || slugId(name),
            name,
            url: String(args.url ?? '').trim(),
            mode: String(args.mode ?? '').trim() || 'clean-room · 不读源码，只用可见信息',
            summary: String(args.summary ?? '').trim(),
            evidence,
            conclusion,
            copy: String(args.copy ?? '').trim(),
            tags,
            savedAt: new Date().toISOString(),
            builtin: false,
          }
          const list = readUserCases().filter((c) => c.id !== one.id)
          list.push(one)
          writeUserCases(list)
          return {
            ok: true,
            case: one,
            total: allCases().length,
            note: `已上传案例「${one.name}」（id=${one.id}，${evidence.length} 条证据）。` +
              `\n面板「前端逆向工作台」里能看到，AI 用 craft_workbench op=case id=${one.id} 读回。` +
              `\n存储：${casesPath()}`,
          }
        }
        if (op === 'case') {
          const list = allCases()
          const want = String(args.id ?? '').trim()
          const caseData = want === ''
            ? list[0] || null
            : list.find((c) => c.id === want || c.name === want) || null
          if (caseData === null) {
            return {
              ok: false,
              code: 'CASE_NOT_FOUND',
              error: want === '' ? '案例库是空的。' : `没找到案例 ${want}。现有：` + list.map((c) => c.id).join(', '),
            }
          }
          const ev = caseData.evidence || []
          return {
            ok: true,
            case: caseData,
            note: `${caseData.name}${caseData.url ? '（' + caseData.url + '）' : ''}${caseData.builtin ? ' [内置示例]' : ''}\n` +
              ev.map((e, i) => `  ${i + 1}. ${e.k}：${e.v}\n     证据：${e.src}`).join('\n') +
              `\n结论：${caseData.conclusion}`,
          }
        }
        if (op === 'flow') {
          return {
            ok: true,
            flow: FLOW,
            note: FLOW.map((f) => `${f.n} ${f.name} — ${f.desc}\n   ${f.cmd}`).join('\n'),
          }
        }
        return { ok: false, code: 'UNKNOWN_OP', error: `op 只支持 status | toolsets | engines | case | flow | all，收到：${op}` }
      },
    }),
  )

  ctx.inject(['webServer'], (sub) => {
    let ws
    try {
      ws = sub.webServer ?? (typeof sub.get === 'function' ? sub.get('webServer') : undefined)
    } catch {
      ws = undefined
    }
    if (!ws || typeof ws.register !== 'function') {
      ctx.logger?.warn?.('[craft-anything] webServer 不可用，工作台接口未挂载')
      return
    }

    // ⚠️ 必须保存 disposer 并在 dispose 时释放：否则热重载后旧路由残留，
    //    再次 register 抛 duplicate → apply 中断在路由这步（工具已注册所以能用，接口却还是旧的）。
    let routeDispose = null
    try {
      routeDispose = ws.register({
      kind: 'prefix',
      path: '/craft-wb',
      handler: async (req, res) => {
        const url = String(req?.url || '')
        if (req.method !== 'GET') {
          res.writeHead(405, { 'content-type': 'application/json; charset=utf-8' })
          res.end(JSON.stringify({ ok: false, error: 'method-not-allowed' }))
          return
        }
        if (/\/case-list(\?|$)/.test(url)) {
          try {
            const list = allCases()
            res.writeHead(200, { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' })
            res.end(JSON.stringify({ ok: true, count: list.length, cases: list }))
          } catch (e) {
            res.writeHead(500, { 'content-type': 'application/json; charset=utf-8' })
            res.end(JSON.stringify({ ok: false, error: String(e?.message ?? e) }))
          }
          return
        }
        if (!/\/status(\?|$)/.test(url)) {
          res.writeHead(404, { 'content-type': 'application/json; charset=utf-8' })
          res.end(JSON.stringify({ ok: false, error: 'not-found' }))
          return
        }
        const now = Date.now()
        if (cache.value && now - cache.at < CACHE_MS) {
          res.writeHead(200, { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' })
          res.end(JSON.stringify(cache.value))
          return
        }
        try {
          const value = await collect(cli)
          cache = { at: now, value }
          res.writeHead(200, { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' })
          res.end(JSON.stringify(value))
        } catch (error) {
          res.writeHead(500, { 'content-type': 'application/json; charset=utf-8' })
          res.end(JSON.stringify({ ok: false, error: String(error?.message || error) }))
        }
      },
      })
    } catch (error) {
      ctx.logger?.warn?.('[craft-anything] 路由注册被拒（多为热重载残留）：' + String(error?.message ?? error))
    }
    // 插件 dispose 时把路由摘掉，下一次加载才能注册新 handler
    if (routeDispose) {
      try {
        ctx.on?.('dispose', () => {
          try {
            routeDispose()
          } catch { /* ignore */ }
        })
      } catch { /* 老版本 DSH 没有 ctx.on */ }
    }
  })
}
