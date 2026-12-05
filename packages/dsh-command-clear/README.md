# /clear（dsh-command-clear）

给 DSH 加一个斜杠命令：**把当前会话的模型上下文整体替换成一句「（历史已清空）」**。

## 它做什么 / 不做什么

| | |
|---|---|
| ✅ 清空 | 模型下一轮只看得到 `（历史已清空）` 这一句 |
| ✅ 瞬间完成 | **不调模型**、不做摘要（比 `/compact` 快且可控） |
| ✅ 保留系统提示 | surface 头部的 `system/message` 不动 |
| ✅ UI 记录还在 | transcript 读的是 append-origin 事件，替换副本是 model-only |
| ❌ 不删日志 | 会话 jsonl 一个字节都没删，历史仍可回看/导出 |
| ❌ 不改 UI | 前端对话记录不会消失（这是设计，不是 bug） |

## 原理

DSH 的模型历史由 `session.surface` 决定，而 `session.append` 支持：

```js
session.append('user/message', message, {
  surfaceOp: { op: 'replace', startSeq, endSeq },  // 把这段从 surface 上替换掉
  sourceEventSeqs: [...],                          // 被替换的源事件
})
```

`/compact` 用同一个原语，但会先把那段交给模型摘要；`/clear` 直接替换成占位句，零模型调用。

## 与 /compact 的区别

| | `/compact` | `/clear` |
|---|---|---|
| 结果 | 一段模型生成的摘要 | 一句固定占位 |
| 耗时 | 几秒到几十秒（要调模型） | 瞬间 |
| token | 摘要通常比原文小 | 只剩一句 |
| 可控性 | 摘要内容不可控 | 完全可控 |

## 安装

profile 的 `package.json` 加依赖，`bundles` 里加 `@zhuobichen/dsh-command-clear`：

```json
"@zhuobichen/dsh-command-clear": "link:D:/github_project/ZhaoWen_GitHub维护/zhaowen-dsh/packages/dsh-command-clear"
```

## 用法

```
/clear
```

不带参数。如果上下文本来就是空的，会回「没有可清空的历史」。

## 边界

- 只在**会话空闲**时用（正在跑的时候 append 替换可能撞上未完成的 tool call pair；真撞上会报错，不会写坏）
- 清空之后模型不知道之前聊过什么——这是目的，不是缺陷
- 想要压缩成摘要请用 `/compact`；想要彻底换个新会话请点侧栏「+」
