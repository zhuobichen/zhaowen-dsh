/**
 * 落盘：状态（模式 / 派发台账 / 审批队列 / 监管通知）+ 追加式审计日志。
 *
 * 为什么不用 DSH 的 storage / storageDomain：那两个是给「有界面配置项」的东西用的，
 * 语义重。这里要的只是「进程重启后还记得派过哪些活」，一个 JSON + 一个 jsonl 足够，
 * 坏了也能直接 cat 出来看。
 *
 * 写盘策略：每次改完立刻同步写（文件只有几十 KB），临时文件 + rename，
 * 避免写到一半崩掉把台账弄成半截 JSON。
 */
import { appendFileSync, existsSync, mkdirSync, readFileSync, renameSync, writeFileSync } from 'node:fs'
import { homedir } from 'node:os'
import { dirname, join } from 'node:path'

export const PLUGIN_DIRNAME = 'dsh-one'

/**
 * 当前部署的 DSH_HOME。
 *
 * 优先环境变量（DSH 会给插件进程设）；没有就按本机实际布局猜，都不存在时退到 ~/.dsh。
 * 猜错的后果只是「第一次运行没有旧状态」，不会崩。
 */
export const dshHome = () => {
  const fromEnv = typeof process.env.DSH_HOME === 'string' ? process.env.DSH_HOME.trim() : ''
  if (fromEnv !== '') return fromEnv
  const candidates = [join('D:', 'github_project', 'ZhaoWen_GitHub维护', 'dsh', 'home'), join(homedir(), '.dsh')]
  for (const candidate of candidates) {
    try {
      if (existsSync(join(candidate, 'profiles'))) return candidate
    } catch {
      /* 下一个 */
    }
  }
  return join(homedir(), '.dsh')
}

export const pluginDir = (override) =>
  typeof override === 'string' && override.trim() !== '' ? override : join(dshHome(), 'plugins', PLUGIN_DIRNAME)

const MAX_DISPATCHES = 200
const MAX_APPROVALS = 100
const MAX_NOTICES = 100

const EMPTY = () => ({
  version: 1,
  /** 'one' = 一号模式（侧栏只留「一号」，其余会话进面板列表）| 'normal' = 普通 DSH */
  mode: 'one',
  /** 「一号」会话 id（找到/建出来之后记下来，省得每次按标题搜） */
  oneId: '',
  modeSetAt: 0,
  /** 派发台账：越新越靠前 */
  dispatches: [],
  /** 新建会话审批队列 */
  approvals: [],
  /** 监管通知（面板收件箱；也能可选地推给「一号」） */
  notices: [],
  /** 「一号」会话读回答的游标（seq） */
  chatSeq: 0,
  lastTickAt: 0,
})

const readJson = (file, fallback) => {
  try {
    if (!existsSync(file)) return fallback
    return JSON.parse(readFileSync(file, 'utf8'))
  } catch {
    return fallback
  }
}

const writeJsonAtomic = (file, value) => {
  mkdirSync(dirname(file), { recursive: true })
  const tmp = file + '.tmp-' + process.pid
  writeFileSync(tmp, JSON.stringify(value, null, 2) + '\n', 'utf8')
  renameSync(tmp, file)
}

/** 台账 id：短、好念、能手打（`3f2a`） */
export const shortId = () => Math.random().toString(36).slice(2, 6)

export const createStore = (dir) => {
  const stateFile = join(dir, 'state.json')
  const ledgerFile = join(dir, 'ledger.jsonl')

  let state = { ...EMPTY(), ...readJson(stateFile, {}) }
  for (const key of ['dispatches', 'approvals', 'notices']) {
    if (!Array.isArray(state[key])) state[key] = []
  }

  const save = () => {
    state.dispatches = state.dispatches.slice(0, MAX_DISPATCHES)
    state.approvals = state.approvals.slice(0, MAX_APPROVALS)
    state.notices = state.notices.slice(0, MAX_NOTICES)
    try {
      writeJsonAtomic(stateFile, state)
    } catch {
      /* 写盘失败只影响「记不记得」，不影响当前流程 */
    }
  }

  /** 读一个副本，防止调用方把内部对象改坏 */
  const read = () => JSON.parse(JSON.stringify(state))

  const patch = (mutate) => {
    const next = mutate(state)
    if (next !== undefined && next !== null && typeof next === 'object' && next !== state) state = next
    save()
    return read()
  }

  /** 审计日志：只追加（一个月也就几百行，不做保留期） */
  const ledger = (entry) => {
    try {
      mkdirSync(dir, { recursive: true })
      appendFileSync(ledgerFile, JSON.stringify({ at: new Date().toISOString(), ...entry }) + '\n', 'utf8')
    } catch {
      /* 审计写不上不影响业务 */
    }
  }

  const ledgerTail = (limit = 40) => {
    try {
      if (!existsSync(ledgerFile)) return []
      const lines = readFileSync(ledgerFile, 'utf8').split(/\r?\n/).filter(Boolean)
      const rows = []
      for (let i = lines.length - 1; i >= 0 && rows.length < limit; i -= 1) {
        try {
          rows.push(JSON.parse(lines[i]))
        } catch {
          /* 半截行跳过 */
        }
      }
      return rows.reverse()
    } catch {
      return []
    }
  }

  return { dir, stateFile, ledgerFile, read, patch, ledger, ledgerTail, save }
}
