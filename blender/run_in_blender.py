"""Run one of the build_*.py asset scripts inside Blender via the MCP socket.

Usage:  python blender/run_in_blender.py blender/build_core.py

The target script is executed inside the running Blender with a synthetic __file__
so it can locate its sibling modules, and its stdout is returned.
"""
import os
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import mcp_client as m  # noqa: E402


def run(script_path, timeout=300):
    script_path = os.path.abspath(script_path)
    with open(script_path, "r", encoding="utf-8") as f:
        src = f.read()
    payload = (
        "import importlib, sys, os\n"
        "sys.path.insert(0, os.path.dirname(%r))\n"
        "import lib_build\n"
        "importlib.reload(lib_build)\n"
        "_SRC = %r\n"
        "_FILE = %r\n"
        "g = {'__name__': '__main__', '__file__': _FILE}\n"
        "exec(compile(_SRC, _FILE, 'exec'), g)\n"
        "print('DONE')\n"
    ) % (script_path, src, script_path)
    return m.code(payload, timeout=timeout)


if __name__ == "__main__":
    if len(sys.argv) < 2:
        print("usage: python blender/run_in_blender.py <script.py>")
        raise SystemExit(2)
    res = run(sys.argv[1])
    r = res.get("result", res)
    if isinstance(r, dict):
        print(r.get("result", r))
    else:
        print(r)

