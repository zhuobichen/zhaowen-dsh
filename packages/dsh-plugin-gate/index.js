/**
 * dsh-plugin-gate —— 宿主半身：会话级插件闸门。
 *
 * 默认（`defaultMode: off`）什么都不做，插件生态与今天完全一样；`/gate on <profile>`
 * 之后，**这个会话**只看得见指定插件注册的工具，别的工具从工具目录里消失。
 *
 * 它知道「哪个工具是哪个插件注册的」的方式，是包一层 `tools.register`：
 * Cordis 的 Service 方法里 `this.ctx` 是**调用方**的上下文（traceable 机制），
 * 所以注册那一刻能读到对方的 `fiber.name` 与 `baseUrl`，据此反查 package.json。
 *
 * 三条硬约束（都是实测出来的，不是猜的）：
 *
 * 1. 只有 profile 层能包住全局注册表。preset 树是隔离的 `tools` 实例，在那里 restrict
 *    对 profile 工具是空操作。
 * 2. `tools.restrict()` 对**未知工具名会直接抛错**，所以放行集合必须先与
 *    `tools.schemas()` 求交，且随 `tools/change` 重算。
 * 3. `restrict` 只裁剪 global 层；preset 自己挂的 `pwsh` / `fs` / `skill` 那一层挡不掉，
 *    它们天然就是「不可取消的全局能力」。
 *
 * 另外：本行要排在 profile 的最前面，否则在它加载之前注册的工具只能归到 `unknown`。
 */
import { mkdirSync, readFileSync, renameSync, writeFileSync } from 'node:fs'
import { homedir } from 'node:os'
import { dirname, join } from 'node:path'
import { defineTool } from '@deepseek-ai/dsh-tools'

export const name = 'plugin-gate'

/** 只要工具注册表；其余服务（agents / systemPrompt / commands）用 ctx.get 现取，缺了就降级。 */
export const inject = ['tools']

/** 落盘目录名（$DSH_HOME/plugins/dsh-plugin-gate）。 */
const PLUGIN_DIRNAME = 'dsh-plugin-gate'

/** 最多记多少个会话的开闸状态，超了淘汰最旧的。 */
const MAX_SESSIONS = 200

const DEFAULTS = {
  defaultMode: 'off',
  defaultProfile: '',
  profiles: {},
  alwaysOn: [],
  keepTools: [],
  unattributed: 'hide',
  notice: true,
  // ── MCP 按需层（见文件头「MCP 按需注入」一节）──
  special: [],
  rules: [],
  alwaysInject: [],
  maxEnabled: 2,
  // 默认不审批：模型自己找需要的 MCP 直接放行（用户 2026-12-05 明确）。
  // 人工审核发生在两处：规则表（人写的 config.rules）与事后台账（mcp-state.json）。
  approval: false,
  // 常驻一行提示：不在目录里 ≠ 不存在，先 mcp_list 再 mcp_enable。
  hint: true,
}

/** 三个元工具：永远放行（否则开闸的会话没法把自己需要的 server 拉回来）。 */
const META_TOOLS = ['mcp_list', 'mcp_enable', 'mcp_disable']

//#region 配置

/**
 * 把 loader 传进来的原始 config 收成一套确定的形状。
 * 这里刻意不做严格校验后抛错：一个配置写错不该让整个 host 起不来，
 * 认不出来的字段忽略，类型不对的退回默认值。
 */
function normalizeConfig(raw) {
  const config = { ...DEFAULTS }
  if (!raw || typeof raw !== 'object') return config

  if (raw.defaultMode === 'allow' || raw.defaultMode === 'off') config.defaultMode = raw.defaultMode
  if (isNonEmptyString(raw.defaultProfile)) config.defaultProfile = raw.defaultProfile
  if (raw.unattributed === 'keep' || raw.unattributed === 'hide') config.unattributed = raw.unattributed
  if (typeof raw.notice === 'boolean') config.notice = raw.notice
  if (Array.isArray(raw.alwaysOn)) config.alwaysOn = raw.alwaysOn.filter(isNonEmptyString)
  if (Array.isArray(raw.keepTools)) config.keepTools = raw.keepTools.filter(isNonEmptyString)

  // MCP 按需层
  if (Array.isArray(raw.special)) config.special = raw.special.filter(isNonEmptyString)
  if (typeof raw.hint === 'boolean') config.hint = raw.hint
  if (Array.isArray(raw.alwaysInject)) config.alwaysInject = raw.alwaysInject.filter(isNonEmptyString)
  if (typeof raw.approval === 'boolean') config.approval = raw.approval
  if (Number.isInteger(raw.maxEnabled) && raw.maxEnabled >= 0) config.maxEnabled = raw.maxEnabled
  if (Array.isArray(raw.rules)) {
    const rules = []
    for (const row of raw.rules) {
      if (row === null || typeof row !== 'object') continue
      const title = Array.isArray(row.title) ? row.title.filter(isNonEmptyString) : []
      // 2026-12-08：除了标题，还允许按会话工作目录放行。
      // 场景：「个人管理」是 workspace（D:\总管），不是标题——有些能力只在
      // 某个工作区里需要，按标题匹配根本命中不了。
      const cwd = Array.isArray(row.cwd) ? row.cwd.filter(isNonEmptyString) : []
      const enable = Array.isArray(row.enable) ? row.enable.filter(isNonEmptyString) : []
      // 标题与 cwd 至少要有一个，否则这条规则永远命中不了，等于写错了
      if ((title.length > 0 || cwd.length > 0) && enable.length > 0) rules.push({ title, cwd, enable })
    }
    config.rules = rules
  }

  if (raw.profiles && typeof raw.profiles === 'object' && !Array.isArray(raw.profiles)) {
    const profiles = {}
    for (const [key, value] of Object.entries(raw.profiles)) {
      if (!isNonEmptyString(key) || !Array.isArray(value)) continue
      profiles[key] = value.filter(isNonEmptyString)
    }
    config.profiles = profiles
  }
  return config
}

function isNonEmptyString(value) {
  return typeof value === 'string' && value.trim() !== ''
}

//#endregion

//#region 归属：谁注册了这个工具

/** 已验证：Service 方法内的 `this.ctx` 是调用方上下文，`fiber.name` 能区分到插件。 */
const WRAPPED = Symbol.for('dsh-plugin-gate.wrapped')

/** 一轮注册里读到的插件身份；`pkg` 来自最近的 package.json，`fiber` 是 Cordis 的运行时名。 */
function describeCaller(caller) {
  const baseUrl = typeof caller?.baseUrl === 'string' ? caller.baseUrl : ''
  const fiber = typeof caller?.fiber?.name === 'string' ? caller.fiber.name : ''
  const pkg = baseUrl === '' ? '' : packageFromUrl(baseUrl)
  return { pkg, fiber, baseUrl }
}

/** 从模块 URL 反查包名：node_modules 布局直接切，link 布局往上找 package.json。 */
function packageFromUrl(url) {
  const path = safeFileUrlToPath(url)
  if (path === '') return ''
  const normalized = path.replaceAll('\\', '/')
  const marker = normalized.lastIndexOf('/node_modules/')
  if (marker >= 0) {
    const rest = normalized.slice(marker + '/node_modules/'.length)
    const parts = rest.split('/')
    if (parts[0]?.startsWith('@')) return parts.length > 1 ? `${parts[0]}/${parts[1]}` : parts[0]
    return parts[0] ?? ''
  }
  // link 安装：.../packages/<name>/lib/index.js —— 往上找 package.json 拿真名。
  let dir = dirname(path)
  for (let depth = 0; depth < 4; depth += 1) {
    const manifest = join(dir, 'package.json')
    try {
      const parsed = JSON.parse(readFileSync(manifest, 'utf8'))
      if (isNonEmptyString(parsed?.name)) return parsed.name
    } catch {
      // 这一层没有 package.json，或者它坏了：继续往上。
    }
    const parent = dirname(dir)
    if (parent === dir) break
    dir = parent
  }
  return ''
}

function safeFileUrlToPath(url) {
  try {
    return url.startsWith('file:') ? new URL(url).pathname.replace(/^\/([A-Za-z]:)/, '$1') : url
  } catch {
    return ''
  }
}

/**
 * 包住 `tools.register`，把每次注册的归属记下来。
 *
 * 这里没有官方接缝可用：ToolDefinition 不带来源，loader 也没有「行 → 工具」的映射。
 * 包装是幂等的、可撤销的（effect 里还原本体），并且失败绝不影响注册本身。
 */
function installAttribution(ctx, owners) {
  const tools = ctx.tools
  const current = tools.register
  if (typeof current !== 'function' || current[WRAPPED]) return

  const wrapped = function register(definition) {
    try {
      if (definition && typeof definition.name === 'string') {
        owners.set(definition.name, describeCaller(this?.ctx))
      }
    } catch {
      // 归属失败只影响「能不能按插件筛」，不该影响工具本身。
    }
    return current.call(this, definition)
  }
  wrapped[WRAPPED] = true
  tools.register = wrapped

  ctx.effect(() => () => {
    try {
      if (tools.register?.[WRAPPED]) tools.register = current
    } catch {
      // 服务已经卸载时无需还原。
    }
  }, 'plugin-gate.attribution')
}

/** 一个匹配串命中一个身份串：支持 `blender_*` 前缀通配，路径串按包含匹配。 */
function matches(spec, value) {
  if (!isNonEmptyString(spec) || !isNonEmptyString(value)) return false
  if (spec.endsWith('*')) return value.startsWith(spec.slice(0, -1))
  if (spec.includes('/') && (value.includes('/') || value.includes('\\'))) return value.includes(spec)
  return spec === value
}

//#endregion

//#region MCP 按需层：默认不进目录，规则命中或人工放行才注入

/** `mcp__pinky__phone_tap` → `pinky`；非 MCP 工具返回 undefined。 */
function serverOf(toolName) {
  if (typeof toolName !== 'string' || !toolName.startsWith('mcp__')) return undefined
  const rest = toolName.slice(5)
  const cut = rest.indexOf('__')
  return cut <= 0 ? undefined : rest.slice(0, cut)
}

/**
 * 这个工具属于哪个「按需能力」。
 *
 * 两种形态都认：
 *   - MCP server：`mcp__pinky__phone_tap` → `pinky`（要求 special 里有这个 server 名）
 *   - 原生插件前缀：`blender_rt_see` / `team_task_create` → `blender` / `team_task`
 *     （要求 special 里有该前缀；按 `前缀_` 匹配，所以 `team_task` 不会误吃 `team_taskx_*`）
 */
function capabilityOf(toolName, special) {
  if (typeof toolName !== 'string') return undefined
  const srv = serverOf(toolName)
  if (srv !== undefined) return special.includes(srv) ? srv : undefined
  for (const name of special) {
    if (toolName === name || toolName.startsWith(name + '_')) return name
  }
  return undefined
}

/** 会话标题：先问 sessionTitle 服务，再折日志里的 session/title。
 *
 * 性能（2026-12-06 事故）：两个来源都会物化事件数组——sessionTitle.get() 内部是
 * foldSessionTitle(session.snapshotEvents())，兜底以前也直接 snapshotEvents()。
 * 每次 sync 都为一个标题把整份日志铺一遍（十万级事件时是主线程杀手）。现在：
 *   1. 按 session.seq 记忆化，同一 seq 重复取直接命中；
 *   2. 兜底只用 eventAt() 回看末尾 TITLE_LOOKBACK 条，不再物化全量。
 */
const TITLE_LOOKBACK = 200
const titleMemo = new Map() // sessionId -> { seq, title }

function titleOf(ctx, session) {
  const sessionId = typeof session?.id === 'string' && session.id !== '' ? session.id : undefined
  const seq = typeof session?.seq === 'number' ? session.seq : undefined
  if (sessionId !== undefined && seq !== undefined) {
    const hit = titleMemo.get(sessionId)
    if (hit !== undefined && hit.seq === seq) return hit.title
  }
  const title = computeTitle(ctx, session)
  if (sessionId !== undefined && seq !== undefined) {
    if (titleMemo.size > 2000) titleMemo.clear()
    titleMemo.set(sessionId, { seq, title })
  }
  return title
}

/** titleOf 的实际计算（未命中缓存时才走）。
 *
 * 顺序：先快后慢——先用 eventAt 回看末尾 TITLE_LOOKBACK 条（真实标题事件都是
 * 「用户改标题/自动命名」时追加的，基本都在末尾），命中就返回；实在找不到才问
 * sessionTitle 服务（它内部 foldSessionTitle(snapshotEvents()) 是 O(全部事件) 的，
 * 只能作为最后兜底）。旧实现把慢的放前面，等于每次都在付全量代价。
 */
function computeTitle(ctx, session) {
  const last = typeof session?.seq === 'number' ? session.seq : undefined
  if (last !== undefined && typeof session?.eventAt === 'function') {
    try {
      const from = Math.max(0, last - TITLE_LOOKBACK)
      for (let seq = last - 1; seq >= from; seq -= 1) {
        const e = session.eventAt(seq)
        if (e?.type === 'session/title' && typeof e.data?.title === 'string') return e.data.title
      }
    } catch {
      // 回看失败就继续问服务
    }
  }
  const titles = ctx.get?.('sessionTitle')
  if (titles && typeof titles.get === 'function') {
    try {
      const snap = titles.get(session)
      if (snap && typeof snap === 'object' && typeof snap.title === 'string') return snap.title
    } catch {
      // 服务也不可用就返回 undefined
    }
  }
  return undefined
}

function mcpStatePath() {
  return join(dshHome(), 'plugins', PLUGIN_DIRNAME, 'mcp-state.json')
}

function loadMcpState() {
  try {
    const parsed = JSON.parse(readFileSync(mcpStatePath(), 'utf8'))
    const sessions = parsed?.sessions
    if (sessions && typeof sessions === 'object' && !Array.isArray(sessions)) {
      const out = {}
      for (const [key, value] of Object.entries(sessions)) {
        const list = Array.isArray(value) ? value.filter(isNonEmptyString) : []
        if (list.length > 0) out[key] = list
      }
      return { sessions: out }
    }
  } catch {
    // 没有 / 坏了：从空开始
  }
  return { sessions: {} }
}

function saveMcpState(state) {
  const file = mcpStatePath()
  try {
    mkdirSync(dirname(file), { recursive: true })
    const tmp = `${file}.tmp`
    writeFileSync(tmp, `${JSON.stringify(state, null, 2)}\n`, 'utf8')
    renameSync(tmp, file)
  } catch (error) {
    process.stderr.write(`[plugin-gate] mcp 状态写盘失败：${String(error)}\n`)
  }
}

/** 估一批工具定义的 token。
 *
 * 旧实现是 `字符数 / 3.3`，2026-12-08 改。问题在于 JS 的 `JSON.stringify`
 * **不转义非 ASCII**：一个汉字只算 1 字符，而它在 tokenizer 里约 1.45 token，
 * 英文才约 0.28 token。于是中文越多低估得越狠：
 *
 *   腾讯文档 251 个工具   实测 114,262   旧估 91,529（-19.9%）
 *   其中 doc 模块 47 个   实测  21,443   旧估 17,472（-18.5%）
 *
 * 现在按 ASCII / 中文分别计价（和 zhaowen-agent 里 `ctx_audit.py` 同一个模型形状），
 * 上面两个校准点用 ×1.08 分别落到 113,965（-0.3%）与 21,263（-0.8%）。
 *
 * 精度约 ±5%，只用于「值不值得开」的比较，不是计费依据。
 */
const AS_CHARS_PER_TOKEN = 3.6
const CJK_CHARS_PER_TOKEN = 1.45
const ESTIMATE_SCALE = 1.08

/** CJK 统一表意文字 + 日文假名（与 ctx_audit.py 的判据一致）。 */
function isCjkCodePoint(code) {
  return (code >= 0x4e00 && code <= 0x9fff) || (code >= 0x3040 && code <= 0x30ff)
}

export function estimateTokens(list) {
  let ascii = 0
  let cjk = 0
  for (const t of list) {
    const s = JSON.stringify(t)
    for (const ch of s) {
      if (isCjkCodePoint(ch.codePointAt(0))) cjk += 1
      else ascii += 1
    }
  }
  return Math.round((ascii / AS_CHARS_PER_TOKEN + cjk / CJK_CHARS_PER_TOKEN) * ESTIMATE_SCALE)
}

/** 三个元工具共用：返回对象，渲染成 JSON 文本。 */
const JSON_OUTPUT = {
  schema: { type: 'object', additionalProperties: true },
  render: (_args, value) =>
    [{ type: 'text', text: typeof value === 'string' ? value : JSON.stringify(value, null, 2) }],
}

//#endregion

//#region 状态：每个会话开了没开、开的是哪套

function dshHome() {
  return isNonEmptyString(process.env.DSH_HOME) ? process.env.DSH_HOME : join(homedir(), '.dsh')
}

function statePath() {
  return join(dshHome(), 'plugins', PLUGIN_DIRNAME, 'state.json')
}

function loadState() {
  try {
    const parsed = JSON.parse(readFileSync(statePath(), 'utf8'))
    const sessions = parsed?.sessions
    if (sessions && typeof sessions === 'object' && !Array.isArray(sessions)) {
      return { sessions: { ...sessions } }
    }
  } catch {
    // 文件不存在、或者坏掉了：从空状态开始，不阻塞启动。
  }
  return { sessions: {} }
}

function saveState(state) {
  const file = statePath()
  try {
    mkdirSync(dirname(file), { recursive: true })
    const ids = Object.keys(state.sessions)
    if (ids.length > MAX_SESSIONS) {
      // 淘汰最旧的会话开关；对象键顺序即写入顺序，够用。
      for (const id of ids.slice(0, ids.length - MAX_SESSIONS)) delete state.sessions[id]
    }
    const tmp = `${file}.tmp`
    writeFileSync(tmp, `${JSON.stringify(state, null, 2)}\n`, 'utf8')
    renameSync(tmp, file)
  } catch (error) {
    process.stderr.write(`[plugin-gate] 状态写盘失败：${String(error)}\n`)
  }
}

//#endregion

/** 会话 id：Agent 的主键就是会话 id（`ctx.agents.get(id)` 也按它查）。 */
function sessionIdOf(agent) {
  const id = agent?.session?.id ?? agent?.id
  return typeof id === 'string' && id !== '' ? id : undefined
}

/** 会话创建时的工作目录（SessionHeader.cwd，存在 session.meta 上）。
 *
 * 用途：`rules` 可以按工作目录放行能力——「个人管理」这类是 workspace 而不是
 * 会话标题，按标题匹配永远命中不了。
 */
function cwdOf(agent) {
  const candidates = [
    agent?.session?.meta?.cwd,
    agent?.session?.header?.cwd,
    agent?.meta?.cwd,
  ]
  for (const value of candidates) {
    if (typeof value === 'string' && value !== '') return value
  }
  return undefined
}

/** cwd 匹配：大小写不敏感；Windows 的反斜杠与正斜杠互认。
 *
 * 支持两种写法：
 *   - 前缀（推荐，写目录）：`D:\总管` 命中 `D:\总管` 及其所有子目录
 *   - 纯包含：写一段路径片段也行（如 `\总管`），用于路径形式不统一时兜底
 */
function cwdMatches(cwd, key) {
  const norm = (s) => String(s).replace(/\//g, '\\').replace(/\\+$/, '').toLowerCase()
  const c = norm(cwd)
  const k = norm(key)
  if (k === '') return false
  return c === k || c.startsWith(k + '\\') || c.includes(k)
}

/** 诊断日志：只有 GATE_DEBUG=1 时才往 stderr 写，正常跑不吵。 */
function debug(...parts) {
  if (process.env.GATE_DEBUG !== '1') return
  process.stderr.write(`[plugin-gate] ${parts.join(' ')}\n`)
}

/** 插件安装入口。 */
export function apply(ctx, rawConfig) {
  const config = normalizeConfig(rawConfig)
  const owners = new Map()
  const state = loadState()
  const mcpState = loadMcpState()
  /** agent → { disposeRestrict, disposeNotice, allow, unattributed } */
  const applied = new Map()

  installAttribution(ctx, owners)

  /** 组装服务是可选件：没有它就不写提示，其余照旧。 */
  const systemPromptOf = (agent) => {
    try {
      return agent?.ctx?.get?.('systemPrompt') ?? undefined
    } catch {
      return undefined
    }
  }

  /**
   * 算这个会话允许看见的工具集合。
   * 顺序：keepTools 永远保留 → 归属能对上 profile/alwaysOn 的保留 → 剩下的按 unattributed 策略。
   */
  function planFor(entry) {
    const specs = [
      ...(Array.isArray(entry?.allow) ? entry.allow : []),
      ...(Array.isArray(config.profiles[entry?.profile]) ? config.profiles[entry.profile] : []),
      ...config.alwaysOn,
    ]
    const known = knownToolNames()
    debug(`known=${known.join(',') || '(空)'}`)
    const allow = new Set()
    const unattributed = []

    for (const tool of known) {
      // run_code 是保留传输，注册表禁止遮罩它；把它写进 allow 会直接抛错。
      if (tool === 'run_code') continue
      // 三个元工具永远放行：否则开了闸的会话没法把自己需要的 server 拉回来。
      if (META_TOOLS.includes(tool)) {
        allow.add(tool)
        continue
      }
      if (config.keepTools.some(spec => matches(spec, tool))) {
        allow.add(tool)
        continue
      }
      const owner = owners.get(tool)
      if (owner === undefined) {
        unattributed.push(tool)
        continue
      }
      const keys = [owner.pkg, owner.fiber].filter(isNonEmptyString)
      const hit = specs.some(spec => matches(spec, tool) || keys.some(key => matches(spec, key)))
      if (hit) allow.add(tool)
    }
    if (config.unattributed === 'keep') for (const tool of unattributed) allow.add(tool)
    return { allow, unattributed }
  }

  function release(agent) {
    const record = applied.get(agent)
    if (record === undefined) return
    applied.delete(agent)
    try { record.disposeNotice?.() } catch { /* 组装监听已随 scope 走 */ }
    try { record.disposeRestrict?.() } catch { /* 同上 */ }
  }

  /** 这个会话放行了哪些特殊 server：alwaysInject + 标题规则 + 工作目录规则 + 人工放行。 */
  function enabledServersFor(agent) {
    const id = sessionIdOf(agent)
    const set = new Set(config.alwaysInject)
    if (config.rules.length > 0) {
      const title = titleOf(ctx, agent?.session)
      const text = typeof title === 'string' ? title : ''
      const cwd = cwdOf(agent)
      for (const rule of config.rules) {
        const hitTitle = text !== '' && rule.title.some((key) => text.includes(key))
        const hitCwd = cwd !== undefined && rule.cwd.some((key) => cwdMatches(cwd, key))
        if (hitTitle || hitCwd) for (const s of rule.enable) set.add(s)
      }
    }
    if (id !== undefined) for (const s of mcpState.sessions[id] ?? []) set.add(s)
    return set
  }

  /** 工具目录的 schema 名集合缓存。性能关键：ctx.tools.schemas() 每次都要把整个
   *  工具目录投影一遍并做无损 JSON 校验（事故 profile 里 39% 的热点），而目录只在
   *  tools/change 时变。 */
  let knownNamesCache = null
  /** tools/change 的同一 tick 去重标记：一次目录变更只重算一轮。 */
  let toolsChangeQueued = false
  /** 自己施加/撤销限制时，restrict() 与它的 disposer 会同步 emit tools/change。
   *  这期间不能把它当成「工具目录变了」再排一轮 sync，否则
   *  sync → restrict → tools/change → sync 会形成永不停的微任务死循环，
   *  把主线程吃满、HTTP 接口全部超时（2026-12-06 事故二）。 */
  let applyingRestriction = false

  /** 工具定义全集：0.4 的 ToolsService 用 visible() 读目录（不再有 schemas()）；旧版回退 schemas()。 */
  function allToolDefs() {
    const tools = ctx.tools
    try {
      if (tools && typeof tools.visible === 'function') {
        const visible = tools.visible()
        if (visible && typeof visible.values === 'function') {
          const defs = []
          for (const candidate of visible.values()) {
            if (candidate && Array.isArray(candidate.definitions)) defs.push(...candidate.definitions)
            else if (candidate && typeof candidate.name === 'string') defs.push(candidate)
          }
          return defs
        }
      }
    } catch {
      // 落到旧 API
    }
    if (tools && typeof tools.schemas === 'function') return tools.schemas()
    return []
  }

  /** 取工具名集合（带缓存）。 */
  function knownToolNames() {
    if (knownNamesCache !== null) return knownNamesCache
    try {
      knownNamesCache = allToolDefs().map((schema) => schema.name)
    } catch (error) {
      debug('工具目录读取失败：', String(error))
      knownNamesCache = []
    }
    return knownNamesCache
  }

  /** 对某个 agent 落一次限制：profile 白名单（可选）先算，再扣掉没放行的特殊 server。 */
  function sync(agent) {
    const id = sessionIdOf(agent)
    if (id === undefined) return
    const entry = state.sessions[id]
    const mode = entry?.mode === 'allow' ? 'allow' : entry?.mode === 'off' ? 'off' : config.defaultMode
    // `defaultMode: allow` 时给没有开关记录的会话一个默认能力集
    const effective = entry?.profile === undefined && isNonEmptyString(config.defaultProfile)
      ? { ...entry, profile: config.defaultProfile }
      : entry
    debug(`sync session=${id} entry=${JSON.stringify(entry)} mode=${mode}`)

    const known = knownToolNames()

    // 没被放行的按需能力（MCP server 或原生插件前缀）：整批从目录里扣掉
    const enabled = enabledServersFor(agent)
    const blocked = new Set()
    for (const name of known) {
      const cap = capabilityOf(name, config.special)
      if (cap !== undefined && !enabled.has(cap)) blocked.add(name)
    }

    if (mode !== 'allow' && blocked.size === 0) {
      release(agent)
      return
    }

    // allow 模式：白名单（现有行为）；off 模式：只 deny 掉特殊 server。
    // 注意 off 模式**不能**用 allow 全量枚举——preset 自己挂的 pwsh/fs/skill 不在
    // host 的 schemas() 里，枚举会把它们一起裁掉（实测少了 35 个工具）。
    let allowSet = null
    let unattributed = []
    if (mode === 'allow') {
      const plan = planFor(effective)
      allowSet = plan.allow
      unattributed = plan.unattributed
      if (allowSet.size === 0) {
        release(agent)
        ctx.logger?.warn?.(`[plugin-gate] 会话 ${id} 的允许集合为空，本次不施加限制（检查 profile 名与归属）`)
        return
      }
    }
    debug(`plan allow=${allowSet === null ? '(off)' : allowSet.size} deny=${blocked.size} mode=${mode}`)

    // 限制没变就别「先撤再上」：restrict() 与它的 disposer 都会同步 emit
    // tools/change，而 tools/change 又会把所有 agent 重新 sync 一遍；每次都
    // 重新施加就会变成永不停的微任务循环。按最终 allow/deny 集合判等。
    const prompt = systemPromptOf(agent)
    const noticeWanted = config.notice && prompt !== undefined && mode === 'allow'
    const signature = JSON.stringify([
      mode,
      allowSet === null ? null : [...allowSet].sort(),
      [...blocked].sort(),
      noticeWanted ? (effective?.profile ?? '(自定义清单)') : null,
      noticeWanted ? unattributed.length : 0,
    ])
    const previous = applied.get(agent)
    if (previous !== undefined && previous.signature === signature) {
      debug(`sync session=${id} 限制未变，跳过`)
      return
    }

    // 先撤旧的再上新。这期间忽略自己同步打回来的 tools/change。
    applyingRestriction = true
    let disposeRestrict
    try {
      release(agent)
      const filter = allowSet === null ? { deny: [...blocked] } : { allow: [...allowSet], deny: [...blocked] }
      try {
        disposeRestrict = agent.ctx.tools.restrict(filter)
      } catch (error) {
        ctx.logger?.warn?.(`[plugin-gate] 施加限制失败：${String(error)}`)
        return
      }
    } finally {
      applyingRestriction = false
    }

    const record = { disposeRestrict, disposeNotice: undefined, allow: allowSet === null ? [] : [...allowSet], unattributed, signature }
    applied.set(agent, record)

    // 只有 allow 模式才写「可用工具清单」提示：off 模式扣几个 server 不需要念全表。
    if (noticeWanted) {
      try {
        record.disposeNotice = prompt.context({
          name: 'plugin-gate',
          order: 3200,
          text: () => (applied.get(agent) === record ? noticeText(effective, allowSet, unattributed) : ''),
        })
      } catch {
        // 提示是锦上添花：失败不影响限制本身。
      }
    }
  }

  function noticeText(entry, allow, unattributed) {
    const label = entry?.profile ?? '(自定义清单)'
    const lines = [
      `本会话的能力被用户限制为「${label}」：只有下列工具可用，其余工具不存在——不要凭记忆调用未列出的工具。`,
      `可用工具：${[...allow].sort().join(', ')}`,
    ]
    if (unattributed.length > 0) {
      lines.push(`（另有 ${unattributed.length} 个工具归不到插件，已按策略隐藏；如需放行请把它们加进 keepTools。）`)
    }
    return lines.join('\n')
  }

  //#region 元工具：mcp_list / mcp_enable / mcp_disable

  /**
   * 常驻提示：告诉模型「不在目录里 ≠ 不存在」以及怎么找回来。
   *
   * 之所以只能靠提示：调一个不存在的工具时，核心在 createExecution() 里就抛
   * ToolNotFoundError，`tools/pre-execute` 在那之后才跑，插件拦不到那个点。
   * 所以这里花 ~60 token，换「模型会先查目录」的概率。
   */
  if (config.hint && config.special.length > 0) {
    ctx.inject(['systemPrompt'], (promptCtx) => {
      try {
        promptCtx.systemPrompt.context({
          name: 'plugin-gate.mcp-hint',
          order: 3210,
          text: () => [
            '有些能力是「按需注入」的：它们默认不在工具目录里，但**不代表不存在**。',
            '需要时先调 `mcp_list`（列出每个能力的工具数、估算 token、本会话是否已注入），',
            '再用 `mcp_enable({server})` 注入本会话（下一轮生效），用完 `mcp_disable` 收回。',
            `当前按需能力：${config.special.join('、')}。`,
            '看到 `unknown tool` 时，先 `mcp_list` 确认它是不是某个按需能力里的工具，而不是换一个近似的工具硬做。',
          ].join(''),
        })
      } catch (error) {
        ctx.logger?.warn?.(`[plugin-gate] 按需能力提示注册失败（不影响闸门）：${String(error)}`)
      }
    })
  }

  /** 审批服务（缺了就降级成「必须由人用 /gate mcp on」）。 */
  const approvalOf = () => {
    try {
      return ctx.get('approval')
    } catch {
      return undefined
    }
  }

  /** 某个按需能力名下的全部工具（MCP server 名或原生插件前缀都行）。 */
  const specialTools = (capability) => {
    let all = []
    try {
      all = allToolDefs()
    } catch {
      return []
    }
    return all.filter((t) => capabilityOf(t.name, config.special) === capability)
  }

  // 整段兜底：这一层出错只该让「按需注入」不可用，不该让整个闸门（乃至宿主树）起不来。
  try {
  ctx.tools.register(defineTool({
    name: 'mcp_list',
    description:
      '列出被按需注入的能力（默认不进上下文的那些，可能是 MCP server，也可能是一组原生工具前缀）：'
      + '工具数、估算 token、本会话是否已注入、哪些会话标题 / 工作目录会自动注入（auto_by_title / auto_by_cwd）。'
      + '需要其中的能力时，先看这里，再 mcp_enable 注入（默认不审批）。',
    parameters: {},
    output: JSON_OUTPUT,
    async execute(_args, exec) {
      const agent = exec?.agent
      const enabled = enabledServersFor(agent)
      const title = titleOf(ctx, agent?.session)
      const rows = []
      for (const server of config.special) {
        const tools = specialTools(server)
        if (tools.length === 0) continue
        rows.push({
          server,
          tools: tools.length,
          est_tokens: estimateTokens(tools),
          injected: enabled.has(server),
          auto_by_title: config.rules.filter((r) => r.enable.includes(server)).flatMap((r) => r.title),
          // 按工作目录放行的规则也报出来，否则「没配标题却注入了」看着像 bug。
          auto_by_cwd: config.rules.filter((r) => r.enable.includes(server)).flatMap((r) => r.cwd),
        })
      }
      return {
        ok: true,
        session_title: title ?? '(未命名)',
        note: '默认不注入；mcp_enable({server}) 直接注入本会话（默认不审批），下一轮生效。',
        servers: rows,
      }
    },
  }))

  ctx.tools.register(defineTool({
    name: 'mcp_enable',
    description:
      '把某个按需 MCP server 的工具注入**当前会话**（下一轮生效）。'
      + '会先请用户审批：只有 allowed-once 才注入，拒绝/超时/没有审批服务一律不注入。',
    parameters: {
      server: { type: 'string', description: 'mcp_list 返回的 server 名字' },
    },
    output: JSON_OUTPUT,
    async execute(args, exec) {
      const server = typeof args?.server === 'string' ? args.server.trim() : ''
      if (!config.special.includes(server)) {
        return { ok: false, error: `「${server}」不是按需能力；可用：${config.special.join(', ') || '(未配置)'}` }
      }
      const agent = exec?.agent
      const id = sessionIdOf(agent)
      if (id === undefined) return { ok: false, error: '这次调用没有绑定会话' }

      const current = new Set(mcpState.sessions[id] ?? [])
      if (current.has(server) || config.alwaysInject.includes(server)) {
        return { ok: true, server, already: true, note: '本会话已放行' }
      }
      if (current.size + 1 > config.maxEnabled) {
        return { ok: false, error: `本会话已注入 ${current.size} 个，上限 ${config.maxEnabled}；先 mcp_disable 一个` }
      }

      // 只有显式要求审批的部署才走这条路（默认直接放行）。
      if (config.approval) {
        const approval = approvalOf()
        if (approval === undefined || typeof approval.request !== 'function') {
          return {
            ok: false,
            code: 'NEEDS_HUMAN',
            error: '没有可用的审批服务，无法自动注入。请让用户执行 /gate mcp on ' + server + ' 亲自放行。',
          }
        }
        let outcome = 'unavailable'
        try {
          const tools = specialTools(server)
          outcome = await approval.request({
            agent,
            toolName: 'mcp_enable',
            reason: `把 ${server} 的 ${tools.length} 个工具注入本会话（约 ${estimateTokens(tools)} token）`,
            ...(exec?.signal !== undefined ? { signal: exec.signal } : {}),
          })
        } catch (error) {
          return { ok: false, code: 'NEEDS_HUMAN', error: `审批通道出错，未注入：${String(error?.message ?? error)}` }
        }
        if (outcome !== 'allowed-once') {
          return { ok: false, code: 'NOT_APPROVED', outcome, error: '用户没有放行，本次不注入' }
        }
      }

      current.add(server)
      mcpState.sessions[id] = [...current]
      saveMcpState(mcpState)
      sync(agent)
      return { ok: true, server, injected_tools: specialTools(server).length, note: '下一轮请求生效' }
    },
  }))

  ctx.tools.register(defineTool({
    name: 'mcp_disable',
    description: '把之前注入的按需 MCP server 从当前会话移除（下一轮生效），用于腾出注入额度。',
    parameters: {
      server: { type: 'string', description: '要移除的 server 名字' },
    },
    output: JSON_OUTPUT,
    async execute(args, exec) {
      const server = typeof args?.server === 'string' ? args.server.trim() : ''
      const agent = exec?.agent
      const id = sessionIdOf(agent)
      if (id === undefined) return { ok: false, error: '这次调用没有绑定会话' }
      const current = new Set(mcpState.sessions[id] ?? [])
      current.delete(server)
      if (current.size === 0) delete mcpState.sessions[id]
      else mcpState.sessions[id] = [...current]
      saveMcpState(mcpState)
      sync(agent)
      return { ok: true, server, note: '下一轮生效' }
    },
  }))
  } catch (error) {
    ctx.logger?.warn?.(`[plugin-gate] 按需 MCP 元工具注册失败（其余功能不受影响）：${String(error)}`)
  }
  //#endregion

  // —— agent 生命周期 ——
  ctx.on('agent/created', (payload) => {
    try { sync(payload?.agent) } catch (error) { debug('agent/created 失败：', String(error)) }
  })
  ctx.on('agent/disposed', (payload) => {
    const agent = payload?.agent
    if (agent !== undefined) release(agent)
  })
  // 会话中途才注册上来的工具：重算一次，否则它们会漏进受限会话。
  // 遍历快照，避免 sync 里先删后加把同一个 agent 又排到队尾导致死循环。
  ctx.on('tools/change', () => {
    // 自己施加/撤销限制触发的 tools/change 不代表工具目录变化，直接忽略。
    if (applyingRestriction) return
    // 目录变了，schema 名集合失效
    knownNamesCache = null
    // 同一次变更可能连发多次：合并成同一 tick 一轮，别为每个 agent 各付一次全量
    if (toolsChangeQueued) return
    toolsChangeQueued = true
    queueMicrotask(() => {
      toolsChangeQueued = false
      // ⚠ 不能只遍历 applied.keys()：那只有「已经带上限制」的 agent。
      // MCP client 是**异步**注册工具的，往往晚于 agent/created —— 那时
      // sync() 因为 blocked.size === 0 直接 release 了，agent 不在 applied 里，
      // 等它的 251 个工具真注册上来时，这里就没人重算，工具整批漏进目录。
      // 实测（2026-12-07）：tencent-docs 的 251 个工具就是这样漏进去的，
      // 会话从 162 个工具顶到 413 个。
      // 所以这里取「agents 服务的全量」与「applied 里的」并集。
      const targets = []
      const seen = new Set()
      const all = ctx.get('agents')
      if (all !== undefined) {
        try {
          for (const item of all.list()) {
            if (seen.has(item)) continue
            seen.add(item)
            targets.push(item)
          }
        } catch { /* 列表接口不可用时只算 applied */ }
      }
      for (const item of applied.keys()) {
        if (seen.has(item)) continue
        seen.add(item)
        targets.push(item)
      }
      for (const agent of targets) {
        try { sync(agent) } catch { /* 单个 agent 失败不影响其他 */ }
      }
    })
  })

  // —— /gate 命令 ——
  ctx.inject(['commands'], (commandCtx) => {
    commandCtx.commands.register({
      name: 'gate',
      description: '会话级插件闸门：/gate [status|on <profile>|off|list]',
      handler: (invocation) => handleCommand(invocation),
    })
  })

  function handleCommand(invocation) {
    const agent = invocation?.agent
    const id = sessionIdOf(agent)
    if (id === undefined) return { kind: 'error', text: '这个调用没有归属会话，无法按会话开闸。' }

    const argv = String(invocation?.args ?? '').trim().split(/\s+/).filter(Boolean)
    const verb = argv[0] ?? 'status'

    if (verb === 'list') {
      const names = Object.keys(config.profiles)
      if (names.length === 0) return { kind: 'success', text: '还没有配置任何能力集（config.profiles 是空的）。' }
      return {
        kind: 'success',
        text: names.map((key) => `- ${key}: ${config.profiles[key].join(', ') || '(空)'}`).join('\n'),
      }
    }

    if (verb === 'off') {
      state.sessions[id] = { mode: 'off' }
      saveState(state)
      sync(agent)
      return { kind: 'success', text: '本会话已关闸：恢复全局注入。' }
    }

    if (verb === 'on') {
      const profile = argv[1]
      if (profile === undefined) {
        return { kind: 'error', text: '用法：/gate on <能力集名>（先 /gate list 看有哪些）' }
      }
      if (!Array.isArray(config.profiles[profile])) {
        return { kind: 'error', text: `没有叫「${profile}」的能力集；/gate list 看可用的。` }
      }
      state.sessions[id] = { mode: 'allow', profile }
      saveState(state)
      sync(agent)
      const record = applied.get(agent)
      const allow = record?.allow ?? []
      return {
        kind: 'success',
        text: allow.length === 0
          ? `已开闸到「${profile}」，但没有匹配到任何工具——检查 config.profiles 里的匹配串与插件归属。`
          : `本会话已开闸到「${profile}」：${allow.length} 个工具可用。\n${allow.sort().join(', ')}`,
      }
    }

    // —— 人工放行按需 MCP：/gate mcp [list|on <server>|off <server>] ——
    if (verb === 'mcp') {
      const sub = argv[1] ?? 'list'
      const server = argv[2]
      if (sub === 'list') {
        if (config.special.length === 0) return { kind: 'success', text: '没有配置按需能力（config.special 为空）。' }
        const enabled = enabledServersFor(agent)
        const lines = config.special.map((name) => {
          const tools = specialTools(name).length
          return `- ${name}: ${tools} 个工具${enabled.has(name) ? '（已放行）' : ''}`
        })
        return { kind: 'success', text: ['按需 server：', ...lines].join('\n') }
      }
      if (server === undefined) return { kind: 'error', text: `用法：/gate mcp ${sub} <server>` }
      if (!config.special.includes(server)) {
        return { kind: 'error', text: `「${server}」不在 config.special 里；/gate mcp list 看有哪些。` }
      }
      const current = new Set(mcpState.sessions[id] ?? [])
      if (sub === 'on') {
        current.add(server)
        mcpState.sessions[id] = [...current]
        saveMcpState(mcpState)
        sync(agent)
        return { kind: 'success', text: `已放行「${server}」（${specialTools(server).length} 个工具），下一轮生效。` }
      }
      if (sub === 'off') {
        current.delete(server)
        if (current.size === 0) delete mcpState.sessions[id]
        else mcpState.sessions[id] = [...current]
        saveMcpState(mcpState)
        sync(agent)
        return { kind: 'success', text: `已收回「${server}」，下一轮生效。` }
      }
      return { kind: 'error', text: '用法：/gate mcp [list|on <server>|off <server>]' }
    }

    // status
    const entry = state.sessions[id]
    const record = applied.get(agent)
    const mode = entry?.mode === 'allow' ? 'allow' : entry?.mode === 'off' ? 'off' : config.defaultMode
    if (mode !== 'allow') return { kind: 'success', text: `闸门状态：off（全局注入）。可用 /gate on <profile> 开闸。` }
    const allow = record?.allow ?? []
    const unattributed = record?.unattributed ?? []
    return {
      kind: 'success',
      text: [
        `闸门状态：on，能力集「${entry?.profile ?? '?'}」`,
        `放行工具 ${allow.length} 个：${allow.sort().join(', ') || '(无)'}`,
        unattributed.length > 0 ? `归不到插件的工具 ${unattributed.length} 个（当前策略：${config.unattributed}）` : '',
      ].filter(Boolean).join('\n'),
    }
  }

  // 启动时已经在跑的 agent（热重载场景）也要对齐一次。
  const agents = ctx.get('agents')
  if (agents !== undefined) {
    try {
      for (const agent of agents.list()) sync(agent)
    } catch {
      // 列表接口不可用时，等 agent/created 再处理。
    }
  }
}
