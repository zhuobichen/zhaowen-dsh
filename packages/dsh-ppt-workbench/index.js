/**
 * dsh-ppt-workbench · 宿主半身（AI 通道）
 * 面板给人看，ppt_style 工具给 AI 读同一份 catalog。
 * 覆盖层 extra.json 放 AI/人的改动，不动 catalog.js。
 */
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { homedir } from 'node:os'
import { dirname, isAbsolute, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { defineTool } from '@deepseek-ai/dsh-tools'
import { LAYERS, ALL_ENTRIES, TAGS, findEntry, layerOf, refOf, specOf } from './catalog.js'

const NAME = 'dsh-ppt-workbench'
const ROUTE = '/ppt-workbench'
const MODULE_DIR = dirname(fileURLToPath(import.meta.url))

/** 封面可能是相对路径（covers/xx.jpg，按包目录解析）或绝对路径。 */
function resolveCover(p) {
  if (typeof p !== 'string' || p === '') return ''
  return isAbsolute(p) ? p : join(MODULE_DIR, p)
}

/** 封面扩展名 → content-type */
const MEDIA = {
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
  '.gif': 'image/gif',
  '.svg': 'image/svg+xml',
}

function dshHome() { return process.env.DSH_HOME && process.env.DSH_HOME.trim() !== '' ? process.env.DSH_HOME : join(homedir(), '.dsh') }
function extraPath() { return join(dshHome(), 'plugins', NAME, 'extra.json') }
function loadOverlay() {
  try {
    const raw = JSON.parse(readFileSync(extraPath(), 'utf8'))
    return { entries: Array.isArray(raw?.entries) ? raw.entries : [], overrides: raw?.overrides && typeof raw.overrides === 'object' ? raw.overrides : {} }
  } catch { return { entries: [], overrides: {} } }
}
function saveOverlay(o) {
  const dir = join(dshHome(), 'plugins', NAME)
  if (!existsSync(dir)) mkdirSync(dir, { recursive: true })
  writeFileSync(extraPath(), JSON.stringify(o, null, 2), 'utf8')
}
function applyOverride(entry, ov) {
  const o = ov[entry.id]
  if (!o || typeof o !== 'object') return entry
  const merged = { ...entry }
  for (const [k, v] of Object.entries(o)) if (k !== 'hidden' && k !== 'pinned' && k !== 'order') merged[k] = v
  if (o.hidden === true) merged.hidden = true
  if (o.pinned === true) merged.pinned = true
  return merged
}
function mergedLayers(opts = {}) {
  const overlay = loadOverlay()
  const includeHidden = opts.includeHidden === true
  return LAYERS.map((l) => {
    let list = [...l.entries.map((e) => applyOverride(e, overlay.overrides)), ...overlay.entries.filter((e) => e.layer === l.id).map((e) => applyOverride(e, overlay.overrides))]
    if (!includeHidden) list = list.filter((e) => e.hidden !== true)
    return { ...l, entries: list }
  })
}
function findAny(id, opts = {}) {
  const overlay = loadOverlay()
  const base = findEntry(id) ?? overlay.entries.find((e) => e.id === id) ?? null
  if (base === null) return null
  const merged = applyOverride(base, overlay.overrides)
  return opts.includeHidden === true || merged.hidden !== true ? merged : null
}
/** 层之间会有重复（同一风格适配多个场合），总数按 id 去重 */
function uniqueTotal(layers) { return new Set(layers.flatMap((l) => l.entries.map((e) => e.id))).size }

function snapshot() {
  const layers = mergedLayers()
  return {
    ok: true, at: new Date().toISOString(),
    layers, tags: TAGS,
    counts: layers.map((l) => ({ id: l.id, name: l.name, count: l.entries.length })),
    total: uniqueTotal(layers),
    channel: 'ppt_style op=list / layer / get / search',
  }
}

export const name = NAME
export const inject = { tools: { required: true }, webServer: { required: false } }

const OUTPUT = {
  schema: { type: 'object', additionalProperties: true, properties: { ok: { type: 'boolean' }, note: { type: 'string' } } },
  render: (_args, value) => [{ type: 'text', text: typeof value?.note === 'string' ? value.note : JSON.stringify(value, null, 2) }],
}

export function apply(ctx) {
  ctx.tools.register(defineTool({
    name: 'ppt_style',
    description:
      'PPT 设计工作台的数据通道：**33 种 PPT / deck 设计风格**（20 种来自 alchaincyf/huashu-design + 13 种学术类开源主题），按**适用场合**分层。\n' +
      '层：全部风格 / 学术会议 / 论文答辩 / 公司分享会 / **技术汇报（向领导）** / **技术科普（向外行）** / 晋升述职 / 路演融资 / 产品发布 / 教学课件 / 研报汇报 / 怎么选。\n' +
      '同一风格可能适配多个场合，所以层之间有重叠；每个卡片都是一个具体风格（带真实样张、配色、字体、母版）。\n' +
      '「怎么选」层含方法：产出形态判定 / 学术会议页数 / 答辩 14 段 / **技术汇报四段法+交通灯** / **技术科普 8 段+类比法**。\n' +
      'op=list 全列；op=layer {id} 看一层（all|academic|defense|company|techreport|techexplain|promotion|pitch|launch|teaching|report|guide）；op=get {id} 取完整规格；op=search {id:关键词}。\n' +
      '写：add / update / remove / pin / unpin / hide / unhide；运维：stats / export / import。\n' +
      '用户说「向领导汇报技术项目」「把项目讲给非技术人听」「学术会议用什么风格」「答辩怎么排」时先选对应层，再 get。',
    parameters: {
      op: { type: 'string', required: true, description: 'list | layer | get | search | add | update | remove | pin | unpin | hide | unhide | stats | export | import' },
      id: { type: 'string', description: '条目 id / 层 id / 关键词' },
      layer: { type: 'string', description: 'op=add 时所属层（all|academic|defense|company|techreport|techexplain|promotion|pitch|launch|teaching|report|guide）' },
      name: { type: 'string', description: 'op=add 必填：名称' },
      oneLine: { type: 'string', description: 'op=add 必填：一句话' },
      source: { type: 'string', description: '出处' },
      tags: { type: 'array', items: { type: 'string' }, description: '标签数组' },
      bullets: { type: 'array', items: { type: 'string' }, description: '要点数组' },
      howto: { type: 'string', description: '什么时候用' },
      body: { type: 'string', description: '完整提示词正文（生图提示词条目可用）' },
      sources: { type: 'array', items: { type: 'object', additionalProperties: true }, description: '原始材料 [{label,url}|{label,path}]' },
      data: { type: 'object', additionalProperties: true, description: 'op=import：{entries,overrides}' },
      path: { type: 'string', description: 'op=import/export 文件路径' },
      overwrite: { type: 'boolean', description: 'op=import 是否覆盖同名' },
    },
    output: OUTPUT,
    execute: async (args) => {
      const op = String(args.op ?? 'list').trim()
      const arg = String(args.id ?? '').trim()

      if (op === 'list') {
        const layers = mergedLayers()
        return {
          ok: true, total: uniqueTotal(layers),
          layers: layers.map((l) => ({ id: l.id, name: l.name, hint: l.hint, entries: l.entries.map((e) => ({ id: e.id, name: e.name, oneLine: e.oneLine })) })),
          note: layers.map((l) => `【${l.name}】${l.entries.length} 条\n` + l.entries.map((e) => `  ${e.id.padEnd(22)} ${e.name}`).join('\n')).join('\n\n'),
        }
      }
      if (op === 'layer') {
        const l = mergedLayers().find((x) => x.id === arg || x.name === arg)
        if (!l) return { ok: false, code: 'NOT_FOUND', error: `没有这一层：${arg}`, note: `可选：${LAYERS.map((x) => x.id).join(' / ')}` }
        return { ok: true, layer: { id: l.id, name: l.name, hint: l.hint }, entries: l.entries, note: `【${l.name}】${l.entries.length} 条\n` + l.entries.map((e) => `  ${e.id} ${e.name}`).join('\n') }
      }
      if (op === 'get') {
        const e = findAny(arg)
        if (!e) return { ok: false, code: 'NOT_FOUND', error: `没有这条：${arg}`, note: '用 op=list 找 id。' }
        return { ok: true, entry: e, ref: refOf(e), spec: specOf(e), note: specOf(e) }
      }
      if (op === 'search') {
        if (arg === '') return { ok: false, code: 'EMPTY_QUERY', error: 'op=search 需要关键词' }
        const q = arg.toLowerCase()
        const hits = mergedLayers().flatMap((l) => l.entries).filter((e) => [e.id, e.name, e.oneLine, e.source, ...(e.tags || [])].join(' ').toLowerCase().includes(q))
        return { ok: true, count: hits.length, entries: hits, note: hits.length === 0 ? `没搜到「${arg}」` : hits.map((e) => `${e.id}  ${e.name} —— ${e.oneLine}`).join('\n') }
      }
      if (op === 'add') {
        const layerId = String(args.layer ?? 'spec').trim()
        if (!LAYERS.some((l) => l.id === layerId)) return { ok: false, code: 'BAD_LAYER', error: `层应是：${LAYERS.map((l) => l.id).join(' / ')}` }
        const nameV = String(args.name ?? '').trim()
        const oneLine = String(args.oneLine ?? '').trim()
        if (!nameV || !oneLine) return { ok: false, code: 'MISSING_FIELD', error: 'add 需要 name 与 oneLine' }
        const overlay = loadOverlay()
        const id = arg || 'ppt-' + nameV.toLowerCase().replace(/[^a-z0-9\u4e00-\u9fa5]+/g, '-').slice(0, 24) + '-' + Math.random().toString(36).slice(2, 6)
        if (findAny(id, { includeHidden: true })) return { ok: false, code: 'ID_EXISTS', error: `id 已存在：${id}` }
        overlay.entries.push({
          id, layer: layerId, name: nameV, oneLine, source: String(args.source ?? 'AI 录入'),
          tags: Array.isArray(args.tags) ? args.tags.map(String) : [],
          bullets: Array.isArray(args.bullets) ? args.bullets.map(String) : [],
          howto: String(args.howto ?? ''),
          body: String(args.body ?? ''),
          sources: Array.isArray(args.sources) ? args.sources : [], origin: 'mine',
        })
        saveOverlay(overlay)
        return { ok: true, entry: { id, layer: layerId }, note: `已入库：${id}（${layerId}）` }
      }
      if (['update', 'remove', 'pin', 'unpin', 'hide', 'unhide'].includes(op)) {
        const target = findAny(arg, { includeHidden: true })
        if (!target) return { ok: false, code: 'NOT_FOUND', error: `没有这条：${arg}` }
        const overlay = loadOverlay()
        const isExtra = overlay.entries.some((e) => e.id === arg)
        if (op === 'update') {
          const fields = {}
          for (const k of ['name', 'oneLine', 'source', 'tags', 'bullets', 'howto', 'body', 'sources', 'layer']) if (args[k] !== undefined) fields[k] = args[k]
          if (Object.keys(fields).length === 0) return { ok: false, code: 'NO_FIELD', error: '没给要改的字段' }
          if (isExtra) { const i = overlay.entries.findIndex((e) => e.id === arg); overlay.entries[i] = { ...overlay.entries[i], ...fields } }
          else overlay.overrides[arg] = { ...(overlay.overrides[arg] ?? {}), ...fields }
          saveOverlay(overlay)
          return { ok: true, updated: arg, note: `已更新 ${arg}` }
        }
        if (op === 'remove' && isExtra) {
          overlay.entries = overlay.entries.filter((e) => e.id !== arg)
          delete overlay.overrides[arg]
          saveOverlay(overlay)
          return { ok: true, removed: arg, note: `已删除 ${arg}` }
        }
        const key = op === 'pin' || op === 'unpin' ? 'pinned' : 'hidden'
        const val = op === 'pin' || op === 'hide'
        overlay.overrides[arg] = { ...(overlay.overrides[arg] ?? {}), [key]: val }
        saveOverlay(overlay)
        return { ok: true, [key]: val, note: op === 'remove' ? `内置不能删，已隐藏 ${arg}` : `已${op} ${arg}` }
      }
      if (op === 'stats') {
        const overlay = loadOverlay()
        const layers = mergedLayers()
        return { ok: true, total: uniqueTotal(layers), byLayer: layers.map((l) => ({ id: l.id, name: l.name, count: l.entries.length })), added: overlay.entries.length, overridden: Object.keys(overlay.overrides).length, path: extraPath(), note: layers.map((l) => `${l.name}: ${l.entries.length}`).join('\n') }
      }
      if (op === 'export') {
        const overlay = loadOverlay()
        const bundle = { entries: overlay.entries, overrides: overlay.overrides }
        const outPath = String(args.path ?? '').trim()
        if (outPath !== '') {
          try { mkdirSync(join(outPath, '..'), { recursive: true }); writeFileSync(outPath, JSON.stringify(bundle, null, 2), 'utf8'); return { ok: true, path: outPath, note: `已导出到 ${outPath}` } }
          catch (e) { return { ok: false, code: 'WRITE_FAILED', error: String(e && e.message ? e.message : e) } }
        }
        return { ok: true, export: bundle, note: JSON.stringify(bundle, null, 2) }
      }
      if (op === 'import') {
        let bundle = args.data
        const path = String(args.path ?? '').trim()
        if ((bundle === undefined || bundle === null) && path !== '') {
          if (!existsSync(path)) return { ok: false, code: 'FILE_NOT_FOUND', error: `文件不存在：${path}` }
          try { bundle = JSON.parse(readFileSync(path, 'utf8')) } catch (e) { return { ok: false, code: 'BAD_JSON', error: String(e && e.message ? e.message : e) } }
        }
        if (!bundle || typeof bundle !== 'object') return { ok: false, code: 'NO_DATA', error: 'import 需要 data 或 path' }
        const overwrite = args.overwrite === true
        const overlay = loadOverlay()
        let added = 0, skipped = 0
        for (const e of (Array.isArray(bundle.entries) ? bundle.entries : [])) {
          if (!e || !e.id || !e.layer) { skipped++; continue }
          if (!LAYERS.some((l) => l.id === e.layer)) { skipped++; continue }
          if (findAny(e.id, { includeHidden: true }) && !overwrite) { skipped++; continue }
          const i = overlay.entries.findIndex((x) => x.id === e.id)
          if (i >= 0) overlay.entries[i] = e; else overlay.entries.push(e)
          added++
        }
        for (const [id, ov] of Object.entries(bundle.overrides || {})) overlay.overrides[id] = overwrite ? ov : { ...ov, ...(overlay.overrides[id] ?? {}) }
        saveOverlay(overlay)
        return { ok: true, added, skipped, note: `导入完成：新增 ${added}，跳过 ${skipped}` }
      }
      return { ok: false, code: 'UNKNOWN_OP', error: `未知 op：${op}` }
    },
  }))

  if (typeof ctx.inject === 'function') {
    ctx.inject(['webServer'], (webCtx) => webCtx.effect(() =>
      webCtx.webServer.register({
        kind: 'prefix', path: ROUTE,
        handler: async (req, res) => {
          const json = (code, body) => { res.writeHead(code, { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' }); res.end(JSON.stringify(body)) }
          let path = '/'
          try { path = new URL(String(req.url ?? '/'), 'http://localhost').pathname.replace(ROUTE, '') || '/' } catch { path = '/' }
          if (path === '/state' || path === '/') {
            if (String(req.method ?? 'GET').toUpperCase() !== 'GET') return json(405, { ok: false, error: 'method-not-allowed' })
            return json(200, snapshot())
          }
          // 封面：白名单，只认 catalog 里写的 cover 路径
          if (path.startsWith('/cover/')) {
            const id = decodeURIComponent(path.slice('/cover/'.length))
            const entry = findEntry(id)
            const file = entry && typeof entry.cover === 'string' ? resolveCover(entry.cover) : ''
            if (file === '' || !existsSync(file)) return json(404, { ok: false, error: 'cover-not-found', id })
            const ext = (file.match(/\.[^.]+$/) || ['.png'])[0].toLowerCase()
            const media = MEDIA[ext] || 'application/octet-stream'
            try {
              const buf = readFileSync(file)
              res.writeHead(200, { 'content-type': media, 'content-length': buf.length, 'cache-control': 'no-cache' })
              res.end(buf)
              return
            } catch (e) { return json(500, { ok: false, error: String(e && e.message ? e.message : e) }) }
          }
          return json(404, { ok: false, error: 'not-found' })
        },
      }),
    ))
  }
}
