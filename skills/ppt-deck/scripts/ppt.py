#!/usr/bin/env python
"""ppt-deck 命令行：把原来 ppt-control 的 MCP 工具收成子命令。

**为什么从 MCP 改成 CLI。** 原来这 11 个能力挂在 MCP server 上，要一个常驻进程 +
一套协议 + 一份工具 schema 才能用。实际上它们就是"读目录 / 校验 JSON / 跑一次
python-pptx / 调一次 soffice"——CLI 子命令足够，少一层进程，也就少一处会挂的东西。
Agent 直接 `python scripts/ppt.py render deck.json`。

约定：**所有子命令都往 stdout 打 JSON**（`ensure_ascii=False`），退出码 0/1 表示
结果 ok 与否。这样 agent 不用解析人类可读文本，也能按退出码判断失败。

用法：
    python scripts/ppt.py themes
    python scripts/ppt.py list --root 京津冀平台ppt
    python scripts/ppt.py pages 京津冀平台ppt
    python scripts/ppt.py check 京津冀平台ppt/02_xxx
    python scripts/ppt.py images 京津冀平台ppt/02_xxx --force
    python scripts/ppt.py validate deck.json
    python scripts/ppt.py render deck.json --out 成品/
    python scripts/ppt.py preview 成品/deck.pptx --out _preview/
    python scripts/ppt.py scan build.py
    python scripts/ppt.py run build.py 京津冀平台ppt/02_xxx
"""

from __future__ import annotations

import argparse
import json
import sys
from pathlib import Path

# Windows 下 Python 往管道写默认用 cp936，中文会变成乱码（本机踩过）。
# 统一强制 UTF-8：调用方（DSH 的 bash / rope）按 UTF-8 解码就对了。
for stream in (sys.stdout, sys.stderr):
    try:
        stream.reconfigure(encoding="utf-8")
    except Exception:  # noqa: BLE001 — 老 Python 或被重定向时忽略
        pass

# 允许 `python scripts/ppt.py ...`：把 scripts/ 放进 sys.path，`import pptlib` 才找得到
sys.path.insert(0, str(Path(__file__).resolve().parent))

from pptlib import decks, guard, images, preview, render  # noqa: E402


def dump(value: object) -> int:
    """打 JSON 并按 ok 决定退出码。"""
    print(json.dumps(value, ensure_ascii=False, indent=2))
    ok = True
    if isinstance(value, dict) and "ok" in value:
        ok = bool(value["ok"])
    return 0 if ok else 1


def read_text(path_or_dash: str) -> str:
    if path_or_dash == "-":
        return sys.stdin.read()
    return Path(path_or_dash).read_text(encoding="utf-8")


def main(argv: list[str] | None = None) -> int:
    parser = argparse.ArgumentParser(prog="ppt.py", description="PPT 制作工具链（版式引擎 / 校验 / 预览 / 生图 / 审查）")
    sub = parser.add_subparsers(dest="cmd", required=True)

    sub.add_parser("themes", help="列出可用主题")

    p_list = sub.add_parser("list", help="列出专题（含 *_PPT制作指南.md 的目录）")
    p_list.add_argument("--root", default=".")

    p_pages = sub.add_parser("pages", help="列出一个专题下的页")
    p_pages.add_argument("deck")

    p_check = sub.add_parser("check", help="一页缺什么（ready=true 才能交）")
    p_check.add_argument("page_dir")

    p_img = sub.add_parser("images", help="按 prompts/ 给一页生图（MiniMax）")
    p_img.add_argument("page_dir")
    p_img.add_argument("--components", default="", help="逗号分隔；默认全部")
    p_img.add_argument("--aspect", default="16:9")
    p_img.add_argument("--force", action="store_true")
    p_img.add_argument("--workers", type=int, default=4, help="并发生图线程数，1=串行（默认 4）")

    p_val = sub.add_parser("validate", help="校验 deck.json 的结构")
    p_val.add_argument("deck_json")

    p_render = sub.add_parser("render", help="deck.json → pptx（含回读校验）")
    p_render.add_argument("deck_json")
    p_render.add_argument("--out", default=".", help="输出目录；deck.json 里的相对图路径也按它解析")

    p_prev = sub.add_parser("preview", help="pptx → 每页 PNG（自己调 soffice，绕开 profile 坑）")
    p_prev.add_argument("pptx")
    p_prev.add_argument("--out", default="_preview")
    p_prev.add_argument("--scale", type=float, default=1.6)

    p_scan = sub.add_parser("scan", help="静态审查 python-pptx 代码（跑之前先审）")
    p_scan.add_argument("code_file", help="文件路径，或 - 表示 stdin")

    p_run = sub.add_parser("run", help="在受限解释器里执行组装代码")
    p_run.add_argument("code_file")
    p_run.add_argument("page_dir")
    p_run.add_argument("--filename", default="build.py")
    p_run.add_argument("--timeout", type=int, default=300)

    args = parser.parse_args(argv)

    if args.cmd == "themes":
        return dump({"ok": True, "themes": render.list_themes()})

    if args.cmd == "list":
        items = decks.scan_decks(args.root)
        # 传进来的 root 本身就是一个专题时（指南在 root/<页>/ 下），
        # scan_decks 会因为"祖父目录 == root"而返回空——那是对的（它找的是专题），
        # 但用户想要的显然是"这一套里有哪些专题"。所以这里退一步把 root 当专题报出去。
        if not items:
            pages = decks.scan_pages(args.root)
            if pages:
                items = [{"deck": Path(args.root).resolve().name, "path": str(Path(args.root).resolve()), "pages": len(pages), "note": "root 本身就是一个专题"}]
        return dump({"ok": True, "count": len(items), "decks": items})

    if args.cmd == "pages":
        items = decks.scan_pages(args.deck)
        return dump({"ok": True, "deck": args.deck, "count": len(items), "pages": items})

    if args.cmd == "check":
        return dump(decks.check_page(args.page_dir))

    if args.cmd == "images":
        components = [c.strip() for c in args.components.split(",") if c.strip()] or None
        return dump(
            images.generate_images(
                args.page_dir,
                components=components,
                aspect=args.aspect,
                force=args.force,
                workers=args.workers,
            )
        )

    if args.cmd == "validate":
        deck = json.loads(Path(args.deck_json).read_text(encoding="utf-8"))
        issues = render.validate(deck)
        return dump({"ok": not issues, "count": len(issues), "issues": issues})

    if args.cmd == "render":
        deck_path = Path(args.deck_json)
        deck = json.loads(deck_path.read_text(encoding="utf-8"))
        # base_dir 传 deck.json 所在目录：图片路径先在这里找，
        # 再退回 --out。渲染到别的目录时才不会找不到图。
        return dump(render.render(deck, args.out, base_dir=str(deck_path.parent)))

    if args.cmd == "preview":
        return dump(preview.preview(args.pptx, args.out, scale=args.scale))

    if args.cmd == "scan":
        return dump(guard.scan_code(read_text(args.code_file)))

    if args.cmd == "run":
        return dump(guard.run_code(read_text(args.code_file), args.page_dir, filename=args.filename, timeout=args.timeout))

    return 2


if __name__ == "__main__":
    raise SystemExit(main())
