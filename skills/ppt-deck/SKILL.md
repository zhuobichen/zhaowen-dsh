---
name: ppt-deck
description: 做一套能投屏汇报的 PPT（.pptx）：用版式引擎把内容写进 deck.json 再渲成成品，或走"每页一个目录 + 制作指南 + 生图提示词 + python-pptx 代码"的重度定制路线；并用 check / validate / verify / preview 四道门判断这一页到底能不能交。当用户要"做 PPT / 汇报材料 / 路演页 / 答辩页"，或要改现成 pptx 的版式、查某页缺什么、把稿子变成幻灯片、渲染预览看排版时使用。
---

# ppt-deck：从内容到成品 PPT

这套东西的立场：**模型管内容，代码管几何。**

手写 `add_textbox(Inches(0.95), Inches(1.75), ...)` 是上一代做法——改一个数字、加一栏、换风格，坐标全要重算，而且文字溢没溢出只能等打开看。这里把坐标、字号、配色收进 11 个版式函数，你只声明字段：

```json
{"layout": "L03_three_col", "title": "三个指标",
 "items": [{"num": "+23.4%", "name": "增长", "desc": "同比 12%\n环比 4%"}]}
```

引擎**先量再画**：宽度不够就直接把问题写进 `issues`，不用等渲染完才发现。

---

## 0. 什么时候用 / 不用

| 用 | 说明 |
|---|---|
| 从稿子/需求做一套汇报 PPT | deck.json + 版式引擎，最快 |
| 改现成 pptx 的版式、补备注、统一风格 | 同上，或直接改 pptx |
| 判断"这页能交了吗" | `check` / `validate` / `verify` |
| 渲染出来看排版对不对 | `preview` → 逐页 PNG，自己看图 |

| 不用 | 该用什么 |
|---|---|
| 只是**选风格**、看 20 种 PPT 设计风格的样张 | `ppt_style` 工具 / PPT 设计工作台 |
| 只是**读写/合并/拆**一个现成 .pptx 文件 | `office-pptx` skill |
| 要画插图、封面图、图标 | `generate_image`（豆包）或 `mcp__minimax-image__generate_image` |

本技能独占的那块是：**版式几何 + 结构校验 + 渲染回读 + 预览验收**。

---

## 0.5 预检：动手前先答这五条

**一份做错的 deck，返工成本是重做的 2–3 倍。** 这五条答不上来就别写 deck.json。

| # | 问题 | 答不上来会怎样 |
|---|---|---|
| 1 | **听众是谁、要他们做什么决定？** | 全篇讲完，对方不知道该点头还是提问 |
| 2 | **一句话结论是什么？** | 每页都对，合起来没有观点 |
| 3 | **给多长时间？** 8 分钟≈8 页 / 20 分钟≈15 页 / 40 分钟≈25 页 | 页数和时间不匹配，讲到一半被叫停 |
| 4 | **有原始素材吗？**（文档 / 数据 / 旧 PPT / 文章） | 有素材却重新编，等于丢掉一手事实 |
| 5 | **有硬约束吗？**（必须出现 XX 数据 / 不能出现 YY / 甲方忌讳） | 最后一页发现踩了雷，重排 |

**第 2 条是分水岭。** 如果用户给的是素材而不是结论，先帮他把结论提炼出来——这一步做错，后面版式再漂亮也是废的。

答完这五条，进 §3.5 的叙事弧排页序，再进 §3 写 deck.json。

---

## 1. 环境（本机已具备，换机器照这个查）

```bash
python -c "import pptx, pypdfium2; print(pptx.__version__)"   # 本机：1.0.2
soffice 存在：C:\Program Files\LibreOffice\program\soffice.exe  # 只有 preview 需要
```

- Python 3.11（本机系统 Python 就够，**不需要虚拟环境**）
- `python-pptx`、`pypdfium2`（PDF→PNG，约 5MB）
- MiniMax key 只有 `images` 子命令要：环境变量 `MINIMAX_API_KEY`，或
  `D:\github_project\ZhaoWen_GitHub维护\qchat-cli\private\minimax.config.json` 里的 `apiKey`

依赖清单在 `requirements.txt`。缺了什么按它装。

---

## 2. 命令（全部输出 JSON，退出码 0/1）

```bash
# 主题 / 版式能力
python scripts/ppt.py themes

# 专题与页（"每页一个目录"那种老结构）
python scripts/ppt.py list --root <专题的父目录>   # root 直接给专题目录也行，会当成一个专题报
python scripts/ppt.py pages <专题目录>
python scripts/ppt.py check <页目录>            # ready=true 才能交

# 单文件多页（推荐路线）
python scripts/ppt.py validate deck.json         # 结构校验，渲染前先跑
python scripts/ppt.py render deck.json --out 成品/
python scripts/ppt.py preview 成品/x.pptx --out _preview/   # 每页一张 PNG

# 生图（按页目录的 prompts/*.md）
python scripts/ppt.py images <页目录> [--force] [--components component-a,component-b] [--workers 4]

# 自己写 python-pptx 代码时：先审，再跑（沙箱）
python scripts/ppt.py scan build.py
python scripts/ppt.py run build.py <页目录>
```

路径都相对**本技能目录**（`scripts/ppt.py` 内部会把 `scripts/` 加进 `sys.path`，从任意 cwd 调都行）。

---

## 3. 路线 A：deck.json → pptx（首选）

### 3.1 五步

1. `python scripts/ppt.py themes` 看主题，按场景选一个（见 §5）。
2. 写 `deck.json`：`theme` + `slides[]`，每页一个 `layout` + 该版式的字段。
3. `validate` → 有错改字段，改到 `ok: true`。
4. `render --out <目录>` → 看 `issues`（版式溢出）和 `verify`（回读）。
5. `preview` 出图 **自己看一遍**：文字有没有漂、图有没有压字、留白是否均衡。

### 3.2 deck.json 形状

```json
{
  "theme": "swiss-minimal",
  "title": "项目复盘",
  "filename": "复盘.pptx",
  "slides": [
    { "layout": "L01_cover", "title": "…", "notes": "封面备注" },
    { "layout": "L03_three_col", "num": "01", "title": "…", "items": [...] , "notes": "…" }
  ]
}
```

- `theme` 必填，必须是 `themes/` 里存在的 id。
- `filename` 可省（默认 `<title>.pptx`），落在 `--out` 目录。
- **每页都要有 `notes`**：`verify` 会把"没有演讲备注的页"记成 problem。这是硬性验收项，不是建议。
- 图片字段写**相对页目录的文件名**（如 `"image": "component-cover.jpg"`），渲染时按 `--out` 解析；写绝对路径也行，但换机器就废。

### 3.3 十一个版式的字段（写错字段 validate 会指出第几页缺什么）

| layout | 必填 | 可选 | 用在 |
|---|---|---|---|
| `L01_cover` | `title` | `label` `title_lines[]` `subtitle` `footer` `image` | 封面 |
| `L02_conclusion` | `title` `items[]` | `num` `footer` | 结论先行（3 条以内）：`items[{num,name,desc}]` |
| `L03_three_col` | `title` `items[]` | `num` `footer` `image` | 指标并列；**栏数由 items 长度决定**（2–4） |
| `L04_bars` | `title` `items[]` | `num` `footer` | 横向条形：`items[{name,pct,hot}]`，`hot` 高亮 |
| `L05_flow` | `title` `rows[]` | `num` `note` | 流程/泳道：`rows[{label,steps[{name,hot}]}]` |
| `L06_matrix` | `title` `quads[]` | `num` `axes{}` `conclusion[]` `conclusion_label` `image` | 四象限：`quads[{pos:'tl'|'tr'|'bl'|'br',name,note,hot}]` |
| `L07_risks` | `title` `items[]` | `num` `legend` | 风险三栏：`items[{name,desc,plan}]` |
| `L08_steps` | `title` `items[]` | `num` `footer` | 时间表/里程碑：`items[{when,what,judge}]`（judge=验收口径） |
| `L09_big_number` | `value` | `label` `name` `caption` `footer` `size` | **一个巨大数字独占一页**。故意不画标题带——这一页的作用是给 deck 一个视觉停顿。`size` 默认 120pt，超宽会自动缩 |
| `L10_compare` | `title` `columns[]` | `num` `conclusion` | 两栏对比：`columns[{head,points[],hot}]`，**正好 2 栏**；`hot` 的那栏标题和分隔线用强调色 |
| `L11_table` | `title` `headers[]` `rows[][]` | `num` `widths[]` `footer` | 表格：`widths` 是列宽比例（如 `[2,1.4,1,1.2]`）；末行首列含「合计/总计/小计/汇总/平均/total/sum」时自动加粗 + 加收尾线 |

字段之外的东西没有位置可放——想加"一个小标签"不是改 deck.json，而是接受版式的既定布局，或走路线 B。

**L09 / L10 / L11 各自解决一个之前没法表达的东西**：一个数要占满整页、两组论点要并排比、一组数要按行列对齐。三者都是汇报里的高频形态，别用 L02/L03 硬凑。

### 3.4 一页塞多少字

版式函数的估宽是经验值（中文 1.0em、ASCII 0.55em），它只能发现**明显放不下**。真实约束：

- 标题 ≤ 18 字（`h2` 24pt，超过就有 issues）
- 大数字 ≤ 8 字符（`+23.4%`、`1.8s`、`0`）
- 每条说明 ≤ 2 行、每行 ≤ 18 字
- 一页三栏就三条，别硬塞第四栏

超了先删字，不要缩小字号——投屏上 12pt 以下等于没写。

### 3.5 叙事弧：页序怎么排

**版式解决"这页长什么样"，叙事弧解决"这些页按什么顺序排"。** 先定弧，再给每页挑版式。

```
钩子 Hook      1 页   L02_conclusion   甩一个反差/硬数字，让人停下来
定调 Context   1–2 页 L01_cover / L03  这是什么、为什么讲
主体 Core      3–5 页 见下表           核心内容，一页一个论点
转折 Shift     0–1 页 L06_matrix       打破预期：取舍、权衡、反直觉
收束 Close     1–2 页 L08_steps        金句 / 下一步 / 要对方做什么
```

**主体段每页挑版式，按"这页要证明什么"选，不按"我有几个数据"选：**

| 这页要证明 | 用 |
|---|---|
| 一个数就是全部结论 | `L09_big_number`（让数字独占一页，制造停顿） |
| 三个并列的指标都成立 | `L03_three_col` |
| 增长/构成**来自哪几块** | `L04_bars`（`hot` 标出增量那块） |
| **改了什么、前后差多少** | `L05_flow`（流程串）/ `L10_compare`（两组论点对比） |
| 一组数要按行列对齐看 | `L11_table` |
| 在两个维度上**做了取舍** | `L06_matrix` |
| 我知道风险，且有应对 | `L07_risks` |
| 下一步怎么走、怎么算做到 | `L08_steps` |

**三条硬规矩：**

1. **一页一个论点。** 一页里塞两个论点，听众只记住第一个。
2. **主体段别连着用同一种版式。** 三页 `L03` 会让整份 deck 显得平。
3. **转折页（`L06`）是全篇的支点。** 前面的铺垫是为了让它成立，后面的收束是它的推论。没有转折的汇报，本质是在报流水账。

**节奏建议**：`L09`（一个数字）和 `L11`（表格）都能当"换气口"。连续三页 `L03`/`L04` 之后插一页 `L09`，视线会重新聚焦。

---

## 4. 路线 B：每页一个目录 + 自己写代码（重度定制）

适合每页版式都不一样、需要精确摆位的时候。目录约定：

```
专题/
└── 02_完善措施量化评估/
    ├── 02_完善措施量化评估_PPT制作指南.md   ← 必需；用 @prompt:component-a 引用图
    ├── 02_讲稿_完善措施量化评估.md          ← 讲稿
    ├── prompts/component-a.md               ← 画图提示词（frontmatter: id/title/usage + 英文正文）
    ├── component-a.png                      ← 生成的图（MiniMax 实际返回 .jpg）
    └── 02_完善措施量化评估.pptx             ← 产物
```

流程：`check` 看缺什么 → 写 `prompts/` → `images` 生图 → 自己写 `build.py`（python-pptx）→ `scan` → `run` → `check` 直到 `ready: true`。

`check` 的判据就这五条：有制作指南、有讲稿、有 prompts、指南引用的图都生成了、有 pptx。

**生图默认 4 路并发**（`--workers`）。测过：3 张图串行 53 秒、4 路 25 秒。一页 2 张、10 页的 deck 是 20 次调用，串行能到 10 分钟以上。调试时用 `--workers 1` 串行看逐个输出。

---

## 5. 主题怎么选

| id | 名字 | 适配 |
|---|---|---|
| `swiss-minimal` | 瑞士机构极简（红 `#FF5A3C`） | 技术汇报、投资路演、标准商业提案、问题-解法叙事 |
| `two-font-consulting` | 双字体咨询版（绿 `#00805A`） | 咨询报告、高管汇报、行业研究、权威机构提案 |
| `bento-grid` | Bento 便当格（蓝 `#0071E3`） | 产品功能汇总、QBR、销售成果、town hall |
| `dark-terminal` | Neo-Swiss 暗色终端（紫 `#5B5BD6`） | 开发者工具、技术产品发布、技术路演 |
| `diagram-isotype` | 图谱箭头企业版（蓝 `#0070D2`） | 平台/架构讲解、客户旅程、流程方法论、生态地图 |

一场汇报只用一个主题；换主题只换 `theme` 字段，内容不动。

---

## 6. 验收：四道门 + 三级严重度

| 门 | 命令 | 通过判据 |
|---|---|---|
| 结构 | `validate` | `ok: true`（没有未知版式/缺字段） |
| 渲染 | `render` | `ok: true`，`errors: []`，`issues: []`，`verify.problems: []` |
| 视觉 | `preview` | **自己看图** |
| 完整性（路线 B） | `check` | `ready: true` |

`render` 的回读（`verify`）能发现 `prs.save()` 不会报的错：页数少一页、备注没写、图没进去。别跳过它。

### `errors` 与 `issues` 不是一回事

`render` 的返回里有两个列表，**分别对应 P0 和 P1**：

| 字段 | 含义 | 对 `ok` 的影响 |
|---|---|---|
| `errors` | **这页没画出来**：列数不符、L10 不是两栏、表格没数据 | **让 `ok` 变 false** |
| `issues` | 画出来了但不够好：标题略长、数字超宽、要点超过 5 条 | 不影响 `ok` |

**为什么必须分开**：如果结构错误只写进 `issues`，就会产出最坏的结果——页面空白、报告说成功。这是本项目最想防的那类失败。

判断方法：`ok: false` 先看 `errors`（必须修），`ok: true` 但有 `issues` 就自己权衡（P1 级）。

### 严重度：不是所有问题都等于不能交

四道门只回答"过没过"。真做交付判断时按三档分：

| 级别 | 判据 | 处理 |
|---|---|---|
| **P0 阻断** | `render` 的 `errors` 非空（页没画出来）/ 页数少了 / 备注缺页 / 文字明显溢出框 / 图压住字 | **不能交**，必须修 |
| **P1 该修** | `render` 的 `issues` 非空（大数字超 8 字符、标题超 18 字、要点超 5 条）/ 同一页两图说同一件事 / 主体段连着三页同版式 | **能交但会被看出糙**，时间够就修 |
| **P2 可选** | 留白左右略不均 / 图的白底和页面差一档 / 某一栏文字比邻栏短一截 | 记录，不强求 |

**判断顺序**：先看 P0 有没有（`validate` + `render` 的 issues/verify 就能覆盖大半），再看 P1（要读 `preview` 的图），P2 只在时间充裕时处理。

不要把所有 P2 当 P0 修——那会把交付拖成无限打磨。

---

## 7. 踩过的坑（都会让"看起来成功"其实是坏的）

1. **soffice 静默失败**：默认 profile 在 `~/.config/libreoffice`，本机建不了 → exit 0、无产物。`preview` 已用 `-env:UserInstallation` 指到可写目录绕开。**别改用 `office_render`**，它没处理这个。
2. **沙箱里 %TEMP% 不可写**：LibreOffice 导出 PDF 先写临时目录，报 `impl_store ... Io Write Code:16`，看着像"输出目录不可写"，其实不是。`preview` 已把 soffice 的 `TMP/TEMP` 指到输出目录下的 `_soffice_tmp`。
3. **MiniMax 返回 JPEG**：`images` 按魔数决定扩展名（`ffd8ff` → `.jpg`）。别把它写成 `.png`——python-pptx 读得出来，但别的工具会当成坏文件。
4. **`check_page` 只适用"每页一个目录"**：单文件多页 deck 用 `validate`/`render`，用 `check` 会误报"缺指南"。
5. **中文宽度是估算**：`issues` 为空≠排版完美，最终判据永远是 `preview` 出来的图。
6. **图片路径先找 deck.json 所在目录，再退回 `--out`**：写相对文件名（如 `component-cover.jpg`）时，引擎按这个顺序解析。**曾经只按 `--out` 解析**，渲染到另一个目录就必然 `FileNotFoundError`——deck.json 和 png 放一起、`--out` 指到别处是最自然的用法，所以这个坑必踩。`base_dir` 参数就是为它加的。
7. **PIL 依赖**：`pypdfium2` 渲染出的页面转 PNG 走 `.to_pil()`，需要 Pillow（python-pptx 已自带依赖链里有）。
8. **表格边框会被默认样式吃掉**：`add_table()` 新建的表带 `Medium Style 2 Accent 1`，它自己有一套边框。**单元格里写对的 `lnB` 会被样式盖住不显示**——实测 tcPr 里 `w`/颜色/元素顺序全对，导出的 PDF 里一条线都没有。`L11_table` 已把 `tableStyleId` 换成 `{2D5ABB26-0587-4C30-8999-92F81FD0307C}`（No Style, No Grid）。自己建表时照抄这一步。
9. **OOXML 子元素顺序不能乱**：`a:tcPr` 必须按 `lnL/lnR/lnT/lnB/…/solidFill/…` 排。用 `append` 加边框会插到 `solidFill` 后面，PowerPoint 会判文件损坏。用 `insert_element_before`。

---

## 8. 规范原文与「规则归属」

写内容、定口径、甲方视角的检查项在 `reference/PPT制作规范.md`（本技能目录下）。

**一条规则只能有一个 owner，其余地方只放指针。** 这是从 ppt-master 的 one-owner 原则借的——同一条规则写在两处，早晚会漂移：改了 A 文件，B 文件还是旧说法，读者不知道信谁。

| 规则 | owner | 这里怎么处理 |
|---|---|---|
| 视觉规范（配色/字号/图数/标题字数） | `reference/PPT制作规范.md` | **不复述**，按需去查 |
| 版式字段、命令、验收判据、踩过的坑 | **本 SKILL.md** | 唯一来源 |
| 叙事弧、预检问题 | **本 SKILL.md** | 唯一来源 |

两者冲突时以 SKILL.md 为准（它跟的是代码的实际行为）；但**视觉细节不要去 SKILL.md 里找，那里没有**。

### `archive/`：上一代实现，只读不跑

`archive/` 里是改造前的两个脚本（`generate.py` 调 GPT-Image2 生图、`assemble.py` 调 GPT 写代码）。
**它们依赖的接口和 key 都不在了，别试图运行。** 保留是因为：

- `pptlib/` 的实现是从它们提炼的，对照着看能知道每步为什么这么改
- 里面有些设计这一代丢了——比如 `.checkpoint.json` 断点文件（比现在"文件存在就跳过"更稳）

要了解细节读 `archive/README.md`。
