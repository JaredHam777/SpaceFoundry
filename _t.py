import sys, os
sys.path.insert(0, os.path.join(os.getcwd(), "blender"))
import mcp_client as m
print("SCENE:", str(m.scene_info())[:400])
print("CODE:", str(m.code("print('mcp alive')", timeout=30))[:300])
