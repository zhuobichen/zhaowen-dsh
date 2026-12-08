/**
 * JEV（TypeSafe System One）客户端——**只做判断，不做生成**。
 *
 * 契约来自 WeFlow 的施工文档 + qchat-cli/scripts/jev-client.mjs 的实测实现：
 *   POST /v1/systemone  {model, state, questions} → {model, answers, usage}
 *
 * 三条要紧性质（照抄，不重新发明）：
 * 1. 一个 state 问一批问题，边际成本≈0；**state 才是开销大头**。
 *    所以用法是「一个 state → 一批判断」，不要每个问题单独调。
 * 2. choice 的 criteria 是对象 `{选项: 何时选它}`，选项集合就是 criteria 本身；
 *    少写一个选项，模型永远选不到它。
 * 3. 契约漂移的失效方式是「选错了但看起来正常」，所以每个 choice 都要过四道硬校验：
 *    键集相等 / 值在 [0,1] / 和 ≈1（容差 0.02）/ `choice` 必须是最可能的那个。
 */

export class JevError extends Error {}

/** choice 答案的四道硬校验。任何一条不过就抛，绝不"差不多就用"。 */
export const checkChoice = (answer, criteria) => {
  const probs = answer?.probabilities
  if (probs === null || typeof probs !== 'object') throw new JevError('choice 缺少 probabilities')

  const pk = Object.keys(probs).sort().join('|')
  const ck = Object.keys(criteria).sort().join('|')
  if (pk !== ck) throw new JevError('choice 的选项集与 criteria 不一致: ' + pk + ' vs ' + ck)

  let sum = 0
  let bestKey = ''
  let bestP = -1
  for (const [key, raw] of Object.entries(probs)) {
    const p = Number(raw)
    if (!Number.isFinite(p) || p < 0 || p > 1) throw new JevError('choice 概率越界: ' + key + '=' + raw)
    sum += p
    if (p > bestP) {
      bestP = p
      bestKey = key
    }
  }
  if (Math.abs(sum - 1) > 0.02) throw new JevError('choice 概率和不为 1: ' + sum.toFixed(3))
  if (answer?.choice !== bestKey) throw new JevError('choice 不是 argmax: ' + answer?.choice + ' vs ' + bestKey)

  return { choice: bestKey, probabilities: probs }
}

const readFileSyncViaImport = async (file) => {
  try {
    const fs = await import('node:fs')
    const text = fs.readFileSync(file, 'utf8')
    const m = /^JEV_API_KEY=(.+)$/m.exec(text)
    return m === null ? '' : m[1].trim()
  } catch {
    return ''
  }
}

/**
 * @param {{endpoint?: string, model?: string, key?: string, envFiles?: string[], timeoutMs?: number}} options
 */
export const createJev = (options = {}) => {
  const endpoint = options.endpoint || process.env.JEV_ENDPOINT || 'https://api.302ai.cn/typesafeai/v1/systemone'
  const model = options.model || process.env.JEV_MODEL || 'typesafe/jev-1.14-20261014'
  const timeoutMs = Number(options.timeoutMs) || 20_000
  const envFiles = Array.isArray(options.envFiles) ? options.envFiles : []

  /** key：环境变量优先，其次列出的 .env 文件（绝不打印）。 */
  const resolveKey = async () => {
    const fromEnv = typeof process.env.JEV_API_KEY === 'string' ? process.env.JEV_API_KEY.trim() : ''
    if (fromEnv !== '') return fromEnv
    for (const file of envFiles) {
      const found = await readFileSyncViaImport(file)
      if (found !== '') return found
    }
    return ''
  }

  let cachedKey = ''

  /**
   * 一次调用问一批问题。
   * @param {object} state 判断所依赖的上下文（越短越省，别塞整篇会话）
   * @param {Record<string, object>} questions 问题集：{name: {type:'choice', prompt, criteria}} 之类
   */
  const decide = async (state, questions) => {
    if (cachedKey === '') cachedKey = await resolveKey()
    if (cachedKey === '') throw new JevError('没有 JEV_API_KEY（环境变量或 .env 都没有）')

    const res = await fetch(endpoint, {
      method: 'POST',
      headers: { 'content-type': 'application/json', authorization: 'Bearer ' + cachedKey },
      body: JSON.stringify({ model, state, questions }),
      signal: AbortSignal.timeout(timeoutMs),
    })
    if (!res.ok) throw new JevError('JEV HTTP ' + res.status + ' ' + (await res.text().catch(() => '')).slice(0, 200))

    const body = await res.json()
    const answers = body?.answers
    if (answers === null || typeof answers !== 'object') throw new JevError('JEV 返回里没有 answers')

    // 每个 choice 都过硬校验，失败直接抛（调用方会退回启发式）
    const parsed = {}
    for (const [name, question] of Object.entries(questions)) {
      const answer = answers[name]
      if (question?.type === 'choice' && question?.criteria !== undefined) {
        parsed[name] = checkChoice(answer, question.criteria)
      } else {
        parsed[name] = answer
      }
    }
    return { model: body?.model ?? model, answers: parsed, usage: body?.usage }
  }

  return { decide, hasKey: async () => (await resolveKey()) !== '' }
}
