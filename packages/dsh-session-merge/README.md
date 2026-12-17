# dsh-session-merge

把两个已有会话合并成一个新会话（**产物是新会话，两个源会话原样保留**）。

## 为什么这样设计

DSH 的侧栏/会话列表由「会话目录」驱动：一个会话只要出现在会话目录里、且头部的
`cwd` 属于某个工作区，就会出现在侧栏。因此合并可以做成**写文件 + 注册**，
不需要改动源会话，也不依赖任何私有 API：

1. 读两个源会话（v4 JSONL，多帧 zstd）
2. 把 A 的事件在前、B 的事件在后拼起来
3. 重新编号、修正 turn/step、去掉 seed 标记
4. 写成一个全新的会话目录 + `session.v4.jsonl.zstd`
5. 尽力注册到运行中的会话目录与工作区

## 用法

工具 `session_merge`，默认空跑：

```
session_merge { a: "<会话A id>", b: "<会话B id>" }
session_merge { a: "...", b: "...", title: "合并后的标题", apply: true }
```

| 参数 | 说明 |
|---|---|
| `a` | 第一个会话 id（合并后它的历史在前） |
| `b` | 第二个会话 id |
| `title` | 可选，缺省 `合并 <A前8位> + <B前8位>` |
| `apply` | `true` 才真正写盘；缺省只体检 |

## 合并规则（逐条对应实现）

- **序列号重排**：输出事件 `seq` 从 0 连续递增。源文件的 seq 是各自日志的位置，
  拼在一起必然重复，所以重新编号。
- **turn / step 接续**：`data.turn` 和 `data.step` 是每个会话自己的计数器。
  A 的保持原样，B 的 `turn` 加上 A 的最大 turn（`step` 同样处理），这样合并后的
  对话不会被拆成两段从 1 重新开始。
- **去掉 `session/end-seed`**：这是 seed 导入留下的边界标记，拼进合并日志没有意义。
- **去掉 `sourceEventSeqs`**：它引用的是**源会话**里的 seq，重编号后已失效。
- **追加一条 `session/title`**：让合并会话在侧栏里有名字。
- **帧结构**：第 0 帧只压 header 一行（DSH 的读取器 `assertIndependentHeaderFrame`
  强制要求），其余事件按 500 条一批压帧，且每帧都以换行结尾。

## 工作区归属

合并会话的 `cwd` 取 **A 的 cwd**（A 没有时取 B 的）。工作区靠 `cwd` 匹配，所以结果会
出现在 A 所在的工作区下。两个源会话工作区不同时会给出提示。

## 边界

- 源会话正在运行（store 里有活实例）→ 拒绝合并，先关掉它。
- 合并结果超过约 5 万条事件（本机数据量级）也能接受，但一个会话会很大；
  如不需要全部历史，后续可加「只取最后 N 轮」。
- 单次只支持合并两个会话；要合多个就多次调用（每次的结果都作为新的 A 继续合）。
- 注册到运行中的会话目录是**尽力而为**；失败时文件仍在，重启 dsh web 后会按文件重建索引。

## 验证

`node --test test/merge.test.mjs`：3 个用例覆盖「编号重排 + turn 接续 + seed 剔除」、
「帧契约与回读一致」、「每个事件都是合法 JSON」。

实机（两个真实会话）干跑：

```
A events: 9436  cwd: D:\总管
B events: 48290 cwd: E:\CodeProject\其余工程
merged events: 57691
seq 0..n: 0 .. 57690
turn numbers monotonic: true | max: 641
has end-seed: false
```

## 许可

MIT。`zstd.js` 改编自 `@deepseek-ai/dsh-session-persistence-jsonl/src/zstd.ts`
（MIT, © DeepSeek），用于按帧读取会话日志。
