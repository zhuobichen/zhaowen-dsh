# dsh-session-workspace

把一个**已有会话迁移到另一个工作区**。DSH 没有这个功能，原因见下；本插件补上它。

## 为什么 DSH 自己做不到

工作区归属不是一张可改的登记表，而是由**三件事同时成立**决定的，任意一件不满足，会话就会「消失」：

| # | 事实 | 位置 | 不满足的后果 |
|---|---|---|---|
| ① | `header.cwd` 指向目标目录 | 会话日志**第一帧** | 旧工作区过滤掉它 |
| ② | 会话目录在 `projectKey(cwd)` 对应的 bucket 里 | `sessions/--<slug>--/<id>/` | 持久层判定 **corrupt session log**，整个会话读不出来 |
| ③ | id 在该工作区的 `sessionIds` 里 | `storages/workspace.json` | 目标工作区不显示它 |

`Workspace.insertSessionBefore` 只能在**同一个工作区内部**调顺序；`attachSession` 会校验
①且读的是启动时缓存的 header；`projectKey` 的目录规则由持久层在读取时反向校验②。
所以迁移 = 改① + 搬② + 登记③，缺一不可。

### 两个必须守住的格式约束

- **首帧必须恰好是一行 header**（`assertIndependentHeaderFrame`）。把 969 条事件压成一帧，
  日志会被判为 corrupt —— 会话从侧栏彻底消失。本插件只重写首帧，其余 531 帧原样透传。
- **会话目录名由 `projectKey(cwd)` 决定**（非 ASCII 转 `~XXXX`，分隔符合并为 `-`）。
  本插件按官方算法逐字节复刻，实测与实际 bucket 名一致。


## 用法

对 AI 说「把这个会话迁移到 D:\项目X」即可，AI 会调两个工具：

| 工具 | 作用 |
| --- | --- |
| `session_move_workspace` | 迁移。目标用 **`workspace`（工作区名字）** 或 `targetDir`（目录）；**默认只体检**（返回当前 cwd、目标目录、日志健康度），`apply: true` 才改写 |
| `session_workspace_list` | 不带参数 → 列出所有工作区（名字 / 目录 / 会话数）；给 `dir` → 按目录反查会话 |
| `session_repair_log` | 体检/修复单个会话的帧结构（单帧损坏 → 拆帧，内容不变） |
| `session_scan_logs` | 扫描全部会话日志，列出会被 DSH 静默跳过的；`repair: true` 顺手修 |

### 不用手打目录

迁移的目标写成**工作区名字**即可，插件自己去 `workspace.json` 里认：

```
session_move_workspace { sessionId, workspace: "个人" }
→ 「个人」识别为「个人管理」→ D:\总管
```

匹配顺序：精确标题/ID/路径 → 标题或路径前缀 → 标题或路径包含。
大小写、空格、`\` 与 `/` 的写法都不影响。**一旦有歧义就拒绝执行并列出候选**，
绝不猜——猜错的代价是把会话搬到别的地方。

### 侧栏里会话「莫名消失」先跑这个

```
session_scan_logs
```

它只走帧结构 + 解首帧，270 个会话约 0.9 秒。损坏的会话就是那些
「首帧不是一个 header 行」的——DSH 在 `listArtifacts` 里静默跳过它们，
所以侧栏看不见、也不报错。

诊断一句话：**首帧解压 >> 1 KB 就是被压成单帧了**。修复用
`session_repair_log`（或 `session_scan_logs { repair: true }` 批量修），内容逐字节不变，改前备份。

### 迁移做了什么

1. 定位会话文件（`$DSH_HOME/sessions/<bucket>/<id>/session.v4.jsonl.zstd`）
2. 逐帧解码（会话日志是**多帧拼接**的 zstd，一次 `zstdDecompressSync` 只给你第一帧）
3. 只改第一行 header 的 `cwd`，其余记录逐字节原样保留
4. **备份**原文件为 `session.v4.jsonl.zstd.bak-<时间戳>`
5. 清掉该会话的投影缓存（`storages/session_projcache/sessions/<id>.json`）
6. **回读校验**：重新解压确认 header.cwd 已是目标值

### 两条硬约束

- **必须重启 `dsh web`**：工作区索引在启动时建立，不重启侧栏不会重新分组。
- **运行中的会话拒绝迁移**：它的内存态会在下次追加时覆盖改写结果。先关掉它再迁移。

## 边界

- 只改工作区归属。会话里的历史对话、它写过的文件都不受影响。
- 目标目录必须已存在（插件不会替你建目录；建好后 DSH 首次使用时自动登记为工作区）。
- 迁移**不会**移动会话目录本身：文件仍在原 bucket 下，DSH 按 header 索引，不按所在目录。
- 原文件尾部若有半帧（进程被杀留下的残缺帧），改写时会丢弃——这正是持久层自己的崩溃恢复行为，体检结果会提前告诉你。

## 验证

```
node --test test/log-repair.test.mjs test/membership.test.mjs test/move.test.mjs
```

20 个用例：多帧解码、拒绝非法输入、dry-run 不写盘、改写只动 header、备份可用、
缓存失效、二次迁移为 no-op、按目录反查；以及单帧损坏的识别与拆帧修复
（内容逐字节不变、修复后首帧仍是一行 header）。

## 许可

MIT。`zstd.js` 改编自 `@deepseek-ai/dsh-session-persistence-jsonl/src/zstd.ts`（MIT, © DeepSeek）。
