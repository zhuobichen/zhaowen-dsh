/**
 * 中文可用的分词（写索引与查索引共用同一套规则）。
 *
 * 为什么不用 FTS5 自带分词器：`unicode61` 把一整串汉字当一个 token。
 * 实测（Node 24 + node:sqlite）：
 *   文档「今天把会话检索插件做出来了」
 *   MATCH '会话检索' → 0 条；MATCH '今天把会话检索插件做出来了' → 1 条。
 * 也就是**子串检索完全失效**。公开基准 cjk-fts-bench 也印证：unicode61 在中文语料
 * nDCG@10 只有 0.008；免 C 扩展的实用方案是 bigram（二元组）+ 每个 CJK 串的首字。
 *
 * 所以：写入前把文本切成「单字 + 二元组 + 拉丁词」，空格分开存进 FTS 列；
 * 查询时用同样的规则切词，再 OR 起来交给 BM25 排序。
 * 好处：零扩展、零依赖、对中文子串与词组都成立；代价：索引略大（2~3 倍）。
 */

/** 只挡真正没有信息量的虚词二元组；其余都留着，靠 BM25 的自然频率把噪声压下去。 */
const STOP_BIGRAMS = new Set([
  '的是', '了的', '是的', '在了', '我们', '你们', '他们', '这个', '那个', '什么',
  '怎么', '然后', '因为', '所以', '如果', '但是', '已经', '现在', '需要', '可以',
  '一个', '一下', '这样', '那样', '这些', '那些', '或者', '而且', '并且', '其中',
  '关于', '对于', '通过', '一直', '还是', '只是', '不过', '一样', '知道', '觉得',
  '应该', '可能', '其实', '真的', '就是', '不是', '没有', '自己', '时候', '问题',
])

const CJK = /[\u3400-\u4dbf\u4e00-\u9fff]/
const SEPARATOR = /[\s，。；：、!?！？（）()[\]{}"'“”‘’·~—\-_/\\|,+*=&%$#@^<>]+/
const LATIN_RUN = /[A-Za-z0-9][A-Za-z0-9_.+-]*/g

/**
 * 切词。返回去重前的 token 序列（调用方按需去重）。
 * - 拉丁/数字：整词小写（长度 ≥2）
 * - 汉字串：每个二元组 + 串首字（首字让单字查询也有命中，基准里这一条增益最稳）
 */
export const tokenize = (text, { limit = 4000 } = {}) => {
  const value = String(text ?? '')
  if (value === '') return []
  const out = []

  for (const segment of value.split(SEPARATOR)) {
    if (segment === '') continue

    if (CJK.test(segment)) {
      // 混排段（PPT制作 / weflow_主linux）里先把拉丁词单独拎出来
      for (const match of segment.matchAll(LATIN_RUN)) {
        const word = match[0].toLowerCase()
        if (word.length >= 2 && word.length <= 32) out.push(word)
      }

      // 把连续的汉字切成"字串"再出二元组；夹在中间的拉丁词会自然断开
      let run = ''
      const flush = () => {
        if (run === '') return
        if (run.length === 1) out.push(run)
        else {
          out.push(run[0])
          for (let i = 0; i + 1 < run.length; i += 1) {
            const pair = run.slice(i, i + 2)
            if (STOP_BIGRAMS.has(pair)) continue
            out.push(pair)
          }
        }
        run = ''
      }
      for (const ch of segment) {
        if (CJK.test(ch)) run += ch
        else {
          flush()
          if (ch.length === 1 && /[A-Za-z0-9]/.test(ch)) {
            // 拉丁字母散落在中文里（如 `dsh 插件`）：等下一段整词处理，这里跳过单字
          }
        }
      }
      flush()

      if (segment.length >= 2 && segment.length <= 8 && CJK.test(segment[0])) out.push(segment)
    } else {
      const word = segment.toLowerCase()
      if (word.length >= 2 && word.length <= 32) out.push(word)
    }

    if (out.length >= limit) break
  }

  return out
}

/** 写索引用：去重后拼成空格分隔的 token 串（FTS5 的 unicode61 会按空格切开） */
export const indexTokens = (text) => {
  const seen = new Set()
  const parts = []
  for (const token of tokenize(text)) {
    if (seen.has(token)) continue
    seen.add(token)
    parts.push(token)
  }
  return parts.join(' ')
}

/**
 * 查询用：token 列表（去重，保持原序）。
 *
 * **关键取舍**：索引里同时存了单字（为了"一个字也能搜"）和二元组。
 * 但查询「会话检索插件」时，如果单字和二元组一起 OR，「会」「检」这种高频字
 * 会把真正的短语命中稀释掉——实测首位命中的是一段毫不相关的聊天列表，只因为有个「会」。
 * 所以：查询里只要有**二元组/整词**，就丢掉单字；整个查询只有一个字时才用它。
 */
export const queryTokens = (query) => {
  const literal = String(query ?? '').trim()
  const seen = new Set()
  const long = []
  const single = []
  for (const token of tokenize(literal, { limit: 64 })) {
    if (seen.has(token)) continue
    seen.add(token)
    if (Array.from(token).length >= 2) long.push(token)
    else single.push(token)
  }
  return { tokens: long.length > 0 ? long : single, literal, droppedSingles: long.length > 0 ? single.length : 0 }
}

/** 片段：在原文里找最早命中，向两侧各扩 window 个字，命中处用 «» 包起来。 */
export const makeSnippet = (text, tokens, window = 70) => {
  const raw = String(text ?? '').replace(/\s+/g, ' ').trim()
  if (raw === '') return ''

  // 先找整句；再按 token 长度从长到短找（长词/短语比单字更有信息量，
  // 单字命中会把「会」「定」这种字标亮，看起来像噪音）
  // 按 token 长度从长到短找（长词/短语比单字更有信息量；
  // 单字命中会把「会」「定」这种字标亮，看起来像噪音）
  let best = -1
  let hit = ''
  const ordered = [...tokens].sort((a, b) => b.length - a.length)
  for (const token of ordered) {
    const at = raw.indexOf(token)
    if (at >= 0 && (best < 0 || at < best)) {
      best = at
      hit = token
    }
  }
  if (best < 0) return raw.length > window * 2 ? raw.slice(0, window * 2) + '…' : raw

  return windowOf(raw, best, hit.length, window)
}

/** 从 raw 的 at 处截一段带 «» 的窗口。 */
const windowOf = (raw, at, length, window) => {
  const start = Math.max(0, at - window)
  const end = Math.min(raw.length, at + length + window)
  const marked = raw.slice(0, at) + '«' + raw.slice(at, at + length) + '»' + raw.slice(at + length)
  const shift = 3
  const cut = marked.slice(start, Math.min(marked.length, end + shift))
  return (start > 0 ? '…' : '') + cut + (end < raw.length ? '…' : '')
}
