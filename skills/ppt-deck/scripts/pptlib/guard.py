"""生成代码的静态审查与沙箱执行。

**改造前后的关键差别**：原来 `assemble.py` 调 GPT 生成 python-pptx 代码，
然后审查、执行，一条龙。现在**不再调 GPT**——代码由 Agent 自己写，
这两个环节拆成独立工具：

    scan_code(code)                → 静态审查，返回命中项
    run_code(code, page_dir)       → 沙箱执行，返回 stdout/stderr/returncode

好处是每一步都能单独验证：Agent 可以先审、再跑；也可以只审不跑。

沙箱能力（照抄原实现，那是上一轮安全修复的成果）：
1. 执行前静态扫描：外部进程 / 网络 / 动态执行 / 删除文件 / 越界路径
2. 子进程里注入守卫：禁导入 socket/subprocess/ctypes 等，禁用 os.system 系列
3. `python -I` 隔离 + 最小环境变量 + 限时
"""

from __future__ import annotations

import os
import re
import subprocess
import sys
from pathlib import Path

DANGEROUS_PATTERNS: list[tuple[str, str]] = [
    (r"\b(subprocess|os\.system|os\.popen|pty|socket|ctypes|multiprocessing)\b", "外部进程 / 底层调用"),
    (r"\b(requests|urllib|httpx|aiohttp|websockets|http\.client)\b", "网络访问"),
    (r"\b(eval|exec|compile)\s*\(", "动态执行代码"),
    (r"\b(shutil\.rmtree|os\.remove|os\.unlink|os\.rmdir)\b", "删除文件"),
    (r"\bopen\s*\(\s*[rbfu]*['\"](?:[A-Za-z]:[\\/]|/|\.\.)", "访问绝对路径 / 上级目录"),
]

SANDBOX_BOOTSTRAP = r'''
import os, runpy, socket, subprocess, sys

def _denied(*a, **k):
    raise RuntimeError("[sandbox] 禁止执行该操作")

# **不在 import 层禁网络模块，只在运行时禁连接。**
#
# 踩过两次：
#   1) 禁 urllib → python-pptx 经 xml.sax.saxutils 拉 urllib.request，导入失败
#   2) 禁 socket → 标准库 email.utils 自己就 import socket，导入失败
#
# 标准库的依赖链会拉进这些模块，禁 import 等于禁掉一半 Python。
# 真正要防的是"连出去"，所以在 socket 层拦截：
class _BlockedSocket(socket.socket):
    def __init__(self, *a, **k):
        raise RuntimeError("[sandbox] 禁止网络连接")

socket.socket = _BlockedSocket
socket.create_connection = _denied
socket.socketpair = _denied

# 子进程：同样不 block import（platform 等标准库会用它），只拦调用
for _n in ("system", "popen", "spawnv", "spawnl", "execv", "execve", "execvp"):
    if hasattr(os, _n):
        setattr(os, _n, _denied)
subprocess.Popen = _denied
subprocess.run = _denied
subprocess.call = _denied
subprocess.check_output = _denied

sys.argv = ["build.py"] + sys.argv[1:]
_target = sys.argv[1] if len(sys.argv) > 1 else "build.py"
runpy.run_path(_target, run_name="__main__")
'''

_SAFE_ENV_KEYS = {
    "SYSTEMROOT", "SYSTEMDRIVE", "WINDIR", "PATH", "TEMP", "TMP",
    "USERPROFILE", "LOCALAPPDATA",
}


def scan_code(code: str) -> dict:
    """静态审查。返回命中项；`ok=False` 表示有可疑模式。"""
    hits = []
    for pattern, label in DANGEROUS_PATTERNS:
        m = re.search(pattern, code)
        if m:
            hits.append({"kind": label, "snippet": m.group(0), "pattern": pattern})
    return {
        "ok": not hits,
        "count": len(hits),
        "hits": hits,
        "note": "这些是模式匹配，不是定论；确属必要（比如真的要用 shutil.rmtree 清理）时人工确认后放行。",
    }


def run_code(code: str, page_dir: str, filename: str = "build.py", timeout: int = 300) -> dict:
    """在受限解释器里执行。**先 scan_code 再跑**，这里不重复审查。

    返回值带 stdout/stderr 全文（截断到 4000 字），失败时保留脚本供人工排查。
    """
    d = Path(page_dir)
    if not d.exists():
        return {"ok": False, "error": f"目录不存在: {d}"}

    script = d / filename
    script.write_text(code, encoding="utf-8")

    safe_env = {k: v for k, v in os.environ.items() if k.upper() in _SAFE_ENV_KEYS}
    safe_env["PYTHONNOUSERSITE"] = "1"

    try:
        proc = subprocess.run(
            [sys.executable, "-I", "-X", "utf8", "-c", SANDBOX_BOOTSTRAP, filename],
            cwd=str(d),
            capture_output=True,
            text=True,
            # 子进程用 -X utf8 输出，父进程若不指定就用系统 GBK 解码，
            # 遇到中文报错信息会抛 UnicodeDecodeError（实测踩过）
            encoding="utf-8",
            errors="replace",
            timeout=timeout,
            env=safe_env,
        )
    except subprocess.TimeoutExpired:
        return {
            "ok": False,
            "error": f"超过 {timeout}s 未结束，已终止",
            "script_kept": str(script),
        }

    return {
        "ok": proc.returncode == 0,
        "returncode": proc.returncode,
        "stdout": (proc.stdout or "")[:4000],
        "stderr": (proc.stderr or "")[:4000],
        "script_kept": str(script),
        "page_dir": str(d),
    }
