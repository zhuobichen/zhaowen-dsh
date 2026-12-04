"""deck.json → pptx。

三条流水线，每一条都能单独跑：

    validate(deck)   结构校验：主题存在、版式存在、必需字段齐全
    render(deck)     渲染，顺便收集版式问题（溢出等）
    verify(pptx)     渲染后回读：页数、标题、备注真的写进去了吗

**为什么回读。** 生成成功不等于写对。原来 `prs.save()` 不报错就当作成功，
但页数少一页、备注没写、图片路径错了，save 都不会报。回读是唯一能确认的手段
（借鉴 ppt-agent 的 grounded reflection）。
"""

from __future__ import annotations

import json
import os
from pathlib import Path
from typing import Any

from pptx import Presentation
from pptx.util import Inches

from .layouts import SW, SH, LayoutError, render_layout


def _themes_dir() -> Path:
    """主题目录：环境变量优先，其次从本文件往上找 `themes/`。

    这个技能是从 PPT_Control 项目搬过来的，原来写死 `parent.parent / themes`；
    搬到这里后目录深度变了，所以改成"往上找"，以后挪位置也不会失效。
    """
    override = os.environ.get("PPT_THEMES_DIR", "").strip()
    if override:
        return Path(override)
    for parent in Path(__file__).resolve().parents:
        candidate = parent / "themes"
        if candidate.is_dir():
            return candidate
    return Path(__file__).resolve().parents[2] / "themes"


THEMES_DIR = _themes_dir()


def load_theme(theme_id: str) -> dict:
    path = THEMES_DIR / f"{theme_id}.json"
    if not path.exists():
        available = sorted(p.stem for p in THEMES_DIR.glob("*.json"))
        raise FileNotFoundError(f"主题不存在: {theme_id}（可用: {available}）")
    return json.loads(path.read_text(encoding="utf-8"))


def list_themes() -> list[dict]:
    out = []
    for p in sorted(THEMES_DIR.glob("*.json")):
        d = json.loads(p.read_text(encoding="utf-8"))
        out.append(
            {
                "id": d["id"],
                "name": d["name"],
                "source": d.get("source", ""),
                "fit": d.get("fit", []),
                "accent": d["colors"]["accent"],
                "bg": d["colors"]["bg"],
            }
        )
    return out


def validate(deck: dict) -> list[str]:
    """结构校验。返回问题列表，空表示可以渲染。"""
    issues: list[str] = []
    if not deck.get("theme"):
        issues.append("缺 theme 字段")
    else:
        try:
            load_theme(deck["theme"])
        except FileNotFoundError as e:
            issues.append(str(e))

    slides = deck.get("slides") or []
    if not slides:
        issues.append("slides 为空")

    required = {
        "L01_cover": ["title"],
        "L02_conclusion": ["title", "items"],
        "L03_three_col": ["title", "items"],
        "L04_bars": ["title", "items"],
        "L05_flow": ["title", "rows"],
        "L06_matrix": ["title", "quads"],
        "L07_risks": ["title", "items"],
        "L08_steps": ["title", "items"],
        "L09_big_number": ["value"],
        "L10_compare": ["title", "columns"],
        "L11_table": ["title", "headers", "rows"],
    }
    for i, s in enumerate(slides, 1):
        layout = s.get("layout")
        if layout not in required:
            issues.append(f"第 {i} 页版式未知: {layout}")
            continue
        missing = [k for k in required[layout] if k not in s]
        if missing:
            issues.append(f"第 {i} 页（{layout}）缺字段: {missing}")
    return issues


def render(deck: dict, out_dir: str, base_dir: str | None = None) -> dict:
    """渲染。返回 {ok, path, slides, issues}。

    `base_dir` 是 deck.json 所在目录，用来解析图片的相对路径。
    **不给就按 out_dir 解析**——那在"渲染到另一个目录"时必然找不到图
    （实测：deck.json 和 png 同目录、--out 指到别处 → FileNotFoundError）。

    解析顺序：绝对路径 → base_dir → out_dir。
    """
    issues = validate(deck)
    if issues:
        return {"ok": False, "errors": issues}

    theme = load_theme(deck["theme"])
    prs = Presentation()
    prs.slide_width = Inches(SW)
    prs.slide_height = Inches(SH)

    out_path = Path(out_dir)
    base_path = Path(base_dir) if base_dir else out_path

    def resolve_image(raw: str) -> str:
        p = Path(raw)
        if p.is_absolute():
            return str(p)
        for cand in (base_path / p, out_path / p):
            if cand.exists():
                return str(cand)
        return str(out_path / p)  # 都不在就按 out 拼，让 pptx 报出原始错误

    layout_issues: list[str] = []
    layout_errors: list[str] = []
    for i, raw in enumerate(deck["slides"], 1):
        spec = dict(raw)
        if spec.get("image"):
            spec["image"] = resolve_image(spec["image"])

        slide = prs.slides.add_slide(prs.slide_layouts[6])
        notes = spec.get("notes", "")
        if notes:
            slide.notes_slide.notes_text_frame.text = notes
        try:
            for msg in render_layout(slide, spec, theme):
                layout_issues.append(f"第 {i} 页: {msg}")
        except LayoutError as e:
            # 这页是空的，不是"有点瑕疵"——必须让 ok 变 false。
            # 否则会出现最坏的结果：页面空白、报告说成功。
            layout_errors.append(f"第 {i} 页（{spec.get('layout')}）: {e}")

    out = out_path / (deck.get("filename") or f"{deck.get('title', 'deck')}.pptx")
    out.parent.mkdir(parents=True, exist_ok=True)
    prs.save(str(out))

    v = verify(str(out), expected_slides=len(deck["slides"]))
    return {
        "ok": v["ok"] and not layout_errors,
        "path": str(out),
        "slides": v["slides"],
        "issues": layout_issues,
        "errors": layout_errors,
        "verify": v,
    }


def verify(pptx_path: str, expected_slides: int | None = None) -> dict:
    """回读：页数、每页形状数、是否写了备注。"""
    prs = Presentation(pptx_path)
    n = len(prs.slides._sldIdLst)
    details = []
    for i, s in enumerate(prs.slides, 1):
        has_notes = bool(s.has_notes_slide and s.notes_slide.notes_text_frame.text.strip())
        titles = [
            sh.text_frame.text.split("\n")[0][:24]
            for sh in s.shapes
            if sh.has_text_frame and sh.text_frame.text.strip()
        ]
        details.append(
            {
                "slide": i,
                "shapes": len(s.shapes),
                "pics": sum(1 for sh in s.shapes if sh.shape_type == 13),
                "has_notes": has_notes,
                "first_text": titles[0] if titles else "",
            }
        )

    problems = []
    if expected_slides is not None and n != expected_slides:
        problems.append(f"页数不符: 期望 {expected_slides}，实际 {n}")
    no_notes = [d["slide"] for d in details if not d["has_notes"]]
    if no_notes:
        problems.append(f"这些页没有演讲备注: {no_notes}")

    return {
        "ok": not problems,
        "slides": n,
        "details": details,
        "problems": problems,
        "size_kb": round(Path(pptx_path).stat().st_size / 1024, 1),
    }
