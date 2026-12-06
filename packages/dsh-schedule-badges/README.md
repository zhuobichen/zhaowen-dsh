# 自动化任务徽章（dsh-schedule-badges）

DSH 自带的「自动化任务」列表每行只有 **标题 / 频率 / 下次时间**；
想知道这条任务投给哪个会话、落在哪个工作区、**有没有错过**，都得点进详情。

本插件在列表每行补三样东西（都只是往官方 DOM 里插元素，不改官方 UI 一行代码）：

```
GitHub 日报   每天 21:00 · 下次 12月4日 21:00
              ( github-ops · 会话标题 )  ⚠ 错过 11-29 20:00 · 11-30 03:24 补投（停机 7小时24分）  [补跑]
```

| 元素 | 含义 |
|---|---|
| 投递目标徽章 | `工作区 · 会话`。`kind: session` 投给已有会话；`new_once` = 首次投递才建会话、之后复用（虚线边）；`new` = 每次开新会话 |
| 关联徽章（点线） | `受 involvedSessionIds 牵连的会话`——DSH 靠它画会话旁的 ⏰，**和投递目标不是一回事**，所以分两个徽章画 |
| 错过徽章 | 三种：`catchup`（停机错过、开机补投）/ `late`（宿主一直活着但投晚了）/ `overdue`（到点还没投）；都不满足但历史上有错过时，退成一枚淡的 `历史错过 N 次` |
| 补跑按钮 | 现在投一次，**不改变原计划的下次时间**；和模型工具 `schedule_run` 是同一个动作。只在有错过记录的行上出现（没误过点的任务用详情页的「立即执行」就够） |

## 「错过」怎么判（重点）

先澄清 DSH 的真实行为：**宿主进程不在跑，任务就不会跑**。下次启动时，
DSH 只补投**最近的那一次**（`resolveRecurringOccurrence` 取“到期时刻之前最近的 occurrence”），
更早的错过直接被跳过、不留痕。所以：

- 不能看「下次计划时间是不是过去了」来判断（那个字段在启动后立刻被推进到未来，看起来一切正常）；
- 只能看**投递回执**：`receipt.scheduledAt`（本该什么时候投）vs `receipt.deliveredAt`（实际什么时候投），
  差值 `lateMs` 就是晚了多久。

判据（`missed.js`，纯函数，17 条用例）：

| kind | 条件 | 文案 |
|---|---|---|
| `catchup` | 计划时间早于**本次进程启动** 30 秒以上，且投递落在 `[启动前 30 秒, 启动后 20 分钟]` 这个窄窗里 | `错过 11-29 20:00 · 11-30 03:24 补投（停机 7小时24分）` |
| `late` | 晚于计划 3 分钟以上，但不满足 catchup | `晚 1小时8分 · 计划 11-29 20:00 → 21:08 送达` |
| `overdue` | 任务 active、已过点 2 分钟、没在跑、也不在 60 秒最小间隔内 | `到点未投 · 12-07 00:00（已等 12分）` |

`catchup` 的两条都必须是硬证据：任务在进程起来**之前**就到点了，且进程一起来就把它投了。
只满足前半句不够——上周停机补投的那一次，在今天的进程里同样满足前半句，
所以必须加上「投递也发生在本次启动前后」这条，否则旧事件会被贴上「停机」标签冒充新的。

刻意不做的事：`late` **不写「停机」**。宿主一直活着时也会晚到（会话忙、投递失败重试），
把原因写死成“你关机了”就是骗人；界面上的 tooltip 会补一句推断提示，让读数的人自己判断。

启动时刻用 `process.uptime()` 反推，不用模块加载时刻——插件可能被热重载，模块时刻会被刷新。

## AI 侧：两个工具

| 工具 | 作用 |
|---|---|
| `schedule_run` | 立即补跑一次（id 或标题定位，同名多条返回候选）。和网页上那颗「补跑」按钮走同一个 `runTask` |
| `schedule_missed` | 列出最近错过 / 晚到 / 到点未投的任务，带计划时间、实际投递时间、晚了多久 |

这样「人按按钮」和「AI 按工具」是同一件事，不是两套逻辑。

## 主机路由

| 路由 | 作用 |
|---|---|
| `GET  /dsh-schedule-badges/map` | 每条任务：投递目标（id 已翻成会话名/工作区名）+ 错过判定 + 补跑可用性 |
| `POST /dsh-schedule-badges/run` | `{id}` → 补跑一次。`schedule_not_found` / `schedule_execution_pending` 会如实回 404/409 |
| `POST /dsh-schedule-badges/retarget` | 改投递目标（只改 target，不动 rrule/提示词/状态） |
| `POST /dsh-schedule-badges/beacon` | 浏览器半边自检流水（`beacon.jsonl`） |

## 实现要点

- **纯装饰**：不替换、不 shadow 官方 UI 的任何 slot。关掉插件即恢复原样。
- **行 → 任务 id** 从行内元数据 span 的 `id="<detailId>-metadata-<schedule-id>"` 取，不再靠标题匹配；标题只作兜底。
- 行的定位靠 CSS module 哈希类名的**稳定后缀**（`_row` / `_rowTitle` / `_rowSummary`），
  并且只装饰 `[data-global-panel]` 祖先下的行——即只作用于「自动化任务」这个全局面板。
- React 重渲染会重建行：MutationObserver + 10s 定时刷新持续补；每行用 `data-sb` 内容签名避免重复插。
- 补跑按钮是 `role="button"` 的 `<span>`（行本身已经是 `<button>`，嵌套按钮不合法），
  点击时 `stopPropagation`，否则会顺带打开详情面板。
- 徽章文案在**主机侧**统一生成（`missed.js` 的 `describeMissText`），列表与工具输出用同一套措辞。

## 文件

| 文件 | 作用 |
|---|---|
| `missed.js` | 错过判定与文案（纯函数，可单测） |
| `index.js` | 主机半边：`/map`、`/run`、`/retarget`、`/beacon`，以及 `schedule_run` / `schedule_missed` 两个工具 |
| `client.js` | 浏览器半边：读 `/map` → 装饰行（徽章 + 错过 + 补跑按钮） |
| `cordis.patch.yml` | 插入 loader 行 |
| `test/missed.test.mjs` | 17 条用例，`TZ=Asia/Shanghai node --test test/missed.test.mjs` |
