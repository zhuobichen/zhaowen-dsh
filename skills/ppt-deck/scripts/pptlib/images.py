"""MiniMax 生图。

**与改造前的差别**：原来走 GPT-Image2（`{base}/images/generations`，
OpenAI 兼容），key 在 `IMAGE_API_KEY` 环境变量。现在改 MiniMax：

    POST {baseUrl}/image_generation
    {model: "image-01", prompt, aspect_ratio, n}
    → base_resp.status_code 为 0 才算成功（HTTP 200 也可能是业务失败）
    → data.image_base64 或 data.image_urls

**为什么换**：MiniMax 是纯 HTTP、可并发、产物不带水印；GPT-Image2 那条
需要另一个站点的 key。且按你的要求，组装不再调 GPT，生图也不再依赖它。

key 的位置沿用本机既有约定：`qchat-cli/private/minimax.config.json`
（不进 git），或环境变量 `MINIMAX_API_KEY` 覆盖。
"""

from __future__ import annotations

import base64
import json
import os
import urllib.error
import urllib.request
from concurrent.futures import ThreadPoolExecutor, as_completed
from pathlib import Path

from .decks import parse_prompts

DEFAULT_CONFIG = Path(
    r"D:\github_project\ZhaoWen_GitHub维护\qchat-cli\private\minimax.config.json"
)
DEFAULT_BASE = "https://api.minimaxi.com/v1"
DEFAULT_MODEL = "image-01"


def load_config() -> dict:
    """读 key 与端点。环境变量优先，其次配置文件。"""
    key = os.environ.get("MINIMAX_API_KEY", "").strip()
    base = os.environ.get("MINIMAX_BASE_URL", "").strip()
    model = os.environ.get("MINIMAX_MODEL", "").strip()

    cfg_path = Path(os.environ.get("MINIMAX_CONFIG", str(DEFAULT_CONFIG)))
    file_cfg: dict = {}
    if cfg_path.exists():
        try:
            file_cfg = json.loads(cfg_path.read_text(encoding="utf-8"))
        except Exception:  # noqa: BLE001 — 配置坏了当没有
            file_cfg = {}

    return {
        "api_key": key or str(file_cfg.get("apiKey", "")).strip(),
        "base": (base or str(file_cfg.get("baseUrl", DEFAULT_BASE))).rstrip("/"),
        "fallback": str(file_cfg.get("baseUrlFallback", "")).rstrip("/"),
        "model": model or str(file_cfg.get("model", DEFAULT_MODEL)),
        "config_path": str(cfg_path),
    }


def _call_once(base: str, cfg: dict, prompt: str, aspect: str, timeout: int = 300) -> bytes:
    payload = {
        "model": cfg["model"],
        "prompt": prompt,
        "aspect_ratio": aspect,
        "n": 1,
        "response_format": "base64",
    }
    req = urllib.request.Request(
        f"{base}/image_generation",
        data=json.dumps(payload).encode("utf-8"),
        headers={
            "Authorization": f"Bearer {cfg['api_key']}",
            "Content-Type": "application/json",
        },
        method="POST",
    )
    with urllib.request.urlopen(req, timeout=timeout) as resp:
        body = json.loads(resp.read().decode("utf-8"))

    # MiniMax 用 HTTP 200 + base_resp 表达业务失败
    status = (body.get("base_resp") or {}).get("status_code")
    if status not in (0, None):
        msg = (body.get("base_resp") or {}).get("status_msg", "")
        raise RuntimeError(f"MiniMax 业务错误 {status}: {msg}")

    data = body.get("data") or {}
    b64s = data.get("image_base64") or []
    if b64s:
        return base64.b64decode(b64s[0])

    urls = data.get("image_urls") or []
    if urls:
        with urllib.request.urlopen(urls[0], timeout=120) as r:
            return r.read()

    raise RuntimeError(f"响应里没有图片: {json.dumps(body, ensure_ascii=False)[:200]}")


def generate_image(cfg: dict, prompt: str, aspect: str) -> bytes:
    """调一次；主域名失败退备用域名（国内站与 .chat 是两套网关）。"""
    errors: list[str] = []
    for base in [cfg["base"]] + ([cfg["fallback"]] if cfg["fallback"] else []):
        try:
            return _call_once(base, cfg, prompt, aspect)
        except Exception as e:  # noqa: BLE001 — 换域名重试
            errors.append(f"{base}: {e}")
    raise RuntimeError("; ".join(errors))


def _ext_of(raw: bytes) -> str:
    """按魔数判断真实格式。

    **实测：MiniMax 返回的是 JPEG，不是 PNG**（`ffd8ffe0 ... JFIF`），
    即使请求里没指定格式。第一版直接把字节写成 `.png`，
    文件能打开但扩展名与内容不符——python-pptx 读得出来是运气好。
    """
    if raw[:8] == b"\x89PNG\r\n\x1a\n":
        return ".png"
    if raw[:3] == b"\xff\xd8\xff":
        return ".jpg"
    if raw[:4] == b"RIFF" and raw[8:12] == b"WEBP":
        return ".webp"
    return ".png"  # 认不出就按 png 存，至少能打开


def generate_images(
    page_dir: str,
    components: list[str] | None = None,
    aspect: str = "16:9",
    force: bool = False,
    workers: int = 4,
) -> dict:
    """给一页生成所有缺的图。**已存在的不重生成**，除非 force。

    返回值如实报告每个组件的结果——不把失败吞成"跳过"。

    `workers`：并发生图的线程数。默认 4。**串行是真的慢**——一页 2 张、10 页的
    deck 是 20 次调用，每次 20–60 秒，串行能到 10 分钟以上；4 路并发约 3 分钟。
    传 `workers=1` 退回串行（调试用）。
    """
    cfg = load_config()
    if not cfg["api_key"]:
        return {
            "ok": False,
            "error": (
                "没有 MiniMax API Key。设置环境变量 MINIMAX_API_KEY，"
                f"或在 {cfg['config_path']} 里填 apiKey。"
            ),
        }

    d = Path(page_dir)
    prompts = parse_prompts(str(d))
    if not prompts:
        return {"ok": False, "error": f"{d} 下没有 prompts/*.md"}

    todo = components or list(prompts)
    unknown = [c for c in todo if c not in prompts]
    if unknown:
        return {"ok": False, "error": f"没有这些组件的提示词: {unknown}", "available": sorted(prompts)}

    results: list[dict] = []
    pending: list[str] = []
    for cid in todo:
        existing = _find_image(d, cid)
        if existing and not force:
            results.append({"component": cid, "status": "skipped", "reason": "已存在", "path": str(existing)})
        else:
            pending.append(cid)

    def work(cid: str) -> dict:
        try:
            raw = generate_image(cfg, prompts[cid]["prompt"], aspect)
            out = d / f"{cid}{_ext_of(raw)}"
            out.write_bytes(raw)
            return {"component": cid, "status": "generated", "path": str(out),
                    "bytes": len(raw), "ext": out.suffix}
        except Exception as e:  # noqa: BLE001 — 单个失败不中断其余
            return {"component": cid, "status": "failed", "error": str(e)[:300]}

    if pending and workers > 1:
        # 单张失败不能让整批崩：每个 future 自己捕获异常。
        with ThreadPoolExecutor(max_workers=min(workers, len(pending))) as pool:
            futures = {pool.submit(work, cid): cid for cid in pending}
            for fut in as_completed(futures):
                results.append(fut.result())
        # 并发完成顺序不定，按原 todo 顺序重排，便于对照
        order = {c: i for i, c in enumerate(todo)}
        results.sort(key=lambda r: order.get(r["component"], 999))
    else:
        for cid in pending:
            results.append(work(cid))

    ok_n = sum(1 for r in results if r["status"] == "generated")
    fail_n = sum(1 for r in results if r["status"] == "failed")
    return {
        "ok": fail_n == 0,
        "page": d.name,
        "generated": ok_n,
        "failed": fail_n,
        "skipped": sum(1 for r in results if r["status"] == "skipped"),
        "workers": min(workers, len(pending)) if (pending and workers > 1) else 1,
        "results": results,
    }


def _find_image(page_dir: Path, component_id: str) -> Path | None:
    """找某组件已有的图，任意受支持扩展名。"""
    for ext in (".png", ".jpg", ".jpeg", ".webp"):
        p = page_dir / f"{component_id}{ext}"
        if p.exists():
            return p
    return None
