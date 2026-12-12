import socket, json, time
def raw(cmd, wait=20):
    s = socket.create_connection(("127.0.0.1", 9876), timeout=10)
    s.sendall((json.dumps(cmd) + "\n").encode())
    s.settimeout(wait)
    buf = b""
    t0 = time.time()
    try:
        while True:
            c = s.recv(65536)
            if not c:
                break
            buf += c
            if time.time() - t0 > 2 and buf:
                break
    except socket.timeout:
        pass
    s.close()
    return buf
for mt in ["get_scene_info","execute_code"]:
    if mt == "execute_code":
        cmd = {"type":"execute_code","params":{"code":"print('hi from blender')"}}
    else:
        cmd = {"type":mt}
    b = raw(cmd, wait=15)
    print(mt, "=>", b.decode("utf-8","replace")[:600])
