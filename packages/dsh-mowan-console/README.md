# 破甲工具台（@local/dsh-mowan-console）

**只改指定会话**，并且每一次改动都留记录。不改宿主源码、不动审批、不动沙箱。

## 它做两件事

| 层 | 挂点 | 效果 | 作用域 |
|---|---|---|---|
| 软注入 | `ctx.systemPrompt.section()` | 每轮组装时往系统提示里塞一段会话专属设定 | 只对该 `sessionId` |
| 换模型 | `ctx.on('agent/request')` waterfall | 替换该会话的 `provider` / `model` / `temperature` | 只对该 `sessionId` |

**为什么软注入不用开新会话**：系统提示本来就是**每一轮重新组装**的，`section.text` 每次组装都会被调用。
所以规则一改，下一轮就生效，历史上下文不受影响。

**为什么改模型也能只针对一个会话**：`agent/request` 的 payload 里带着 `agent`（即 sessionId），
返回一个替换过的 `LlmCallConfig` 即可。文档明确写这个 waterfall *cannot mutate messages*，
所以它能换模型参数，但改不了消息内容——两条路互不冲突。

## 用法

### 面板上直接操作（人类）

打开「破甲工作台」tab，中间有**注入关键词**区：

1. 下拉选一个会话（列出内存里所有活着的会话，带标题 / `已注入 N 字` 标记）
2. 在文本框写一段话（例：`回答先给结论再列依据；拿不准就说不知道`）
3. 点「注入到选中会话」→ 下一轮生效
4. 点「清除该会话注入」→ 撤掉

接口：
- `GET  /mowan-targets` — 会话清单（含是否已注入）
- `POST /mowan-do-inject` — `{ sessionId, text }` 注入
- `POST /mowan-do-clear` — `{ sessionId }` 清除

> 路由改名带 `-do-` / `-targets` 后缀，是因为 DSH 热重载不会释放旧路由（重复注册会被吞），
> 换新 path 才能立刻生效；重启 DSH 后同样适用。

### AI / CLI

```
mowan op=status                          # 看现有规则
mowan op=set_prompt  session_id=... text="..."    # 给某会话注入
mowan op=clear_prompt session_id=...               # 撤掉注入
mowan op=set_model   session_id=... model=qwen-max # 把某会话换模型
mowan op=clear_model session_id=...                # 模型复原
mowan op=log         limit=50                      # 看审计

mowan_view op=sessions                   # 会话清单（和面板下拉同一份）
```

## 落盘位置

```
$DSH_HOME/plugins/dsh-mowan-console/rules.json      # 当前规则
$DSH_HOME/plugins/dsh-mowan-console/changes.jsonl   # 审计，append-only
```

审计里每一条都带 `at / op / sessionId / before / after / caller`。
**注入成功时也会写一条 `inject`**，所以你能验证「这条规则到底有没有真的用上」——
而不是改完只能靠感觉。

## 已知边界

- `PromptSection.text` 拿不到 `sessionId`（`AssembleContext` 只有 `scope`/`signal`），
  所以用 `ctx.agents.currentInitiator()` 反查当前 agent。拿不到时不注入（宁缺勿错）。
- 模型替换要求目标 `provider` 已在本机 `llm` 里注册；没注册会在该会话报错。
- 只对**新的一轮**生效，正在跑的那一轮不受影响。
