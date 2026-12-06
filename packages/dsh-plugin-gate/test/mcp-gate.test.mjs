/**
 * 冒烟测试（假 ctx 跑 apply）：
 *   1. 三个元工具能注册（defineTool 必填项齐全）
 *   2. 特殊 server 默认被裁；标题规则命中的放出来
 *   3. approval:false（默认）时，模型自己 mcp_enable 直接生效，不走审批
 *   4. approval:true 时，拒绝→不注入、allowed-once→注入
 *   5. /gate mcp on 由人直接放行；maxEnabled 上限生效
 * 跑法：node test/mcp-gate.test.mjs
 */
import { mkdirSync, rmSync } from 'node:fs'
import { join } from 'node:path'

const TMP = join(import.meta.dirname, '.tmp-test-' + process.pid)
rmSync(TMP, { recursive: true, force: true })
mkdirSync(TMP, { recursive: true })
process.env.DSH_HOME = TMP

const { apply } = await import('../index.js')

const TOOLS = [
  'ops_bash', 'read', 'write',
  'mcp__pinky__phone_tap', 'mcp__pinky__phone_observe',
  'mcp__aram-mayhem__get_my_trend',
  'mcp__mathmodeling__audit_paper',
  'mcp__weflow__wechat_get_messages',
  'blender_rt_see', 'team_task_create',
  'ig5_profile', 'subagent_fork',
]
const SPECIAL = ['pinky', 'aram-mayhem', 'mathmodeling', 'blender', 'team_task', 'ig5', 'subagent_fork']
const RULES = [
  { title: ['手机管理'], enable: ['pinky'] },
  { title: ['数学建模'], enable: ['mathmodeling'] },
]

const visible = (filter, name) =>
  (filter?.allow === undefined || filter.allow.includes(name))
  && !(filter?.deny ?? []).includes(name)

const results = []
const check = (label, cond, extra = '') => {
  results.push([label, Boolean(cond)])
  if (!cond) console.log('FAIL:', label, extra)
}

function makeEnv() {
  const registered = []
  const restricts = []
  const handlers = new Map()
  const commands = []
  const prompts = []
  const state = { approval: undefined, calls: 0 }
  const registry = {
    schemas: () => TOOLS.map((name) => ({ name, description: '', parameters: {} })),
    register: (def) => { registered.push(def); return () => {} },
    restrict: (opts) => { restricts.push({ allow: opts?.allow, deny: opts?.deny }); return () => {} },
  }
  const ctx = {
    tools: registry,
    logger: { warn: () => {}, info: () => {} },
    get: (name) => (name === 'approval' ? state.approval : undefined),
    on: (event, fn) => { handlers.set(event, fn); return () => {} },
    effect: (fn) => { fn(); return () => {} },
    inject: (_s, fn) => fn({
      commands: { register: (def) => commands.push(def) },
      systemPrompt: { context: (section) => { prompts.push(section); return () => {} } },
    }),
  }
  const makeAgent = (id, title) => ({
    id,
    session: { id, events: [], snapshotEvents: () => [{ type: 'session/title', data: { title } }] },
    ctx: { tools: registry },
  })
  return { ctx, registry, registered, restricts, handlers, commands, state, makeAgent, prompts }
}

// ── 场景 A：默认 approval:false ──
{
  const env = makeEnv()
  apply(env.ctx, { special: SPECIAL, rules: RULES, maxEnabled: 2 })

  const names = env.registered.map((d) => d.name)
  check('注册三个元工具', ['mcp_list', 'mcp_enable', 'mcp_disable'].every((n) => names.includes(n)), names.join(','))

  // 常驻提示：不在目录里 ≠ 不存在
  const hint = env.prompts.find((p) => p.name === 'plugin-gate.mcp-hint')
  const hintText = hint ? hint.text() : ''
  check('注册了「按需能力」提示', Boolean(hint), JSON.stringify(env.prompts.map((p) => p.name)))
  check('提示里点名 mcp_list / mcp_enable',
    hintText.includes('mcp_list') && hintText.includes('mcp_enable'), hintText.slice(0, 80))

  // 规则命中
  const phone = env.makeAgent('a-phone', '手机管理')
  env.handlers.get('agent/created')({ agent: phone })
  let filter = env.restricts.at(-1)
  check('规则命中：手机管理放行 pinky', visible(filter, 'mcp__pinky__phone_tap'))
  check('规则命中：手机管理仍裁掉 aram', !visible(filter, 'mcp__aram-mayhem__get_my_trend'))
  check('off 模式不发 allow（避免裁掉 preset 工具）', filter?.allow === undefined, JSON.stringify(filter))

  // 普通会话：三个全裁
  const plain = env.makeAgent('a-plain', '随便一个会话')
  env.handlers.get('agent/created')({ agent: plain })
  filter = env.restricts.at(-1)
  check('普通会话裁掉三个特殊 server',
    !visible(filter, 'mcp__pinky__phone_tap')
    && !visible(filter, 'mcp__aram-mayhem__get_my_trend')
    && !visible(filter, 'mcp__mathmodeling__audit_paper'))
  check('普通会话保留原生与 weflow',
    visible(filter, 'ops_bash') && visible(filter, 'mcp__weflow__wechat_get_messages'))
  check('原生前缀也按需：普通会话裁掉 blender / team_task',
    !visible(filter, 'blender_rt_see') && !visible(filter, 'team_task_create'))
  check('精确名也按需：裁掉 subagent_fork、ig5 前缀',
    !visible(filter, 'subagent_fork') && !visible(filter, 'ig5_profile'))

  // 原生前缀也能被 Agent 自助注入
  const mediaAgent = env.makeAgent('a-media', '随便一个会话')
  env.handlers.get('agent/created')({ agent: mediaAgent })
  const enableTool = env.registered.find((d) => d.name === 'mcp_enable')
  const rb = await enableTool.execute({ server: 'blender' }, { agent: mediaAgent })
  check('原生前缀可被 mcp_enable 注入', rb.ok === true, JSON.stringify(rb))
  check('注入后 blender 不再被 deny', visible(env.restricts.at(-1), 'blender_rt_see'))
  check('同一次注入不影响 team_task', !visible(env.restricts.at(-1), 'team_task_create'))

  // 精确名能力：subagent_fork 单独一个工具，也能独立放行
  const revAgent = env.makeAgent('a-rev', '随便一个会话')
  env.handlers.get('agent/created')({ agent: revAgent })
  const ig5 = await enableTool.execute({ server: 'ig5' }, { agent: revAgent })
  check('ig5 前缀可注入', ig5.ok === true, JSON.stringify(ig5))
  check('注入 ig5 后 ig5_profile 可见', visible(env.restricts.at(-1), 'ig5_profile'))
  const fork = await enableTool.execute({ server: 'subagent_fork' }, { agent: revAgent })
  check('精确名 subagent_fork 可注入', fork.ok === true, JSON.stringify(fork))
  check('注入后 subagent_fork 可见', visible(env.restricts.at(-1), 'subagent_fork'))

  // 模型自助：不审批、直接生效
  const enable = env.registered.find((d) => d.name === 'mcp_enable')
  const r = await enable.execute({ server: 'aram-mayhem' }, { agent: plain })
  check('approval:false 时 mcp_enable 直接生效', r.ok === true, JSON.stringify(r))
  check('直接生效时不调用审批', env.state.calls === 0, String(env.state.calls))
  check('注入后 aram 不再被 deny', visible(env.restricts.at(-1), 'mcp__aram-mayhem__get_my_trend'))

  // 上限
  const second = await enable.execute({ server: 'pinky' }, { agent: plain })
  check('第二个 server 可注入', second.ok === true, JSON.stringify(second))
  const third = await enable.execute({ server: 'mathmodeling' }, { agent: plain })
  check('超过 maxEnabled 被拒', third.ok === false && /上限/.test(third.error ?? ''), JSON.stringify(third))

  // 人直接放行
  const cmdAgent = env.makeAgent('a-cmd', '普通会话')
  env.handlers.get('agent/created')({ agent: cmdAgent })
  const gate = env.commands.find((c) => c.name === 'gate')
  const out = gate.handler({ agent: cmdAgent, args: 'mcp on mathmodeling' })
  check('/gate mcp on 生效', out.kind === 'success', JSON.stringify(out))
  check('放行后 mathmodeling 不再被 deny', visible(env.restricts.at(-1), 'mcp__mathmodeling__audit_paper'))

  // 清单
  const listTool = env.registered.find((d) => d.name === 'mcp_list')
  const listing = await listTool.execute({}, { agent: plain })
  check('mcp_list 返回七个能力', listing.ok === true && listing.servers.length === 7, JSON.stringify(listing).slice(0, 200))
}

// ── 场景 B：显式 approval:true ──
{
  const env = makeEnv()
  let outcome = 'rejected'
  env.state.approval = { request: async () => { env.state.calls += 1; return outcome } }
  apply(env.ctx, { special: SPECIAL, rules: RULES, maxEnabled: 2, approval: true })
  const plain = env.makeAgent('b-plain', '普通会话')
  env.handlers.get('agent/created')({ agent: plain })
  const enable = env.registered.find((d) => d.name === 'mcp_enable')

  let r = await enable.execute({ server: 'aram-mayhem' }, { agent: plain })
  check('审批拒绝时不注入', r.ok === false && r.code === 'NOT_APPROVED', JSON.stringify(r))
  check('拒绝后 aram 仍被裁', !visible(env.restricts.at(-1), 'mcp__aram-mayhem__get_my_trend'))

  outcome = 'allowed-once'
  r = await enable.execute({ server: 'aram-mayhem' }, { agent: plain })
  check('审批通过后注入成功', r.ok === true, JSON.stringify(r))
  check('通过后 aram 不再被 deny', visible(env.restricts.at(-1), 'mcp__aram-mayhem__get_my_trend'))
  check('审批被调用', env.state.calls >= 2, String(env.state.calls))
}

const failed = results.filter(([, ok]) => !ok)
console.log(`\n${results.length - failed.length}/${results.length} 通过`)
process.exit(failed.length === 0 ? 0 : 1)
