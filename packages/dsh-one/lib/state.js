/**
 * dsh-one · 状态与审计落盘。
 *
 * 两个文件都在插件数据目录（默认 $DSH_HOME/plugins/dsh-one）：
 *   state.json   —— 模式 / 一号会话 id / 派发台账 / 审批 / 通知（整体覆盖写，临时文件 + rename）
 *   ledger.jsonl —— 审计流水（只追加，一行一条 JSON）
 */
import { randomBytes } from 'node:crypto'
import { appendFileSync, existsSync, mkdirSync, readFileSync, renameSync, writeFileSync } from 'node:fs'
import { homedir } from 'node:os'
import { join } from 'node:path'

/** 默认状态：状态文件缺失或字段不全时兜底。 */
const defaultState = () => ({
  /** 'one' = 只留一号，其余会话在面板列表里；'normal' = 普通 DSH */
  mode: 'one',
  /** 最近一次切换模式的时间（0 = 从没切过，启动时用配置里的起始模式） */
  modeSetAt: 0,
  /** 「一号」会话 id */
  oneId: '',
  /** 派发台账（新的在前） */
  dispatches: [],
  /** 开新会话的审批申请（新的在前） */
  approvals: [],
  /** 给面板看的通知（新的在前） */
  notices: [],
  /** 监管循环最近一次心跳 */
  lastTickAt: 0,
})

/**
 * 插件数据目录：config.dir 非空就用它；否则 $DSH_HOME/plugins/dsh-one。
 * @param {string} [dir] - 配置里的 dir
 * @returns {string}
 */
export function pluginDir(dir) {
  const wanted = typeof dir === 'string' ? dir.trim() : ''
  if (wanted !== '') return wanted
  const env = typeof process.env.DSH_HOME === 'string' ? process.env.DSH_HOME.trim() : ''
  const home = env !== '' ? env : join(homedir(), '.dsh')
  return join(home, 'plugins', 'dsh-one')
}

/**
 * 台账 / 审批用的短 id（8 位 base36，够一天几十条不撞）。
 * @returns {string}
 */
export function shortId() {
  const value = randomBytes(4).readUInt32BE(0)
  const text = value.toString(36)
  return text.length >= 8 ? text.slice(-8) : text.padStart(8, '0')
}

/**
 * 建一个状态仓库。
 * @param {string} dir - 数据目录（不存在会自动建）
 * @returns {{ dir: string, read: () => object, patch: (mutate: (state: object) => void) => void, ledger: (entry: object) => void, ledgerTail: (n?: number) => object[] }}
 */
export function createStore(dir) {
  const root = String(dir)
  mkdirSync(root, { recursive: true })

  const stateFile = join(root, 'state.json')
  const ledgerFile = join(root, 'ledger.jsonl')

  const load = () => {
    const base = defaultState()
    try {
      if (!existsSync(stateFile)) return base
      const parsed = JSON.parse(readFileSync(stateFile, 'utf8'))
      if (parsed === null || typeof parsed !== 'object' || Array.isArray(parsed)) return base
      const merged = { ...base, ...parsed }
      for (const key of ['dispatches', 'approvals', 'notices']) {
        if (!Array.isArray(merged[key])) merged[key] = []
      }
      if (typeof merged.mode !== 'string') merged.mode = 'one'
      if (typeof merged.oneId !== 'string') merged.oneId = ''
      return merged
    } catch {
      // 坏了就当空状态起步：下次 patch 会覆盖写回
      return base
    }
  }

  let state = load()

  const save = () => {
    try {
      const tmp = stateFile + '.tmp'
      writeFileSync(tmp, JSON.stringify(state, null, 2) + '\n', 'utf8')
      renameSync(tmp, stateFile)
    } catch {
      /* 落盘失败只影响下次启动的初始状态 */
    }
  }

  return {
    dir: root,
    /** 当前状态（活引用；调用方只读，改状态一律走 patch） */
    read() {
      return state
    },
    /** 修改状态并立刻落盘。mutate 里直接改传入的对象。 */
    patch(mutate) {
      if (typeof mutate === 'function') mutate(state)
      save()
    },
    /** 追加一条审计流水（自动补 ISO 时间戳 at）。 */
    ledger(entry) {
      try {
        const row = { at: new Date().toISOString(), ...entry }
        appendFileSync(ledgerFile, JSON.stringify(row) + '\n', 'utf8')
      } catch {
        /* 审计写不上不影响主流程 */
      }
    },
    /** 最近 n 条审计流水（旧 → 新）。 */
    ledgerTail(n = 20) {
      try {
        if (!existsSync(ledgerFile)) return []
        const lines = readFileSync(ledgerFile, 'utf8').split('\n').filter((line) => line.trim() !== '')
        const rows = []
        for (const line of lines.slice(-Math.max(1, Number(n) || 20))) {
          try {
            rows.push(JSON.parse(line))
          } catch {
            /* 坏行跳过 */
          }
        }
        return rows
      } catch {
        return []
      }
    },
  }
}
