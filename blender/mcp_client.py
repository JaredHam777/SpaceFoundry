"""Minimal client for the Blender MCP socket server on port 9876.

The server replies with a single JSON object and does not always send a trailing
newline, so we read until the buffer parses as JSON or the socket goes quiet.
"""
import json
import socket
import time


def send(command, timeout=180, port=9876, idle=1.5):
    s = socket.create_connection(("127.0.0.1", port), timeout=10)
    try:
        s.sendall((json.dumps(command) + "\n").encode("utf-8"))
        s.settimeout(timeout)
        buf = b""
        start = time.time()
        last = time.time()
        while True:
            try:
                chunk = s.recv(1 << 20)
                if not chunk:
                    break
                buf += chunk
                last = time.time()
                try:
                    return json.loads(buf.decode("utf-8", "replace"))
                except json.JSONDecodeError:
                    pass
            except socket.timeout:
                break
            # If we have bytes and the socket has gone quiet, try to parse and return.
            if buf and (time.time() - last) > idle:
                break
            if (time.time() - start) > timeout:
                break
        text = buf.decode("utf-8", "replace").strip()
        if not text:
            return {"status": "error", "result": "empty response"}
        try:
            return json.loads(text)
        except json.JSONDecodeError:
            return {"status": "ok", "result": text}
    finally:
        s.close()


def code(py_code, timeout=180):
    """Run arbitrary Python inside Blender and return the response dict."""
    return send({"type": "execute_code", "params": {"code": py_code}}, timeout=timeout)


def scene_info():
    return send({"type": "get_scene_info"})


if __name__ == "__main__":
    print(json.dumps(scene_info(), indent=2)[:800])

