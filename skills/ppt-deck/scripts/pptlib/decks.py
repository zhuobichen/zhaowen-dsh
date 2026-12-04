"""PPT 专题与页面的扫描、缺件检查。

一个「专题」= 一个目录（如 `京津冀平台ppt/`），里面有若干页；
一个「页」= 专题下的一个子目录，含：

    02_完善措施量化评估/
    ├── 02_完善措施量化评估_PPT制作指南.md   ← 必需，`@prompt:component-x` 引用组件
    ├── 02_讲稿_完善措施量化评估.md          ← 讲稿
    ├── prompts/component-a.md               ← 画图提示词（frontmatter + 英文正文）
    ├── component-a.png                      ← 生成的图
    └── 02_完善措施量化评估.pptx              ← 组装产物

**改造前后的差别**：原来靠 `generate.py` 的 `sys.exit(1)` 报错、
靠人记"这一页还缺讲稿"。现在这些判断变成可调用的函数，
返回结构化结果，Agent 不用读源码就知道缺什么。
"""

from __future__ import annotations

import re
from pathlib import Path

GUIDE_GLOB = "*_PPT制作指南.md"
_REF = re.compile(r"@prompt:(component-\w+)")
_FM = re.compile(r"^---\s*\n(.*?)\n---\s*\n(.*)", re.DOTALL)

# 图不一定是 png：MiniMax 返回 JPEG（实测 ffd8ffe0），GPT-Image2 返回 png。
IMAGE_EXTS = (".png", ".jpg", ".jpeg", ".webp")


def _has_image(page_dir: Path, component_id: str) -> bool:
    return any((page_dir / f"{component_id}{e}").exists() for e in IMAGE_EXTS)


def scan_decks(root: str = ".") -> list[dict]:
    """列出所有含制作指南的专题目录。

    判据是「目录下有 `*_PPT制作指南.md`」，不靠目录名猜——
    原来只看 `*ppt/` 命名约定，换个名字就扫不到。

    层级：专题 / 页 / 指南。所以指南的**祖父目录**才是专题
    （第一版写成父目录，结果一个专题都扫不到，`decks: []`）。
    """
    base = Path(root).resolve()
    decks: dict[str, dict] = {}
    for guide in sorted(base.glob(f"**/{GUIDE_GLOB}")):
        deck = guide.parent.parent
        if deck == base or base not in deck.parents:
            continue  # 指南直接放在根下，没有"专题"这一层
        decks[str(deck)] = {
            "deck": deck.name,
            "path": str(deck),
            "pages": len(scan_pages(str(deck))),
        }
    return list(decks.values())


def scan_pages(deck: str) -> list[dict]:
    """列出一个专题下的所有页（每个子目录一页）。"""
    base = Path(deck)
    pages: list[dict] = []
    for guide in sorted(base.glob(f"**/{GUIDE_GLOB}")):
        page_dir = guide.parent
        if page_dir == base:
            continue
        content = guide.read_text(encoding="utf-8")
        title_m = re.search(r"^# (.+)$", content, re.MULTILINE)
        num_m = re.match(r"(\d+)", guide.name)
        pages.append(
            {
                "page": num_m.group(1) if num_m else "??",
                "title": title_m.group(1) if title_m else guide.stem,
                "dir": str(page_dir),
                "guide": guide.name,
                "components": list(dict.fromkeys(_REF.findall(content))),
            }
        )
    return pages


def parse_prompts(page_dir: str) -> dict[str, dict]:
    """读页目录下 `prompts/*.md`，每个文件一个组件。

    格式与 `generate.py` 的 `parse_prompts_dir` 一致：
    frontmatter（id/title/usage/size）+ 英文提示词正文。
    """
    prompts_dir = Path(page_dir) / "prompts"
    out: dict[str, dict] = {}
    if not prompts_dir.exists():
        return out
    for f in sorted(prompts_dir.glob("*.md")):
        content = f.read_text(encoding="utf-8")
        m = _FM.match(content)
        if not m:
            out[f.stem] = {"id": f.stem, "title": f.stem, "prompt": content.strip(),
                           "file": f.name, "warning": "缺 frontmatter"}
            continue
        fm, body = m.group(1), m.group(2).strip()
        id_m = re.search(r"id:\s*(.*)", fm)
        title_m = re.search(r"title:\s*(.*)", fm)
        cid = id_m.group(1).strip() if id_m else f.stem
        out[cid] = {
            "id": cid,
            "title": title_m.group(1).strip() if title_m else cid,
            "file": f.name,
            "prompt": body,
            "prompt_length": len(body),
        }
    return out


def check_page(page_dir: str) -> dict:
    """一页缺什么。**这是原来最缺的那一环**——没有任何地方能回答
    「这一页能不能交了」。"""
    d = Path(page_dir)
    if not d.exists():
        return {"ok": False, "error": f"目录不存在: {d}"}

    guides = list(d.glob(GUIDE_GLOB))
    notes = list(d.glob("*讲稿*.md"))
    pptx = list(d.glob("*.pptx"))
    prompts = parse_prompts(str(d))

    # 指南里引用但缺提示词的组件 → 生图会失败
    referenced: list[str] = []
    if guides:
        referenced = list(dict.fromkeys(_REF.findall(guides[0].read_text(encoding="utf-8"))))
    missing_prompts = [c for c in referenced if c not in prompts]
    missing_images = [c for c in referenced if not _has_image(d, c)]
    orphan_prompts = [c for c in prompts if referenced and c not in referenced]

    issues: list[str] = []
    if not guides:
        issues.append("缺制作指南（*_PPT制作指南.md）")
    if not notes:
        issues.append("缺讲稿（*讲稿*.md）")
    if not prompts:
        issues.append("缺 prompts/ 目录或其中没有 .md")
    if missing_prompts:
        issues.append(f"指南引用了但无提示词: {', '.join(missing_prompts)}")
    if missing_images:
        issues.append(f"还没生成图: {', '.join(missing_images)}")
    if not pptx:
        issues.append("还没组装 pptx")

    return {
        "ok": True,
        "page": d.name,
        "ready": not issues,
        "components": sorted(prompts),
        "referenced": referenced,
        "missing_prompts": missing_prompts,
        "missing_images": missing_images,
        "orphan_prompts": orphan_prompts,
        "has_guide": bool(guides),
        "has_notes": bool(notes),
        "pptx": [p.name for p in pptx],
        "issues": issues,
    }
