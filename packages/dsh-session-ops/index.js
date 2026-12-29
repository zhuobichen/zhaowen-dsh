/**
 * dsh-session-ops —— 会话运维工具包（合并 dsh-one + dsh-agent-supervisor）
 *
 * 注册 11 个工具（工具名原样保留，按前缀区分归属）：
 *   one_wiki / one_dispatch / one_ask_session / one_tasks / one_status
 *     （原 dsh-one：查知识图谱、派活给最合适会话、审批后新建、盯任务进度）
 *   dsh_sessions_list / dsh_session_send / dsh_session_start /
 *   dsh_session_status / dsh_session_rename / dsh_memory
 *     （原 dsh-agent-supervisor：会话管理 + 长期记忆）
 *
 * 设计：
 *   - **默认不注册任何界面**（不挂 slot、不挂客户端 bundle）。想要界面时在
 *     profile 配置里开 `ui: true`，并确认客户端 bundle 已加载。
 *   - 工具**默认对所有会话开放**；只有配了 `deniedSessions`（会话 id 前缀列表）
 *     才排除这些会话 —— 黑名单，不是白名单。
 *   - 两套实现原样保留在 lib/one.js 和 lib/supervisor.js，本文件只做组合与闸门。
 */
import { applyOne } from './lib/one.js'
import { applySupervisor } from './lib/supervisor.js'

export const name = 'dsh-session-ops'

/** 只依赖工具注册表；其余服务在调用时用 ctx.get 现取。 */
export const inject = ['tools']

const DEFAULTS = {
  /** 会话 id 前缀黑名单：命中的会话不能调用本包任何工具。默认空 = 所有会话都能用。 */
  deniedSessions: [],
  /** 是否启用界面（slot 注册 + 客户端面板）。默认 false：纯工具。 */
  ui: false,
}

/** 调用方会话 id：拿不到就返回 undefined（此时按"未命中黑名单"放行）。 */
function callerIdOf(exec) {
  const session = exec && exec.agent && exec.agent.session ? exec.agent.session : undefined
  const id = session && typeof session.id === 'string' ? session.id : ''
  return id
}

/** 是否被黑名单命中。规则：调用方会话 id 以 deniedSessions 里任一前缀开头即命中。 */
function deniedOf(exec, prefixes) {
  if (!Array.isArray(prefixes) || prefixes.length === 0) return null
  const id = callerIdOf(exec)
  if (id === '') return null
  for (const p of prefixes) {
    if (typeof p === 'string' && p !== '' && id.startsWith(p)) return { prefix: p, sessionId: id }
  }
  return null
}

/**
 * 把 ctx 包一层：拦截 tools.register，给每个工具套上黑名单检查。
 * 这样 lib/one.js 与 lib/supervisor.js 无需改动，闸门统一在一个地方。
 */
function withGate(ctx, deniedPrefixes) {
  const tools = ctx.tools
  if (!tools || typeof tools.register !== 'function') return ctx

  const register = (tool) => {
    if (!tool || typeof tool.execute !== 'function') return tools.register(tool)
    const inner = tool.execute
    return tools.register({
      ...tool,
      execute: async (args, exec) => {
        const hit = deniedOf(exec, deniedPrefixes)
        if (hit !== null) {
          return {
            ok: false,
            code: 'SESSION_DENIED',
            error:
              `当前会话 ${hit.sessionId} 命中了 deniedSessions 前缀「${hit.prefix}」，` +
              '不能调用 dsh-session-ops 的工具。把该前缀从配置里移除即可恢复。',
          }
        }
        return inner(args, exec)
      },
    })
  }

  return new Proxy(ctx, {
    get(target, prop, receiver) {
      if (prop === 'tools') {
        return new Proxy(tools, {
          get(t, p) {
            if (p === 'register') return register
            return t[p]
          },
        })
      }
      return Reflect.get(target, prop, receiver)
    },
  })
}

export function apply(ctx, config = {}) {
  const settings = config && typeof config === 'object' ? { ...DEFAULTS, ...config } : { ...DEFAULTS }
  const deniedSessions = Array.isArray(settings.deniedSessions)
    ? settings.deniedSessions.map((s) => String(s)).filter((s) => s !== '')
    : []

  const gated = withGate(ctx, deniedSessions)

  // 先跑 one：它的 dispatch 含「发消息 + 记派发台账 + 监管跟踪」。
  // 把 dispatch 桥接给 supervisor，让 dsh_session_send 也走同一条路径
  // （两个工具原来只是同一个 controller.prompt 的两种包装——方案 A 合并）。
  const one = applyOne(gated, settings.one || {})
  applySupervisor(gated, {
    ...(settings.supervisor || {}),
    dispatchBridge: one && typeof one.dispatch === 'function' ? one.dispatch : undefined,
  })

  // ── 界面：默认不注册；ui: true 时才让客户端 bundle 的 slot 生效 ──────────
  // 客户端 bundle 是否加载取决于包清单里的 dsh.client；本包的 package.json
  // 去掉了 dsh.client，所以无论 ui 开关如何，前端都不会出现任何界面。
  // 保留这个配置项，是为了将来需要时能一键恢复界面（见 README）。
  if (settings.ui === true) {
    // 目前无客户端代码；保留开关位，未来接回时在这里注册。
  }
}
