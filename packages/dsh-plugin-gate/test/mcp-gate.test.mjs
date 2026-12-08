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

const { apply, estimateTokens } = await import('../index.js')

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

function makeEnv(initialTools = TOOLS) {
  const registered = []
  const restricts = []
  const handlers = new Map()
  const commands = []
  const prompts = []
  const liveAgents = []
  const state = { approval: undefined, calls: 0 }
  let current = [...initialTools]
  const registry = {
    schemas: () => current.map((name) => ({ name, description: '', parameters: {} })),
    register: (def) => { registered.push(def); return () => {} },
    restrict: (opts) => { restricts.push({ allow: opts?.allow, deny: opts?.deny }); return () => {} },
  }
  /** 模拟 MCP client 异步注册上来一批工具，并发出 tools/change。 */
  const addTools = (names) => {
    current = [...current, ...names]
    handlers.get('tools/change')?.()
  }
  const ctx = {
    tools: registry,
    logger: { warn: () => {}, info: () => {} },
    get: (name) => {
      if (name === 'approval') return state.approval
      if (name === 'agents') return { list: () => [...liveAgents] }
      return undefined
    },
    on: (event, fn) => { handlers.set(event, fn); return () => {} },
    effect: (fn) => { fn(); return () => {} },
    inject: (_s, fn) => fn({
      commands: { register: (def) => commands.push(def) },
      systemPrompt: { context: (section) => { prompts.push(section); return () => {} } },
    }),
  }
  // 会话标题的读取契约（2026-12-06 性能改造后）：
  //   computeTitle 先按 seq 回看末尾 TITLE_LOOKBACK 条 eventAt，命中就返回；
  //   只在找不到时才问 sessionTitle 服务。不再回退 snapshotEvents()。
  // 所以假 session 必须暴露 seq + eventAt，否则测的是已经不存在的旧路径
  // （之前这里只给 snapshotEvents，导致「规则命中」用例假失败）。
  // 第三个参数 cwd 用来测「按工作目录放行」。
  const makeAgent = (id, title, cwd) => {
    const events = [{ type: 'session/title', data: { title } }]
    return {
      id,
      session: {
        id,
        events,
        seq: events.length,
        eventAt: (seq) => events[seq],
        snapshotEvents: () => events,
        ...(cwd === undefined ? {} : { meta: { cwd } }),
      },
      ctx: { tools: registry },
    }
  }
  return { ctx, registry, registered, restricts, handlers, commands, state, makeAgent, prompts, liveAgents, addTools }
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

// ── 场景 C：MCP 工具晚于 agent/created 注册（2026-12-07 回归）──
//
// 现场：DSH 里 MCP client 是异步注册工具的，往往晚于 agent/created。
// 那一刻目录里还没有这些工具，sync() 判 blocked.size === 0 直接 release，
// agent 因此不在 applied 里；等 251 个工具真注册上来时，tools/change 只遍历
// applied.keys()，没人重算 → 工具整批漏进目录（实测 162 → 413）。
{
  const env = makeEnv(['ops_bash', 'read', 'write'])
  apply(env.ctx, { special: ['late-mcp'] })
  const agent = env.makeAgent('c-late', '普通会话')
  env.liveAgents.push(agent)
  env.handlers.get('agent/created')({ agent })

  check('晚注册：目录里还没有它的工具时不施加限制', env.restricts.length === 0, JSON.stringify(env.restricts))

  // MCP client 异步注册上来
  env.addTools(['mcp__late-mcp__do_thing', 'mcp__late-mcp__do_other'])
  // tools/change 走 queueMicrotask，等一个 tick 让它跑完
  await new Promise((resolve) => setTimeout(resolve, 0))

  const last = env.restricts.at(-1)
  check('晚注册：tools/change 后补算并施加限制', last !== undefined, 'restricts 仍为空——又漏网了')
  check('晚注册：后注册的工具被 deny', last !== undefined && !visible(last, 'mcp__late-mcp__do_thing'),
    JSON.stringify(last))
  check('晚注册：原生工具不受影响', last !== undefined && visible(last, 'ops_bash'), JSON.stringify(last))
  check('晚注册：没有误用 allow 白名单', last?.allow === undefined, JSON.stringify(last))
}

// ── 场景 D：按会话工作目录放行（2026-12-08 新增）──
//
// 为什么需要：有些「场景」是 workspace 而不是会话标题——比如「个人管理」
// 就是 D:\总管 这个工作区。按标题匹配永远命中不了。
// 这里保留 aram 始终被裁，用来区分「规则生效」和「干脆没施加限制」。
{
  const env = makeEnv()
  apply(env.ctx, {
    special: ['pinky', 'aram-mayhem'],
    rules: [{ cwd: ['D:\\总管'], enable: ['pinky'] }],
  })

  const mk = (id, cwd) => {
    const a = env.makeAgent(id, '随便一个会话', cwd)
    env.handlers.get('agent/created')({ agent: a })
    return env.restricts.at(-1)
  }

  let f = mk('d-in', 'D:\\总管')
  check('cwd 规则：D:\\总管 放行 pinky', visible(f, 'mcp__pinky__phone_tap'), JSON.stringify(f))
  check('cwd 规则：D:\\总管 仍裁 aram', !visible(f, 'mcp__aram-mayhem__get_my_trend'), JSON.stringify(f))

  f = mk('d-sub', 'D:\\总管\\子目录')
  check('cwd 规则：子目录也放行', visible(f, 'mcp__pinky__phone_tap'), JSON.stringify(f))

  f = mk('d-out', 'E:\\CodeProject\\别的')
  check('cwd 规则：其他工作区不放行', !visible(f, 'mcp__pinky__phone_tap'), JSON.stringify(f))

  f = mk('d-slash', 'd:/总管')
  check('cwd 规则：大小写与正反斜杠不敏感', visible(f, 'mcp__pinky__phone_tap'), JSON.stringify(f))

  f = mk('d-none', undefined)
  check('cwd 规则：没有 cwd 时不误放行', !visible(f, 'mcp__pinky__phone_tap'), JSON.stringify(f))
}

// ── 场景 E：token 估算要认中文（2026-12-08）──
//
// 旧实现是 `JSON.stringify(t).length / 3.3`。JS 不转义非 ASCII，一个汉字只算
// 1 字符，于是中文多的 schema 被系统性低估（实测腾讯文档 251 个工具 -19.9%）。
{
  const asciiOnly = [{ name: 'a', description: 'abcdefghijklmnopqrstuvwxyz', parameters: {} }]
  const cjkHeavy = [{ name: 'a', description: '中文描述测试用例内容', parameters: {} }]

  const eAscii = estimateTokens(asciiOnly)
  const eCjk = estimateTokens(cjkHeavy)
  const oldCjk = Math.round(JSON.stringify(cjkHeavy).length / 3.3)

  check('估算：中文描述确实比旧算法估得高', eCjk > oldCjk, `new=${eCjk} old=${oldCjk}`)
  // 同样字符数的中文应显著贵于英文。注意别拿太短的比：JSON 骨架（name/parameters）
  // 的 ASCII 会把差异摊薄，10 个字只差 1.24 倍，100 个字才显出真实比例。
  const ascii100 = [{ name: 'a', description: 'x'.repeat(100), parameters: {} }]
  const cjk100 = [{ name: 'a', description: '汉'.repeat(100), parameters: {} }]
  const ratio = estimateTokens(cjk100) / estimateTokens(ascii100)
  check('估算：等量中文比英文贵约 2 倍', ratio > 1.8,
    `cjk=${estimateTokens(cjk100)} ascii=${estimateTokens(ascii100)} ratio=${ratio.toFixed(2)}`)
  check('估算：空列表为 0', estimateTokens([]) === 0)
}

const failed = results.filter(([, ok]) => !ok)
console.log(`\n${results.length - failed.length}/${results.length} 通过`)
process.exit(failed.length === 0 ? 0 : 1)
