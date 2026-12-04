r"""把 pptx 渲染成 PNG，用来看实际排版。

## 为什么要这个工具

`office_render` 在本机一直报 `LibreOffice conversion failed`。排查下来**不是没装**：

    C:\Program Files\LibreOffice\program\soffice.exe   存在

真正的原因是 **soffice 的默认 profile 目录写不进去**：

    ~/.config 存在，但 mkdir ~/.config/libreoffice → Permission denied

soffice 启动时建不了 profile，**静默失败**（exit 0、无输出、无产物）。
`office_render` 内部调 soffice 时没指定 profile，所以也失败。

## 解法

自己调 soffice，用 `-env:UserInstallation` 把 profile 指到工作区（可写），
再用 `pypdfium2` 把 PDF 转 PNG。这两步都实测可行。

## 依赖

- LibreOffice（soffice.exe）
- pypdfium2（`uv pip install pypdfium2`，约 5MB）
"""

from __future__ import annotations

import os
import subprocess
import sys
from pathlib import Path

SOFFICE_CANDIDATES = [
    r"C:\Program Files\LibreOffice\program\soffice.exe",
    r"C:\Program Files (x86)\LibreOffice\program\soffice.exe",
]


def find_soffice() -> str | None:
    for p in SOFFICE_CANDIDATES:
        if Path(p).exists():
            return p
    return None


def to_pdf(pptx: str, out_dir: str, profile_dir: str | None = None, timeout: int = 180) -> dict:
    """soffice → PDF。profile 指到可写目录是关键。"""
    soffice = find_soffice()
    if not soffice:
        return {"ok": False, "error": "找不到 soffice.exe"}

    out = Path(out_dir)
    out.mkdir(parents=True, exist_ok=True)
    # profile 必须 **绝对路径** 再拼 file:/// URI。
    # 用相对路径会拼成 file:///_tmp/_lo_profile（根下的 /_tmp，不存在），
    # soffice 随后报 libpng error: Write Error——错误信息完全指不到真因。
    #
    # profile 放在 out_dir 里（而不是它的旁边）：一次预览产生的可弃物
    # （profile + 导出用的临时目录 + PDF + PNG）就全在同一棵树下，
    # 用户想清理时删一个目录就够。
    profile = Path(profile_dir or (out / "_soffice_tmp" / "profile")).resolve()
    profile.mkdir(parents=True, exist_ok=True)
    profile_uri = "file:///" + profile.as_posix().lstrip("/")

    cmd = [
        soffice,
        "--headless",
        "--norestore",
        f"-env:UserInstallation={profile_uri}",
        "--convert-to",
        "pdf",
        "--outdir",
        str(out.resolve()),
        str(Path(pptx).resolve()),
    ]

    # **必须给 soffice 一个可写的 TMP/TEMP。**
    # LibreOffice 导出 PDF 时先写到临时目录再挪过去；在某些受限环境里
    # （比如 Agent 的沙箱 shell）系统 %TEMP% 是不可写的，soffice 会报
    # `impl_store ... Io Write Code:16`——看着像"输出目录不可写"，其实不是。
    # 这里把 TMP/TEMP 指到输出目录下的私有 scratch，哪都能跑。
    scratch = out / "_soffice_tmp"
    scratch.mkdir(parents=True, exist_ok=True)
    env = {**os.environ, "TMP": str(scratch.resolve()), "TEMP": str(scratch.resolve())}

    try:
        proc = subprocess.run(cmd, capture_output=True, text=True, timeout=timeout,
                              encoding="utf-8", errors="replace", env=env)
    except subprocess.TimeoutExpired:
        return {"ok": False, "error": f"soffice 超过 {timeout}s"}

    pdf = out / (Path(pptx).stem + ".pdf")
    if not pdf.exists():
        return {
            "ok": False,
            "error": "soffice 没产出 PDF（通常是 profile 不可写，检查 -env:UserInstallation）",
            "stdout": (proc.stdout or "")[:600],
            "stderr": (proc.stderr or "")[:600],
        }
    return {"ok": True, "pdf": str(pdf), "size_kb": round(pdf.stat().st_size / 1024, 1)}


def to_png(pdf: str, out_dir: str, scale: float = 1.6) -> dict:
    """PDF → 每页一张 PNG。"""
    try:
        import pypdfium2 as pdfium
    except ImportError:
        return {"ok": False, "error": "缺 pypdfium2：uv pip install pypdfium2"}

    out = Path(out_dir)
    out.mkdir(parents=True, exist_ok=True)
    doc = pdfium.PdfDocument(pdf)
    pages = []
    for i in range(len(doc)):
        pil = doc[i].render(scale=scale).to_pil()
        p = out / f"p{i + 1}.png"
        pil.save(p)
        pages.append({"page": i + 1, "path": str(p), "size": pil.size, "kb": p.stat().st_size // 1024})
    return {"ok": True, "count": len(pages), "pages": pages}


def preview(pptx: str, out_dir: str = "_preview", scale: float = 1.6) -> dict:
    """一步到位：pptx → pdf → 每页 png。"""
    r = to_pdf(pptx, out_dir)
    if not r["ok"]:
        return r
    png = to_png(r["pdf"], out_dir, scale=scale)
    if not png["ok"]:
        return png
    return {"ok": True, "pdf": r["pdf"], "images": png["pages"], "count": png["count"]}


if __name__ == "__main__":
    if len(sys.argv) < 2:
        print("用法: python -m ppt_mcp.preview <pptx> [out_dir]")
        raise SystemExit(1)
    res = preview(sys.argv[1], sys.argv[2] if len(sys.argv) > 2 else "_preview")
    print(res if not res.get("ok") else f"ok: {res['count']} 页 → {res['pdf']}")
