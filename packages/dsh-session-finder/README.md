# 会话检索器（dsh-session-finder）

会话太多（这台机器 300+ 条），想找"某件事在哪条会话里聊过"，只能挨条点开。
这个插件把**所有会话的对话内容建成一个本地索引**，用一句人话就能定位到「哪条会话、第几轮、命中片段」。

## 为什么不用 DSH 自带的 event 检索

DSH 的 `session-query-sqlite` 用 FTS5 + `unicode61`。`unicode61` 把**一整串汉字当一个 token**，
实测（Node 24 + node:sqlite，本机）：

```
文档：今天把会话检索插件做出来了
MATCH '会话检索'              → 0 条
MATCH '今天把会话检索插件做出来了' → 1 条
```

子串检索完全失效；公开基准 [cjk-fts-bench](https://github.com/Ray0907/cjk-fts-bench) 同样结论：
unicode61 在中文语料 nDCG@10 ≈ 0.008。而且本机当时**没有任何已建好的索引文件**。

## 怎么做的

```
会话日志 ──(sessionQuery / sessionController，只读)──> 抽 user/assistant/tool 文本
        ──> 分词：汉字二元组 + 每个汉字串首字 + 拉丁词（lib/tokenize.js）
        ──> SQLite FTS5（storages/session-finder.sqlite，可随时删除重建）
查询 ──> JEV 判意图（话题 / 原句 / 工具 / 时间窗口）+ 范围 ──> 查询计划
     ──> FTS5 MATCH（OR；「原句」意图改 AND）──> BM25 × 时间衰减 ──> 按会话分组 + 片段
```

- **分词**：汉字切二元组，兼顾子串与词组；每个汉字串再补首字，让单字查询也能命中
  （基准里这条增益最稳）。拉丁/数字整词小写。零扩展、零依赖。
- **意图**：JEV 一次调用判三件事——意图（`topic`/`exact`/`tool`/`time`）、是否含工具调用、
  时间窗口（`any`/`week`/`month`/`quarter`）。判不出来（没 key / 超时 / 四道校验不过）
  退回启发式规则，**检索不会因为模型不可用而失效**。
- **排序**：BM25 相关度 × 时间衰减（半衰期默认 45 天，可调）；同一条会话内聚合成一个分数。
- **工具结果不进索引**（体积大、噪声多），只索引工具名与参数前 400 字——够回答
  「哪条会话改过这个文件」。

## 用

- UI：**侧栏面板列表**里的一项「检索」（在 IG5 逆向工作台下面）：搜索框 + 意图行 +
  最近检索胶囊 + 结果卡片（会话 → 命中轮次 → 片段），点标题或「打开」进会话。
  **不放**进会话上方的「对话 / 轨迹」标签行——那里是单个会话的视图，检索是全局面板。
- Agent 工具：`session_find({ query, limit? })`——返回同样的结果，便于派活的 agent 自己先查。
- HTTP：`GET /dsh-session-finder/search?q=…&limit=12`、`GET /status`、`POST /reindex`、`POST /tick`。

## 配置

| 键 | 默认 | 说明 |
|---|---|---|
| `sources.user/assistant/tool` | 全 `true` | 索引哪些来源 |
| `indexBatch` / `indexBudgetMs` | 2 / 2500 | 每 tick 最多补几条会话、最多花多少毫秒（后台慢慢补，不抢 CPU） |
| `tickMs` | 15000 | 建索引节奏 |
| `jev` | `true` | 关掉只用启发式意图 |
| `recencyHalfLifeDays` | 45 | 时间衰减半衰期；0 = 不衰减 |
| `dbPath` | `$DSH_HOME/storages/session-finder.sqlite` | 索引位置（派生物，可删） |

JEV key：环境变量 `JEV_API_KEY`，或 `qchat-cli/.env`（默认去那里找，与 `scripts/jev-client.mjs` 同一份契约）。

## 已知限制

- 点「打开」只到**会话级**：DSH 没有"跳转到第 N 轮"的客户端接口，所以不做伪高亮。
- 只索引会话日志里**已存在**的内容；正在进行的会话要等它落盘后（或 live 快照那次读到了）才进索引。
- 索引大小约为原始文本的 2~3 倍（二元组换来中文可检索，值得）；删除索引文件即可重建。
- 语义近似（换个词也能找到）**还没有**：目前是关键词 + 意图路由。这是**有意留的口子**，不是漏做。
- **为什么不在 JEV 上凑语义**（实测，2026-12-06，别重复踩）：
  - JEV 只有 `choice` / `score` / `noul` 三种问题类型，**没有自由文本输出** → 不能让它"把「会话记忆」改写成检索词"；
  - 让它对 6 条候选摘录逐个 `noul` 打分做重排：`0.53 / 0.54 / 0.56 / 0.51 / 0.54 / 0.53`，
    全挤在 0.51~0.56，**没有分辨力**；按它重排会把原本正确的首位挤掉。
    这与 weflow `docs/JEV应用施工文档.md` 记录的实测一致（候选全落 0.50~0.51、排序不成立）。
    所以重排默认关，只留 `?rerank=1` 做对比；
  - JEV 在检索里**唯一被验证有效的用法**是查询词筛选（每个候选词一个 `noul`）：它能稳定留下
    `会话/检索/插件`、否掉 `索插/是怎` 这类 n-gram 碎片。
- **真要做语义**，需要的是嵌入向量，不是 JEV：先把 **355 条会话级摘要**嵌成向量（≈7 万 token，
  几乎免费），做粗召回，再与现有轮级 FTS 用 RRF 融合；**不要**去嵌 64,673 轮（≈3000 万 token）。
  嵌入来源二选一：本机 Ollama（bge-m3，离线免费，需装服务）或厂商 embeddings API（MiniMax `embo-01`，零依赖按量付费）。
  别引入 qchat-cli 的代码——那是 QQ 机器人项目，跟本插件无关。

## 参考的实现

- [dsh-session-search](https://github.com/Augl-l/dsh-session-search)：同为 DSH 插件，消息级 FTS5 + 跳转高亮 + 增量索引，架构上最好的对照。
- [cjk-fts-bench](https://github.com/Ray0907/cjk-fts-bench)：11 种 FTS5 中文分词方案的实测对比（本文分词策略的依据）。
- [seCall](https://toolhunter.cc/tools/secall) / [claude-mem](https://www.paperclipped.de/en/blog/claude-mem-persistent-memory-ai-coding-agents)：BM25 + 时间衰减 + 可选向量的混合检索思路。
- [Recall](https://clawdbytes.com/article/2026-06-03-recall-local-search-across-your-cursorclaude-codecodex-chat-history)：只读源 + 可丢弃索引 + MCP 暴露给 agent 的形态。
