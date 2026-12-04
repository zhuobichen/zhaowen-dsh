"""版式引擎：模型管内容，代码管几何。

**为什么要有这一层。** 原来每页的坐标是我手写的：

```python
tx(s, 0.95, 1.75, 3.4, 1.0, num, 44, ACCENT)
```

改一个数字、加一栏、换一种风格，这些坐标全要重算，而且**文字溢没溢出只能等打开看**。

现在模型只声明字段：

```json
{"layout": "L03_three_col", "title": "三个指标",
 "items": [{"num": "+23.4%", "name": "增长", "desc": "..."}, ...]}
```

坐标、字号、配色由这里的函数算，并且**先量再画**——宽度超了就在返回的 issues 里报出来，
不用等渲染完。

风格来自 `themes/*.json`（对应 PPT 设计工作台的 `ppt-16` / `ppt-10` / `ppt-11`）。
"""

from __future__ import annotations

from typing import Any

from pptx.dml.color import RGBColor
from pptx.enum.shapes import MSO_SHAPE
from pptx.enum.text import PP_ALIGN
from pptx.util import Inches, Pt

# 页面尺寸（英寸）
SW, SH = 13.333, 7.5
# 内容区
MX = 0.95           # 左边距
CW = 11.45          # 内容宽
# 1 英寸 = 72pt
PT_PER_IN = 72.0


def rgb(hexstr: str) -> RGBColor:
    h = hexstr.lstrip("#")
    return RGBColor(int(h[0:2], 16), int(h[2:4], 16), int(h[4:6], 16))


def text_width_pt(text: str, size_pt: float) -> float:
    """估算一行文字的宽度（pt）。

    中文按 1.0×字号，ASCII 按 0.55×字号。这是经验值，不追求精确——
    它的用途是**在画之前发现明显放不下**，不是做排版软件级的测量。
    """
    w = 0.0
    for ch in text:
        w += size_pt * (1.0 if ord(ch) > 0x2E80 else 0.55)
    return w


def fits(text: str, size_pt: float, width_in: float) -> bool:
    return text_width_pt(text, size_pt) <= width_in * PT_PER_IN


# ── 基础绘制 ────────────────────────────────────────────────


def _bg(s, theme):
    sh = s.shapes.add_shape(MSO_SHAPE.RECTANGLE, 0, 0, Inches(SW), Inches(SH))
    sh.fill.solid()
    sh.fill.fore_color.rgb = rgb(theme["colors"]["bg"])
    sh.line.fill.background()


def _rect(s, x, y, w, h, color):
    sh = s.shapes.add_shape(MSO_SHAPE.RECTANGLE, Inches(x), Inches(y), Inches(w), Inches(h))
    sh.fill.solid()
    sh.fill.fore_color.rgb = color
    sh.line.fill.background()
    return sh


def _text(s, x, y, w, h, text, size, color, bold=False, align=PP_ALIGN.LEFT, font=None):
    tf = s.shapes.add_textbox(Inches(x), Inches(y), Inches(w), Inches(h)).text_frame
    tf.word_wrap = True
    p = tf.paragraphs[0]
    p.alignment = align
    r = p.add_run()
    r.text = text
    r.font.size = Pt(size)
    r.font.color.rgb = color
    r.font.bold = bold
    if font:
        r.font.name = font
    return tf


def _lines(s, x, y, w, h, lines, size, color, font=None):
    tf = s.shapes.add_textbox(Inches(x), Inches(y), Inches(w), Inches(h)).text_frame
    tf.word_wrap = True
    for i, line in enumerate(lines):
        p = tf.paragraphs[0] if i == 0 else tf.add_paragraph()
        r = p.add_run()
        r.text = line
        r.font.size = Pt(size)
        r.font.color.rgb = color
        if font:
            r.font.name = font
    return tf


def _head(s, title, num, theme, issues):
    c = theme["colors"]
    _rect(s, MX, 0.86, CW, 0.012, rgb(c["ink"]))
    if num:
        _text(s, MX, 0.38, 0.8, 0.3, num, theme["sizes"]["label"], rgb(c["muted"]), font=theme["fonts"]["latin"])
    x = 1.55 if num else MX
    size = theme["sizes"]["h2"]
    if not fits(title, size, CW - (x - MX)):
        issues.append(f"标题放不下（{len(title)} 字 / {size}pt）: {title}")
    _text(s, x, 0.3, CW - (x - MX), 0.55, title, size, rgb(c["ink"]), font=theme["fonts"]["cn"])


# ── 版式 ────────────────────────────────────────────────────


def L01_cover(s, spec, theme):
    c, f = theme["colors"], theme["fonts"]
    issues = []
    _rect(s, MX - 0.05, 0, 0.012, SH, rgb(c["grid"]))
    if spec.get("label"):
        _text(s, MX + 0.3, 0.55, 4, 0.3, spec["label"], theme["sizes"]["label"], rgb(c["ink"]), font=f["latin"])

    title = spec["title"]
    size = theme["sizes"]["h1"]
    half = spec.get("title_lines") or _split_title(title, theme["rules"].get("max_title_chars_per_line", 12))
    for i, line in enumerate(half):
        if not fits(line, size, 7.4):
            issues.append(f"封面标题行放不下（{line}）")
    _lines(s, MX + 0.25, 2.05, 7.4, 2.6, half, size, rgb(c["ink"]), font=f["cn"])

    if spec.get("subtitle"):
        _text(s, MX + 0.3, 4.95, 7.2, 0.4, spec["subtitle"], theme["sizes"]["body"] + 2, rgb(c["muted"]), font=f["cn"])
    _rect(s, MX + 0.3, 5.62, 0.55, 0.06, rgb(c["accent"]))
    if spec.get("footer"):
        _text(s, MX + 0.3, 6.35, 6, 0.3, spec["footer"], theme["sizes"]["small"], rgb(c["muted"]), font=f["cn"])
    if spec.get("image"):
        s.shapes.add_picture(spec["image"], Inches(7.6), Inches(2.9), width=Inches(5.1))
    return issues


def L02_conclusion(s, spec, theme):
    c, f = theme["colors"], theme["fonts"]
    issues = []
    _head(s, spec["title"], spec.get("num", ""), theme, issues)
    y = 1.55
    for it in spec["items"]:
        size = theme["sizes"]["num"] - 10
        if not fits(it["num"], size, 2.6):
            issues.append(f"结论数字放不下: {it['num']}")
        _text(s, MX, y, 2.6, 0.7, it["num"], size, rgb(c["accent"]), font=f["latin"])
        _text(s, 3.7, y + 0.06, 2.4, 0.4, it["name"], theme["sizes"]["body"] + 1, rgb(c["ink"]), font=f["cn"])
        if not fits(it["desc"], theme["sizes"]["small"], 5.6):
            issues.append(f"结论说明过长: {it['desc']}")
        _text(s, 6.2, y + 0.09, 5.6, 0.4, it["desc"], theme["sizes"]["small"] + 2, rgb(c["muted"]), font=f["cn"])
        if y < 5.0:
            _rect(s, MX, y + 0.95, 11.4, 0.008, rgb(c["grid"]))
        y += 1.35
    if spec.get("footer"):
        _text(s, MX, 6.6, 8, 0.3, spec["footer"], theme["sizes"]["small"], rgb(c["muted"]), font=f["cn"])
    return issues


def L03_three_col(s, spec, theme):
    c, f = theme["colors"], theme["fonts"]
    issues = []
    _head(s, spec["title"], spec.get("num", ""), theme, issues)
    items = spec["items"]
    col_w = CW / len(items)
    for i, it in enumerate(items):
        x = MX + i * col_w
        if i > 0:
            _rect(s, x - 0.06, 1.55, 0.008, 3.3, rgb(c["grid"]))
        size = theme["sizes"]["num"]
        if not fits(it["num"], size, col_w - 0.3):
            issues.append(f"数字放不下（{col_w - 0.3:.1f}in）: {it['num']}")
        _text(s, x, 1.75, col_w - 0.2, 1.0, it["num"], size, rgb(c["accent"]), font=f["latin"])
        _text(s, x, 2.85, col_w - 0.2, 0.4, it["name"], theme["sizes"]["body"] + 2, rgb(c["ink"]), font=f["cn"])
        desc = it.get("desc", "")
        for line in desc.split("\n"):
            if not fits(line, theme["sizes"]["small"] + 2, col_w - 0.2):
                issues.append(f"说明行过长（{col_w - 0.2:.1f}in）: {line}")
        _lines(s, x, 3.35, col_w - 0.2, 1.4, desc.split("\n"), theme["sizes"]["small"] + 2, rgb(c["muted"]), font=f["cn"])
    if spec.get("footer"):
        _text(s, MX, 6.45, 8.8, 0.5, spec["footer"], theme["sizes"]["small"], rgb(c["muted"]), font=f["cn"])
    if spec.get("image"):
        s.shapes.add_picture(spec["image"], Inches(9.6), Inches(4.7), width=Inches(2.9))
    return issues


def L04_bars(s, spec, theme):
    c, f = theme["colors"], theme["fonts"]
    issues = []
    _head(s, spec["title"], spec.get("num", ""), theme, issues)
    y = 1.8
    max_w = 6.4
    for it in spec["items"]:
        pct = float(it["pct"])
        if not fits(it["name"], theme["sizes"]["small"] + 3, 2.2):
            issues.append(f"条目名过长: {it['name']}")
        _text(s, MX, y, 2.2, 0.4, it["name"], theme["sizes"]["small"] + 3, rgb(c["ink"]), font=f["cn"])
        _rect(s, 3.3, y + 0.08, max_w, 0.22, rgb(c["grid"]))
        _rect(s, 3.3, y + 0.08, max_w * pct / 100.0, 0.22, rgb(c["accent"]) if it.get("hot") else rgb(c["ink"]))
        _text(s, 10.0, y + 0.04, 1.4, 0.35, f"{pct:g}%", theme["sizes"]["body"], rgb(c["ink"]),
              align=PP_ALIGN.RIGHT, font=f["latin"])
        y += 1.05
    if spec.get("footer"):
        _text(s, MX, 6.35, 9.5, 0.5, spec["footer"], theme["sizes"]["small"], rgb(c["muted"]), font=f["cn"])
    return issues


def L05_flow(s, spec, theme):
    c, f = theme["colors"], theme["fonts"]
    issues = []
    _head(s, spec["title"], spec.get("num", ""), theme, issues)
    rows = spec["rows"]
    y = 1.75
    for row in rows:
        _text(s, MX, y, 2.0, 0.35, row["label"], theme["sizes"]["small"] + 2, rgb(c["muted"]), font=f["cn"])
        steps = row["steps"]
        box_w = min(1.85, (CW - 0.2) / max(len(steps), 1) - 0.25)
        for i, st in enumerate(steps):
            x = MX + i * (box_w + 0.45)
            hot = st.get("hot")
            _rect(s, x, y + 0.45, box_w, 0.62, rgb(c["accent"]) if hot else rgb(c["grid"]))
            if not fits(st["name"], theme["sizes"]["small"] + 1, box_w - 0.15):
                issues.append(f"流程框文字放不下（{box_w:.1f}in）: {st['name']}")
            _text(s, x, y + 0.58, box_w, 0.35, st["name"], theme["sizes"]["small"] + 1,
                  rgb(c["bg"]) if hot else rgb(c["ink"]), align=PP_ALIGN.CENTER, font=f["cn"])
        y += 1.65
    if spec.get("note"):
        _text(s, MX, 5.05, CW, 1.2, spec["note"], theme["sizes"]["body"], rgb(c["ink"]), font=f["cn"])
    return issues


def L06_matrix(s, spec, theme):
    c, f = theme["colors"], theme["fonts"]
    issues = []
    _head(s, spec["title"], spec.get("num", ""), theme, issues)
    mx, my, mw, mh = MX, 1.75, 4.4, 4.4
    fr = s.shapes.add_shape(MSO_SHAPE.RECTANGLE, Inches(mx), Inches(my), Inches(mw), Inches(mh))
    fr.fill.background()
    fr.line.color.rgb = rgb(c["ink"])
    fr.line.width = Pt(1)
    _rect(s, mx + mw / 2 - 0.004, my, 0.008, mh, rgb(c["grid"]))
    _rect(s, mx, my + mh / 2 - 0.004, mw, 0.008, rgb(c["grid"]))
    axes = spec.get("axes", {})
    _text(s, mx, my - 0.34, 1.8, 0.3, axes.get("top", ""), 9, rgb(c["muted"]), font=f["cn"])
    _text(s, mx, my + mh + 0.06, 1.8, 0.3, axes.get("bottom", ""), 9, rgb(c["muted"]), font=f["cn"])
    _text(s, mx, my + mh + 0.38, 1.6, 0.3, axes.get("left", ""), 9, rgb(c["muted"]), font=f["cn"])
    _text(s, mx + mw - 1.6, my + mh + 0.38, 1.6, 0.3, axes.get("right", ""), 9, rgb(c["muted"]),
          align=PP_ALIGN.RIGHT, font=f["cn"])
    pos = {"tl": (0.25, 0.25), "tr": (0.75, 0.25), "bl": (0.25, 0.75), "br": (0.75, 0.75)}
    for q in spec["quads"]:
        fx, fy = pos[q["pos"]]
        cx, cy = mx + mw * fx, my + mh * fy
        hot = q.get("hot")
        shape = MSO_SHAPE.RECTANGLE if hot else MSO_SHAPE.OVAL
        dot = s.shapes.add_shape(shape, Inches(cx - 0.15), Inches(cy - 0.15), Inches(0.3), Inches(0.3))
        dot.fill.solid()
        dot.fill.fore_color.rgb = rgb(c["accent"]) if hot else rgb(c["ink"])
        dot.line.fill.background()
        _text(s, cx - 0.6, cy + 0.2, 1.2, 0.3, q["name"], theme["sizes"]["label"], rgb(c["ink"]),
              align=PP_ALIGN.CENTER, font=f["cn"])
        if q.get("note"):
            _text(s, cx - 0.7, cy + 0.5, 1.4, 0.3, q["note"], 9, rgb(c["accent"]), font=f["cn"])
    if spec.get("conclusion"):
        _text(s, 6.15, 1.8, 2.0, 0.35, spec.get("conclusion_label", "结论"), theme["sizes"]["small"] + 2,
              rgb(c["muted"]), font=f["cn"])
        y = 2.3
        for line in spec["conclusion"]:
            hot = line.get("hot")
            if not fits(line["text"], theme["sizes"]["body"] + 1, 5.3):
                issues.append(f"结论文本过长: {line['text']}")
            _text(s, 6.15, y, 5.3, 0.45, line["text"], theme["sizes"]["body"] + 1,
                  rgb(c["accent"]) if hot else rgb(c["ink"]), font=f["cn"])
            y += 0.55
    if spec.get("image"):
        s.shapes.add_picture(spec["image"], Inches(9.5), Inches(4.9), width=Inches(2.7))
    return issues


def L07_risks(s, spec, theme):
    c, f = theme["colors"], theme["fonts"]
    issues = []
    _head(s, spec["title"], spec.get("num", ""), theme, issues)
    y = 1.65
    for it in spec["items"]:
        if not fits(it["name"], theme["sizes"]["body"], 2.3):
            issues.append(f"风险名过长: {it['name']}")
        _text(s, MX, y, 2.3, 0.4, it["name"], theme["sizes"]["body"], rgb(c["ink"]), bold=True, font=f["cn"])
        _text(s, 3.4, y, 4.3, 0.7, it["desc"], theme["sizes"]["small"] + 1, rgb(c["muted"]), font=f["cn"])
        _text(s, 8.0, y, 4.4, 0.7, it["plan"], theme["sizes"]["small"] + 1, rgb(c["accent"]), font=f["cn"])
        _rect(s, MX, y + 0.92, 11.4, 0.008, rgb(c["grid"]))
        y += 1.25
    _text(s, MX, 6.55, 5, 0.3, spec.get("legend", "左：风险　中：现状　右：应对"), 9, rgb(c["muted"]), font=f["cn"])
    return issues


def L08_steps(s, spec, theme):
    c, f = theme["colors"], theme["fonts"]
    issues = []
    _head(s, spec["title"], spec.get("num", ""), theme, issues)
    y = 1.7
    for it in spec["items"]:
        _text(s, MX, y, 1.9, 0.35, it["when"], theme["sizes"]["label"], rgb(c["muted"]), font=f["latin"])
        _text(s, 3.0, y - 0.05, 4.2, 0.4, it["what"], theme["sizes"]["body"] + 2, rgb(c["ink"]), font=f["cn"])
        if not fits(it["judge"], theme["sizes"]["small"] + 1, 7.0):
            issues.append(f"验收口径过长: {it['judge']}")
        _text(s, 3.0, y + 0.42, 7.0, 0.4, it["judge"], theme["sizes"]["small"] + 1, rgb(c["muted"]), font=f["cn"])
        y += 1.35
    _rect(s, MX, 6.1, 0.55, 0.06, rgb(c["accent"]))
    if spec.get("footer"):
        _text(s, MX, 6.35, 8, 0.4, spec["footer"], theme["sizes"]["small"] + 2, rgb(c["ink"]), font=f["cn"])
    return issues


def L09_big_number(s, spec, theme):
    """一个巨大数字的独占页。

    **故意不画标题带**：Big-number 页的作用是给整份 deck 一个视觉停顿，
    如果它长得和别的页一样，这个停顿就没了。所以标题退成左上角的小标签，
    数字占掉整个中部。
    """
    c, f = theme["colors"], theme["fonts"]
    issues = []
    if spec.get("label"):
        _text(s, MX, 0.55, 6, 0.3, spec["label"], theme["sizes"]["label"], rgb(c["muted"]), font=f["cn"])

    big = str(spec["value"])
    size = spec.get("size") or 120
    # 大数字是这一页唯一的主角：只要宽度超了，缩到装得下为止，不报错
    while size > 48 and not fits(big, size, CW):
        size -= 8
    if not fits(big, size, CW):
        issues.append(f"数字太长，缩到 {size}pt 仍放不下: {big}")
    _text(s, MX, 1.9, CW, 2.2, big, size, rgb(c["accent"]), font=f["latin"])

    if spec.get("name"):
        if not fits(spec["name"], theme["sizes"]["h2"], CW):
            issues.append(f"数字的说明放不下: {spec['name']}")
        _text(s, MX, 4.15, CW, 0.5, spec["name"], theme["sizes"]["h2"], rgb(c["ink"]), font=f["cn"])

    if spec.get("caption"):
        for line in spec["caption"].split("\n"):
            if not fits(line, theme["sizes"]["body"], 9.5):
                issues.append(f"副说明行过长: {line}")
        _lines(s, MX, 4.85, 9.5, 1.0, spec["caption"].split("\n"),
               theme["sizes"]["body"], rgb(c["muted"]), font=f["cn"])

    _rect(s, MX, 6.15, 0.55, 0.06, rgb(c["accent"]))
    if spec.get("footer"):
        _text(s, MX, 6.4, 9.5, 0.4, spec["footer"], theme["sizes"]["small"], rgb(c["muted"]), font=f["cn"])
    return issues


def L10_compare(s, spec, theme):
    """两栏对比：A 与 B、改造前与改造后、现状与目标。

    和 L05_flow 的区别：那个画的是**流程**（一串方框），这个画的是**两组论点**。
    """
    c, f = theme["colors"], theme["fonts"]
    issues = []
    _head(s, spec["title"], spec.get("num", ""), theme, issues)

    cols = spec["columns"]
    if len(cols) != 2:
        raise LayoutError(f"L10_compare 需要正好 2 栏，收到 {len(cols)} 栏")

    col_w = (CW - 0.5) / 2
    _rect(s, MX + col_w + 0.25, 1.55, 0.008, 3.9, rgb(c["grid"]))

    for i, col in enumerate(cols):
        x = MX + i * (col_w + 0.5)
        hot = col.get("hot")
        head_color = rgb(c["accent"]) if hot else rgb(c["ink"])
        if not fits(col["head"], theme["sizes"]["body"] + 4, col_w):
            issues.append(f"{'右' if i else '左'}栏标题放不下: {col['head']}")
        _text(s, x, 1.62, col_w, 0.5, col["head"], theme["sizes"]["body"] + 4, head_color, font=f["cn"])
        _rect(s, x, 2.18, col_w, 0.012, head_color)

        y = 2.4
        for pt in col["points"]:
            if not fits(pt, theme["sizes"]["body"], col_w - 0.3):
                issues.append(f"{'右' if i else '左'}栏要点过长: {pt}")
            # 圆点用文字项目符号，省一个形状
            _text(s, x, y, 0.2, 0.3, "·", theme["sizes"]["body"] + 2, rgb(c["accent"]), font=f["latin"])
            _text(s, x + 0.22, y, col_w - 0.22, 0.6, pt, theme["sizes"]["body"], rgb(c["ink"]), font=f["cn"])
            y += 0.62
            if y > 5.6:
                issues.append(f"{'右' if i else '左'}栏要点太多（超过 5 条），后面的会压到页脚")
                break

    if spec.get("conclusion"):
        if not fits(spec["conclusion"], theme["sizes"]["body"] + 1, CW):
            issues.append(f"对比结论过长: {spec['conclusion']}")
        _rect(s, MX, 5.95, CW, 0.012, rgb(c["grid"]))
        _text(s, MX, 6.1, CW, 0.5, spec["conclusion"], theme["sizes"]["body"] + 1, rgb(c["accent"]), font=f["cn"])
    return issues


class LayoutError(Exception):
    """版式画不出来（结构不符、列数不对等）。

    **和 `issues` 的区别**：`issues` 是"画出来了但不够好"（标题略长、留白不均），
    这页仍然可读；`LayoutError` 是"这页根本没画出来"，必须当成失败。
    两者混在一起会造出最坏的一种结果：页面空白、但报告说 ok。
    """


def _cell_bottom_border(cell, color_hex: str, width_pt: float = 0.75) -> None:
    """给单元格加下边框。

    python-pptx 没有边框 API，只能写 OOXML。**顺序有讲究**：`a:tcPr` 的子元素
    必须按 lnL/lnR/lnT/lnB/…/solidFill/… 排，插错位置 PowerPoint 会认为文件损坏。
    所以用 insert_element_before 而不是 append。
    """
    from pptx.oxml.ns import qn

    tcPr = cell._tc.get_or_add_tcPr()
    for old in tcPr.findall(qn("a:lnB")):
        tcPr.remove(old)

    lnB = tcPr.makeelement(
        qn("a:lnB"), {"w": str(int(width_pt * 12700)), "cap": "flat", "cmpd": "sng", "algn": "ctr"}
    )
    fill = lnB.makeelement(qn("a:solidFill"), {})
    fill.append(fill.makeelement(qn("a:srgbClr"), {"val": color_hex}))
    lnB.append(fill)
    lnB.append(lnB.makeelement(qn("a:prstDash"), {"val": "solid"}))

    tcPr.insert_element_before(
        lnB,
        "a:lnTlToBr", "a:lnBlToTr", "a:cell3D", "a:noFill", "a:solidFill",
        "a:gradFill", "a:blipFill", "a:pattFill", "a:grpFill", "a:headers", "a:extLst",
    )


_TOTAL_WORDS = ("合计", "总计", "小计", "汇总", "平均", "total", "sum")


def L11_table(s, spec, theme):
    """表格页。汇报里最常见的"给一组数"的形态。

    `widths` 可给列宽比例（如 [2,1,1,1]），不给就等分。
    末行自动识别合计（首列含 合计/总计/小计/汇总/平均/total/sum）→ 加粗 + 上边框。
    """
    c, f = theme["colors"], theme["fonts"]
    issues = []
    _head(s, spec["title"], spec.get("num", ""), theme, issues)

    headers = spec["headers"]
    rows = spec["rows"]
    ncol = len(headers)
    if not rows:
        raise LayoutError("L11_table 的 rows 为空，画不出表")
    for r in rows:
        if len(r) != ncol:
            raise LayoutError(f"列数不符：表头 {ncol} 列，某行 {len(r)} 列（{r}）")

    widths = spec.get("widths") or [1] * ncol
    if len(widths) != ncol:
        issues.append(f"widths 长度 {len(widths)} 与列数 {ncol} 不符，按等分处理")
        widths = [1] * ncol
    total_w = sum(widths)
    col_ws = [CW * w / total_w for w in widths]

    top, bottom = 1.55, 6.2
    nrow = len(rows) + 1
    # 行高填满可用高度，但不超过 0.75（再高就散）；行数多时自然压扁
    row_h = min(0.75, (bottom - top) / nrow)
    tbl_h = row_h * nrow

    shape = s.shapes.add_table(nrow, ncol, Inches(MX), Inches(top), Inches(CW), Inches(tbl_h))
    table = shape.table
    table.first_row = False     # 关掉默认样式，全部自己上色
    table.horz_banding = False

    # **必须换成「无样式无网格」，否则单元格边框会被默认样式吃掉。**
    # python-pptx 新建的表带 Medium Style 2 Accent 1，它自己有一套边框；
    # 实测：tcPr 里的 lnB 写对了（w/颜色/顺序都对），LibreOffice 导出 PDF 时
    # 仍然一条线都不画——因为样式优先级盖住了单元格边框。
    from pptx.oxml.ns import qn as _qn

    _tblPr = table._tbl.tblPr
    for _old in _tblPr.findall(_qn("a:tableStyleId")):
        _tblPr.remove(_old)
    _sid = _tblPr.makeelement(_qn("a:tableStyleId"), {})
    _sid.text = "{2D5ABB26-0587-4C30-8999-92F81FD0307C}"  # No Style, No Grid
    _tblPr.append(_sid)

    for j, w in enumerate(col_ws):
        table.columns[j].width = Inches(w)
    for i in range(nrow):
        table.rows[i].height = Inches(row_h)

    body_size = theme["sizes"]["small"] + 2
    head_size = body_size

    def fill_cell(cell, text, size, color, bold=False, bg=None):
        cell.margin_left = Inches(0.1)
        cell.margin_right = Inches(0.06)
        cell.margin_top = Inches(0.02)
        cell.margin_bottom = Inches(0.02)
        cell.vertical_anchor = 3  # MIDDLE
        tf = cell.text_frame
        tf.word_wrap = True
        p = tf.paragraphs[0]
        r = p.add_run()
        r.text = str(text)
        r.font.size = Pt(size)
        r.font.color.rgb = color
        r.font.bold = bold
        r.font.name = f["cn"]
        if bg is not None:
            cell.fill.solid()
            cell.fill.fore_color.rgb = bg

    for j, h in enumerate(headers):
        cell = table.cell(0, j)
        fill_cell(cell, h, head_size, rgb(c["bg"]), bold=True, bg=rgb(c["ink"]))
        if not fits(h, head_size, col_ws[j] - 0.16):
            issues.append(f"表头放不下: {h}")

    for i, row in enumerate(rows, 1):
        for j, val in enumerate(row):
            cell = table.cell(i, j)
            fill_cell(cell, val, body_size, rgb(c["ink"]), bg=rgb(c["bg"]))
            if not fits(str(val), body_size, col_ws[j] - 0.16):
                issues.append(f"第 {i} 行第 {j + 1} 列放不下: {val}")

    # 行分隔线：每行下边一条细线（表头下方的线由黑底本身承担）
    for i in range(1, nrow):
        for j in range(ncol):
            _cell_bottom_border(table.cell(i, j), c["grid"], 0.75)

    # 合计行：加粗 + 上方一道深色线，和明细分开
    last = rows[-1]
    if any(w in str(last[0]).lower() for w in _TOTAL_WORDS):
        for j in range(ncol):
            cell = table.cell(nrow - 1, j)
            for run in cell.text_frame.paragraphs[0].runs:
                run.font.bold = True
            _cell_bottom_border(cell, c["ink"], 1.25)

    if spec.get("footer"):
        _text(s, MX, 6.35, CW, 0.4, spec["footer"], theme["sizes"]["small"], rgb(c["muted"]), font=f["cn"])
    return issues


LAYOUTS = {
    "L01_cover": L01_cover,
    "L02_conclusion": L02_conclusion,
    "L03_three_col": L03_three_col,
    "L04_bars": L04_bars,
    "L05_flow": L05_flow,
    "L06_matrix": L06_matrix,
    "L07_risks": L07_risks,
    "L08_steps": L08_steps,
    "L09_big_number": L09_big_number,
    "L10_compare": L10_compare,
    "L11_table": L11_table,
}


def _split_title(title: str, max_chars: int) -> list[str]:
    """封面标题过长时折成两行（中文按字数近似切）。"""
    if len(title) <= max_chars:
        return [title]
    mid = len(title) // 2
    return [title[:mid], title[mid:]]


def render_layout(slide, spec: dict[str, Any], theme: dict) -> list[str]:
    """画一页，返回版式层面的问题（空列表 = 没问题）。"""
    _bg(slide, theme)
    name = spec.get("layout")
    fn = LAYOUTS.get(name)
    if fn is None:
        return [f"未知版式: {name}（可用: {', '.join(LAYOUTS)}）"]
    return fn(slide, spec, theme)
