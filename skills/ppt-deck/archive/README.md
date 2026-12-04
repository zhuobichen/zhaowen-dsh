# archive/：上一代实现

这里的两个脚本**还能读、未必还能跑**（依赖的 GPT-Image2 / GPT 接口和 key 都不一样了）。
保留它们不是为了运行，是为了**读**：

1. 现在 `pptlib/` 的实现是从这里提炼的，对照着看能知道每一步为什么这么改
2. 有些设计在这轮改造里**丢了**（见下面「这里仍值得看的东西」）

## 两个文件

| 文件 | 原职责 | 现在由谁承担 |
|---|---|---|
| `生图工作台/generate.py` | 扫 `prompts/*.md` → 调 GPT-Image2 → 存 png | `pptlib/images.py`（改用 MiniMax `image-01`） |
| `PPT组装工作台/assemble.py` | 调 GPT 生成 python-pptx 代码 → 静态审查 → 沙箱执行 | `pptlib/guard.py`（只审 + 跑，**代码由 Agent 自己写**） |

## 两处关键变化（也是这轮改造的理由）

**1. 生图换了供应商。** GPT-Image2 走 OpenAI 兼容的 `/images/generations`；
MiniMax 走 `/image_generation`，而且**成功判据不同**——HTTP 200 不代表成功，
必须看 `base_resp.status_code == 0`。另外 MiniMax 返回的是 **JPEG**（`ffd8ff`），
不是 PNG，新版按魔数决定扩展名。

**2. 组装不再调模型。** 原来 `assemble.py` 让 GPT 写 python-pptx 代码再执行；
现在代码由 Agent 自己写，工具只做两件事——静态审查、沙箱执行。
好处是每一步能单独验证：可以先审不跑，也可以只跑已知安全的代码。

## 这里仍值得看的东西

**旧版的 `_generate_components()` 用 `ThreadPoolExecutor` 并发生图**，
配 `--parallel` 开关。新版 `images.py` 是**串行**的——一页 2 张图、一套 10 页的 deck
就是 20 次调用，串行约 10 分钟，并发（4 路）约 3 分钟。

如果需要并发，看这段：

```python
# archive/生图工作台/generate.py  _generate_components()
with ThreadPoolExecutor(max_workers=4) as pool:
    futures = {pool.submit(generate_image, p, name): name for name, p in todo.items()}
    for fut in as_completed(futures):
        ...
```

旧版还有 `.checkpoint.json` 断点文件，比新版"文件存在就跳过"更稳（能区分
"生成了但没写盘"和"根本没生成"）。

## 没归档的东西

具体业务版式的构建脚本（`build_zhiyin_history.py`、`build_designed.py` 等）
**不在技能里**——它们是某份 deck 的一次性产物，不是通用能力。
那些留在本机的项目目录。

## 想看历史

这个目录是从一个独立项目搬过来的，那个项目已删除。要追更早的提交历史，
只能查当时的 git bundle 备份（不在技能目录里）。