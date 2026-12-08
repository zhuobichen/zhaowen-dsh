#!/usr/bin/env node
/**
 * tencent-docs-doc —— 只暴露腾讯文档「doc（文字文档）」这一个模块的 MCP。
 *
 * 背景：远端 https://docs.qq.com/openapi/mcp 一个 endpoint 下发 251 个工具、
 * 310,826 字符 ≈ 114k token，里面 slide 76 / doc 47 / smartsheet 41 / sheet 25 …
 * 是 6 个产品摊平在一张表上。日常只用文字文档的人，其余 204 个工具纯粹是税。
 *
 * 这个进程把 doc 的 47 个工具**原样暴露**（真实 inputSchema，不是索引转发），
 * 所以调用是一步到位，不需要 tdocs_schema 那种两段式。
 *
 * 代价：47 个工具 / 59,199 字符 ≈ 21k token。要更省就改用上一个仓库的
 * tencent-docs-index（3 个工具 ≈ 460 token，但每次调用多一步取 schema）。
 *
 * 名字：远端用点号（doc.insert_table），这里**原样透传**。DSH 侧会把它变成
 * mcp__tencent-docs-doc__doc_insert_table_<hash>，带不带哈希我们两种都认。
 */
import { Server } from '@modelcontextprotocol/sdk/server/index.js'
import { StdioServerTransport } from '@modelcontextprotocol/sdk/server/stdio.js'
import { Client } from '@modelcontextprotocol/sdk/client/index.js'
import { StreamableHTTPClientTransport } from '@modelcontextprotocol/sdk/client/streamableHttp.js'
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs'
import { dirname } from 'node:path'
import {
  ListToolsRequestSchema,
  CallToolRequestSchema,
} from '@modelcontextprotocol/sdk/types.js'

const ENDPOINT = process.env.TDOCS_ENDPOINT ?? 'https://docs.qq.com/openapi/mcp'
const TOKEN = process.env.TENCENT_DOCS_TOKEN ?? ''
const CACHE = process.env.TDOCS_DOC_CACHE ?? ''
const TTL_MS = Number(process.env.TDOCS_DOC_TTL_MS ?? 6 * 60 * 60 * 1000)
/** 只保留这个模块前缀的工具。 */
const PREFIX = process.env.TDOCS_DOC_PREFIX ?? 'doc.'

/** @type {{at:number, tools:Array<{name:string,description:string,inputSchema:any}>}|null} */
let catalog = null
let connecting = null

function loadCache() {
  if (catalog || CACHE === '') return
  try {
    const raw = JSON.parse(readFileSync(CACHE, 'utf8'))
    if (raw && Array.isArray(raw.tools) && raw.tools.length > 0) catalog = raw
  } catch { /* 没缓存就现拉 */ }
}

function saveCache() {
  if (CACHE === '' || catalog === null) return
  try {
    mkdirSync(dirname(CACHE), { recursive: true })
    writeFileSync(CACHE, JSON.stringify(catalog), 'utf8')
  } catch { /* 缓存写失败不影响功能 */ }
}

function makeClient() {
  const transport = new StreamableHTTPClientTransport(new URL(ENDPOINT), {
    requestInit: { headers: TOKEN ? { Authorization: TOKEN } : {} },
  })
  const client = new Client({ name: 'tencent-docs-doc', version: '0.1.0' }, { capabilities: {} })
  return { client, transport }
}

async function getCatalog(force = false) {
  loadCache()
  const fresh = catalog !== null && Date.now() - catalog.at < TTL_MS
  if (fresh && !force) return catalog
  if (connecting) return connecting
  connecting = (async () => {
    const { client, transport } = makeClient()
    await client.connect(transport)
    const res = await client.listTools()
    const picked = res.tools
      .filter((t) => typeof t.name === 'string' && t.name.startsWith(PREFIX))
      .map((t) => ({
        name: t.name,
        description: t.description ?? '',
        inputSchema: t.inputSchema ?? { type: 'object' },
      }))
    catalog = { at: Date.now(), tools: picked }
    await client.close().catch(() => {})
    saveCache()
    return catalog
  })()
  try {
    return await connecting
  } finally {
    connecting = null
  }
}

/** DSH 会把 doc.insert_table 变成 doc_insert_table_<12hex>；这里剥回来。 */
function normalize(name) {
  return String(name).trim()
    .replace(/__/g, '.')
    .replace(/_([0-9a-f]{12})$/, '')
}

function findTool(name) {
  const want = normalize(name)
  const tools = catalog?.tools ?? []
  return tools.find((t) => t.name === want)
    ?? tools.find((t) => t.name.replaceAll('.', '_') === want.replaceAll('.', '_'))
    ?? null
}

const server = new Server(
  { name: 'tencent-docs-doc', version: '0.1.0' },
  { capabilities: { tools: {} } },
)

server.setRequestHandler(ListToolsRequestSchema, async () => {
  const cat = await getCatalog()
  return { tools: cat.tools }
})

server.setRequestHandler(CallToolRequestSchema, async (req) => {
  const { name, arguments: args = {} } = req.params
  try {
    await getCatalog()
    const t = findTool(name)
    if (!t) {
      return {
        content: [{ type: 'text', text: `tencent-docs-doc 里没有工具「${name}」。本 server 只提供 ${PREFIX}* 模块，共 ${catalog?.tools.length ?? 0} 个。` }],
        isError: true,
      }
    }
    const { client, transport } = makeClient()
    await client.connect(transport)
    try {
      const res = await client.callTool({ name: t.name, arguments: args ?? {} })
      const content = Array.isArray(res.content) ? res.content : []
      const out = content.map((c) => (c.type === 'text' ? c.text : `[${c.type}]`)).join('\n')
      const clipped = out.length > 60000 ? out.slice(0, 60000) + '\n…（已截断）' : out
      return { content: [{ type: 'text', text: clipped || '（远端返回空）' }], isError: res.isError === true }
    } finally {
      await client.close().catch(() => {})
    }
  } catch (error) {
    return { content: [{ type: 'text', text: `tencent-docs-doc 出错：${String(error?.message ?? error)}` }], isError: true }
  }
})

const transport = new StdioServerTransport()
await server.connect(transport)
