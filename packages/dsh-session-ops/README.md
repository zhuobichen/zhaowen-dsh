# dsh-session-ops（会话运维）

合并自两个插件：

| 原插件 | 工具 | 职责 |
|---|---|---|
| `dsh-one`（一号） | `one_wiki` / `one_dispatch` / `one_ask_session` / `one_tasks` / `one_status` | 查会话知识图谱、把任务派给最合适的会话、审批后新建、监管循环盯进度 |
| `dsh-agent-supervisor`（管理Bot） | `dsh_sessions_list` / `dsh_session_send` / `dsh_session_start` / `dsh_session_status` / `dsh_session_rename` / `dsh_memory` | 会话管理 + 长期记忆 |

工具名与原来完全一致，调用方不用改。

## 默认不注册界面

本包**不声明 `dsh.client`**，`exports` 里也没有 `./client` —— 前端不会加载任何界面，
不会出现「一号」标签页、右下角头像、浮窗或侧栏隐藏。它只是一组工具。

想要界面时：把原包的 `client.js` 接回来并在 `package.json` 加回 `dsh.client`，
再配置 `ui: true`（当前是占位开关）。

## 权限：默认全开，黑名单排除

所有会话默认可调用本包工具。想排除特定会话，在 profile 配置里写前缀列表：

```yaml
- id: session-ops
  name: '@zhuobichen/dsh-session-ops'
  config:
    deniedSessions: ['session-abc123']   # 这些前缀的会话不能调用
```

命中前缀的会话调用任何工具都会返回：

```json
{ "ok": false, "code": "SESSION_DENIED", "error": "当前会话 … 命中了 deniedSessions 前缀「…」…" }
```

- 拿不到调用方会话 id 时放行（不误伤）
- 前缀匹配是 `startsWith`

## 配置

```yaml
- id: session-ops
  name: '@zhuobichen/dsh-session-ops'
  config:
    deniedSessions: []   # 会话 id 前缀黑名单，默认空
    ui: false            # 界面开关（当前无客户端代码，占位）
    one:                 # 传给原 dsh-one 的配置
      oneTitle: 一号
      mode: one
      stallMinutes: 15
      notifyOne: true
    supervisor: {}       # 传给原 dsh-agent-supervisor 的配置
```

## 结构

```
index.js           组合两边 + 黑名单闸门
lib/one.js         原 dsh-one 实现（工具 + 命令 + 路由 + 监管循环）
lib/supervisor.js  原 dsh-agent-supervisor 实现（工具 + 记忆 + 路由）
lib/state.js       one 的状态存储
lib/wiki.js        one 的知识图谱
```

## 保留的行为

- `one_*` 工具：查知识图谱 / 派活 / 申请新建（需 `/one allow` 审批）/ 台账 / 状态
- `dsh_*` 工具：列会话 / 发消息 / 新建 / 状态 / 改名 / 记忆
- `/one` 命令：状态、任务台账、审批、派发、重建图谱
- 长期记忆落在 `$DSH_HOME/plugins/dsh-agent-supervisor/memory/`
  （原路径保留，避免迁移丢数据）

## 合并说明：`dsh_session_send` 并入 `one_dispatch`

这两个原来是同一件事的两种包装——都是 `sessionController.prompt(mode:'queue')`：

| | `one_dispatch` | `dsh_session_send` |
|---|---|---|
| 目标选择 | `target: session_id` 或 `"auto"`（查图谱自动挑） | 只收精确 `session_id` |
| 派发台账 + 监管 | 有 | **无** |
| 返回 | `dispatch_id` / `status` / `note` | `ok` / `session_id` / `title` |

现在 **`dsh_session_send` 走 `one_dispatch` 的同一条 `dispatch()` 路径**：
同样进派发台账、同样被监管跟踪，只是 `target` 只接受精确 session_id（不自动选会话）。
返回值因此会多出 `dispatch_id` / `status`（原来的 `ok` / `session_id` 仍在）。

单独使用 `lib/supervisor.js`（没有 one 的桥接）时，`dsh_session_send` 会
**自动回退到原实现**（不记台账），保证不依赖 one 也能用。
