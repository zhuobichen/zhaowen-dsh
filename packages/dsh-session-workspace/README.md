# dsh-session-workspace

把一个**已有会话迁移到另一个工作区**。DSH 没有这个功能，原因见下；本插件补上它。

## 为什么 DSH 自己做不到

工作区归属不是一张可改的登记表，而是**由会话存储头里的 `cwd` 派生**：

```
侧栏分组 = workspace.json 的 sessionIds
         ∩ 该会话 header.cwd == 工作区路径（启动时建立的索引）
         − 已归档
```

`Workspace.insertSessionBefore` 只能在**同一个工作区内部**调顺序，`attachSession` 会校验
`header.cwd` 与工作区路径一致，不一致直接拒绝。所以迁移只能是**改写存储头的 cwd**。

## 用法

对 AI 说「把这个会话迁移到 D:\项目X」即可，AI 会调两个工具：

| 工具 | 作用 |
| --- | --- |
| `session_move_workspace` | 迁移。**默认只体检**（返回当前 cwd、目标目录、能否迁移），`apply: true` 才改写 |
| `session_workspace_list` | 按目录反查：这个工作区下现在有哪些会话 |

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

`node --test test/move.test.mjs`：6 个用例覆盖多帧解码、拒绝非法输入、dry-run 不写盘、
改写只动 header、备份可用、缓存失效、二次迁移为 no-op、按目录反查。

## 许可

MIT。`zstd.js` 改编自 `@deepseek-ai/dsh-session-persistence-jsonl/src/zstd.ts`（MIT, © DeepSeek）。
