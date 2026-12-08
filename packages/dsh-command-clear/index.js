/**
 * /clear —— 把当前会话的**模型上下文**整体替换成一句占位，不做摘要、不调模型。
 *
 * 原理：DSH 的模型历史由 session 的 surface 决定，而 `session.append` 支持
 * `surfaceOp: { op: 'replace', startSeq, endSeq }` —— compaction 引擎正是用
 * 同一个原语把一段历史 shadow 掉。区别在于：
 *   - /compact 会把这段交给模型摘要，再替换成摘要；
 *   - /clear 直接把整段替换成一条「（历史已清空）」，零模型调用、瞬间完成。
 *
 * 两个重要事实：
 *   1. UI 里的对话记录**不会消失**（transcript 读的是 append-origin 事件，
 *      替换副本是 model-only 的），所以清空后仍能回看历史；
 *   2. 系统提示（surface 头部的 system/message）**会被保留**，只清对话内容。
 */
import { CommandDefinitionId } from '@deepseek-ai/dsh-commands/brand'
import { createUserMessage } from '@deepseek-ai/dsh-llm'

export const name = 'command-clear'

export const inject = { commands: { required: true } }

const USAGE = '/clear 不接受参数（用法：直接发 /clear）'

const PLACEHOLDER = '（历史已清空）'

/**
 * 找出要替换的区间：从 surface 里第一个「非系统消息」到最后一个节点。
 * 跳过 system/message，是为了保住系统提示（每轮的规则都在那）。
 *
 * @param {object} session - 当前会话（invocation.agent.session）
 * @returns {{ nodes: number[], startIdx: number, start: number, end: number } | null}
 */
function rangeOf(session) {
  const nodes = Array.from(session?.surface?.nodes ?? [])
  if (nodes.length === 0) return null
  let startIdx = 0
  while (startIdx < nodes.length) {
    let event
    try {
      event = session.eventAt(nodes[startIdx])
    } catch {
      event = undefined
    }
    if (event !== undefined && event !== null && event.type === 'system/message') {
      startIdx += 1
      continue
    }
    break
  }
  if (startIdx >= nodes.length) return null
  return { nodes, startIdx, start: nodes[startIdx], end: nodes[nodes.length - 1] }
}

/**
 * 执行一次 /clear。
 * @param {object} invocation - 命令调用（rawInput / agent / signal）
 * @returns {{ kind: 'success'|'error', text: string, sourceEventSeq?: number }}
 */
function executeClear(invocation) {
  if (String(invocation?.rawInput ?? '').trim() !== '') {
    return { kind: 'error', text: USAGE }
  }

  const session = invocation?.agent?.session
  if (session === undefined || session === null) {
    return { kind: 'error', text: '拿不到当前会话，/clear 没有执行。' }
  }

  const range = rangeOf(session)
  if (range === null) {
    return { kind: 'success', text: '没有可清空的历史（上下文本来就是空的）。' }
  }

  const sourceSeqs = range.nodes.slice(range.startIdx)
  if (sourceSeqs.length === 0) {
    return { kind: 'success', text: '没有可清空的历史（上下文本来就是空的）。' }
  }

  try {
    // DSH 全链路按 `message.content` 的**块数组**和 `message.source.kind` 读取
    // （例如 dsh-api-session-controller 的 `event.data.source.kind`）。
    // content 传字符串或漏掉 source，会写出畸形事件，之后该会话投影时
    // 抛 "Cannot read properties of undefined (reading 'kind')" —— 历史都打不开。
    const message = createUserMessage({
      content: [{ type: 'text', text: PLACEHOLDER }],
      source: { kind: 'user' },
    })
    const event = session.append('user/message', message, {
      surfaceOp: { op: 'replace', startSeq: range.start, endSeq: range.end },
      sourceEventSeqs: sourceSeqs,
    })
    return {
      kind: 'success',
      text:
        '已清空 ' +
        sourceSeqs.length +
        ' 条历史：模型下一轮只看得到「' +
        PLACEHOLDER +
        '」。UI 里的对话记录仍在，可回看（清空的是模型上下文，不是前端记录）。',
      ...(event !== undefined && event !== null && typeof event.seq === 'number' ? { sourceEventSeq: event.seq } : {}),
    }
  } catch (error) {
    return { kind: 'error', text: '清空失败：' + String(error?.message ?? error) }
  }
}

export function apply(ctx) {
  const active = new Set()
  const handler = (invocation) => {
    const operation = Promise.resolve().then(() => executeClear(invocation))
    active.add(operation)
    const retire = () => {
      active.delete(operation)
    }
    operation.then(retire, retire)
    return operation
  }
  ctx.effect(function* () {
    yield async () => {
      await Promise.allSettled(active)
    }
    yield ctx.commands.register({
      definitionId: CommandDefinitionId('@zhuobichen/dsh-command-clear'),
      name: 'clear',
      description: '清空当前会话的模型上下文（历史替换成一句占位；UI 记录仍保留）',
      handler,
    })
  }, 'command-clear lifecycle')
}
