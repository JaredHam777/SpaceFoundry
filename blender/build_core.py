"""Build the starter drone. Local forward is -Y, up is Z, units are metres."""
import math
import os
import sys


import bpy
from mathutils import Vector, Matrix

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import lib_build as L


def build():
    # Replace only the previous generated drone in the live workspace.
    for name in ("AICore", "ToolShoulder", "ToolElbow", "ToolWrist", "LaserBarrel"):
        old = bpy.context.scene.objects.get(name)
        if old:
            bpy.data.objects.remove(old, do_unlink=True)
    b = L.Builder()
    paint = L.new_material("A7 Ceramic", (.54, .59, .62), .34, .34)
    steel = L.new_material("A7 Titanium", (.22, .265, .32), .66, .3)
    black = L.new_material("A7 Carbon", (.022, .032, .047), .38, .42)
    gold = L.new_material("A7 Brass", (.8, .37, .058), .58, .31)
    cyan = (0.001, .59, .88)
    light = L.new_material("A7 Sensor", cyan, emission=cyan, emission_strength=2)
    jet = L.new_material("A7 Drive", cyan, emission=(.02, .36, 1), emission_strength=2)
    axis = (math.pi/2, 0, 0)

    def disc(mat, y, radius, depth, n=32, x=0, z=0, front=None, bevel=0):
        mesh = L.bm_cyl(front or radius, radius, depth, n)
        if n == 6:
            mesh.transform(Matrix.Rotation(math.pi/6, 4, 'Z'))
        if bevel:
            L.bevel(mesh, bevel, 1)
        b.add(mesh, mat, (x,y,z), axis)

    def box(mat, center, dims, rot=(0,0,0), edge=.002):
        mesh = L.bm_box(1)
        mesh.transform(Matrix.Diagonal((*dims, 1)))
        if edge:
            L.bevel(mesh, edge, 1)
        b.add(mesh, mat, center, rot)

    # Stepped hexagon, with six independent service panels.
    disc(black, 0, .322, .282, 6, bevel=.016)
    for sign in (-1,1):
        disc(steel, sign*.149, .324, .024, 6, bevel=.004)
        r1, r2 = (.224,.32) if sign < 0 else (.32,.224)
        disc(paint, sign*.202, r1, .09, 6, front=r2, bevel=.009)
        disc(black, sign*.249, .211, .022, 6, bevel=.005)
        disc(steel, sign*.261, .191, .014, 6, bevel=.003)
        disc(black, sign*.269, .175, .01, 6)
    for i in range(6):
        a = i*math.pi/3
        def panel(mat,x,y,z,w,d,h,edge=.002):
            pos = Matrix.Rotation(a,3,'Y') @ Vector((x,y,z))
            box(mat,pos,(w,d,h),(0,a,0),edge)
        panel(steel,0,0,.283,.308,.254,.026,.009)
        panel(paint,0,0,.297,.285,.235,.021,.008)
        panel(black,0,.05,.308,.178,.078,.007)
        for k in range(-4,5):
            panel(steel,k*.018,.05,.313,.007,.066,.006,.001)
        panel(gold,-.055,-.071,.308,.085,.014,.004,.001)
        for s in (-1,1):
            for t in (-1,1):
                panel(black,s*.117,t*.09,.308,.013,.013,.005)
        panel(light,0,-.275,.136,.078,.005,.009,.001)
        panel(steel,0,.276,.133,.077,.009,.014)
    for j,(mat,r) in enumerate([(steel,.117),(black,.104),(light,.09),
                                (black,.084),(steel,.072),(black,.063),(light,.05)]):
        disc(mat,-.28-j*.005,r,.012,64,bevel=.002)
    b.add(L.bm_uvsphere(.039,32,16),light,(0,-.312,0),scale=(1,.42,1))

    # Three recessed drive bells around the aft service hatch.
    for i in range(3):
        a = math.pi/2 + i*math.tau/3
        x,z = math.cos(a)*.102, math.sin(a)*.102
        for mat,y,r,d in [(steel,.284,.066,.036),(black,.304,.055,.018),
                          (gold,.314,.049,.009),(black,.32,.044,.012),(jet,.327,.032,.006)]:
            disc(mat,y,r,d,36,x,z,bevel=.002)
    disc(steel,.28,.038,.018,6)
    disc(light,.292,.018,.008,6)

    # Rigid links retain their own origins so the tool can track the weld.
    chassis = b
    rig = []
    def pivot(name, origin):
        b.bm.transform(Matrix.Translation(-origin))
        rig.append((b.finalize(name, smooth=True, weld=0), origin))

    for s in (1,-1):
        shoulder = Vector((s*.315,.054,-.05))
        elbow = Vector((s*.306,-.105,-.18))
        wrist = Vector((s*.218,-.202,-.197))
        def link(p,q,width,mat):
            box(mat,(p+q)/2,(width,width*.78,(q-p).length),
                (q-p).to_track_quat('Z','Y').to_euler(),width*.12)
        link(Vector((s*.24,.054,-.05)),shoulder,.085,black)
        for name,p,q,r in [("ToolShoulder",shoulder,elbow,.056),
                           ("ToolElbow",elbow,wrist,.042),("ToolWrist",wrist,None,.031)]:
            if s < 0:
                b = L.Builder()
            if q is not None:
                link(p,q,.061,black)
                link(p.lerp(q,.18),p.lerp(q,.82),.069,steel)
            for mat,k,offset in [(black,1,0),(steel,.75,.62),(gold,.42,.82),(black,.23,.94)]:
                b.add(L.bm_cyl(r*k,r*k,r*(1.1 if not offset else .27),24),mat,
                      p+Vector((s*r*offset,0,0)),(0,math.pi/2,0))
            if s < 0 and q is not None:
                pivot(name,p)
        for f in (-1,1):
            tip = wrist + Vector((f*(.048 if s<0 else .029),-.05,.009))
            link(wrist,tip,.019,steel)
            link(tip,tip+Vector((-f*.011,-.029,.006)),.015,black)
        if s < 0:
            def sleeve(mat, depth, radius, length):
                disc(mat, wrist.y-depth, radius, length, x=wrist.x, z=wrist.z, bevel=.001)
            sleeve(black,.044,.037,.075)
            sleeve(steel,.052,.039,.033)
            sleeve(gold,.078,.038,.009)
            pivot("ToolWrist",wrist)
            b = L.Builder()
            laser = L.new_material("A7 Laser", cyan, emission=(.02,.55,1), emission_strength=3)
            sleeve(steel,.04,.024,.08)
            for depth in [.025,.038,.051,.064]:
                sleeve(black,depth,.027,.005)
            sleeve(gold,.074,.028,.009)
            sleeve(laser,.082,.022,.007)
            sleeve(black,.088,.024,.005)
            sleeve(laser,.092,.016,.006)
            pivot("LaserBarrel",wrist)

    core = chassis.finalize("AICore", smooth=True, weld=0)
    parent, base = core, Vector((0,0,0))
    for part, origin in rig:
        part.parent = parent
        part.location = origin-base
        parent, base = part, origin
    path = os.path.abspath(os.path.join(os.path.dirname(__file__), "..", "assets", "models","ai_core.glb"))
    os.makedirs(os.path.dirname(path), exist_ok=True)
    L.export_glb(path,[core]+[part for part,_ in rig])
    return path, len(core.data.polygons)


if __name__ == "__main__":
    print("BUILD_RESULT",build())

