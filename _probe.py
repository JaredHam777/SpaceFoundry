import socket, json, sys
try:
    s = socket.create_connection(("127.0.0.1", 9876), timeout=5)
    s.sendall((json.dumps({"type":"get_scene_info"}) + "\n").encode("utf-8"))
    s.settimeout(10)
    buf = b""
    while True:
        try:
            chunk = s.recv(65536)
        except socket.timeout:
            break
        if not chunk:
            break
        buf += chunk
        if b"\n" in buf:
            break
    print("RESPONSE:", buf.decode("utf-8", "replace")[:2000])
    s.close()
except Exception as e:
    print("ERR:", repr(e))
