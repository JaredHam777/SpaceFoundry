"""Orbital Foundry interior kit. Blender Z up, machine fronts face -Y."""
import os
import sys
from math import pi, sin, cos, tau
import bpy
from mathutils import Matrix, Euler, Vector

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import lib_build as L

out = os.path.abspath(os.path.join(os.path.dirname(__file__), '..', 'assets', 'models'))
os.makedirs(out, exist_ok=True)
palette = {
    'iron': ((.095,.128,.17),.58), 'rim': ((.32,.38,.44),.64),
    'ceramic': ((.54,.57,.55),.28), 'rubber': ((.018,.027,.038),.18),
    'amber': ((.93,.35,.024),.33), 'copper': ((.52,.138,.045),.48),
    'blue': ((.01,.25,.36),.46), 'ice': ((.025,.68,1),0),
    'lamp': ((1,.52,.19),0), 'heat': ((1,.079,.004),0)
}
mats = {k:L.new_material('Foundry '+k,c,m,.34,emission=c if not m else None,
                         emission_strength=4 if k=='lamp' else 2) for k,(c,m) in palette.items()}


class Kit:
    def __init__(self):
        self.vertices, self.faces, self.slots = [], [], []

    def add(self, mesh, mat, pos, rot, edge):
        if edge:
            L.bevel(mesh, edge, 1)
        mesh.transform(Matrix.Translation(pos) @ Euler(rot).to_matrix().to_4x4())
        mesh.verts.index_update()
        offset = len(self.vertices)
        self.vertices.extend(tuple(v.co) for v in mesh.verts)
        for f in mesh.faces:
            self.faces.append(tuple(v.index+offset for v in f.verts))
            self.slots.append(list(mats).index(mat))
        mesh.free()

    def box(self, mat, pos, dims, edge=0, rot=(0,0,0)):
        mesh = L.bm_box(1)
        mesh.transform(Matrix.Diagonal((*dims,1)))
        self.add(mesh,mat,pos,rot,edge)

    def cyl(self, mat, pos, radius, length, axis='y', n=16, tip=None):
        # Keep hex bolt heads planar. Large circular outlines need more
        # samples than handrails, even when their normals are interpolated.
        if n != 6:
            n = max(n, 64 if radius >= .42 else 40 if radius >= .14 else 24)
        rot = {'x':(0,pi/2,0),'y':(pi/2,0,0),'z':(0,0,0)}[axis]
        self.add(L.bm_cyl(tip or radius,radius,length,n),mat,pos,rot,0)

    def export(self, name, location):
        objname = 'Foundry_'+name
        old = bpy.context.scene.objects.get(objname)
        if old:
            bpy.data.objects.remove(old,do_unlink=True)
        mesh = bpy.data.meshes.new(objname)
        mesh.from_pydata(self.vertices,[],self.faces)
        for mat in mats.values():
            mesh.materials.append(mat)
        mesh.polygons.foreach_set('material_index',self.slots)
        mesh.update()
        # Separate cylinder caps and machined edges from curved sidewalls.
        mesh.polygons.foreach_set('use_smooth', [True] * len(self.faces))
        mesh.set_sharp_from_angle(angle=pi/8)
        mesh.update()
        obj = bpy.data.objects.new(objname,mesh)
        bpy.context.collection.objects.link(obj)
        L.export_glb(os.path.join(out,name+'.glb'),[obj])
        obj.location = location


def bay(vertical=False):
    k = Kit()
    box,cyl = k.box,k.cyl
    # Tangential strips form a pressure shell, with recessed panels between ribs.
    for i in range(24):
        a = i*tau/24
        def strip(m,x,r,w,h,d,edge=0):
            box(m,(x,-sin(a)*r,cos(a)*r),(w,h,d),edge,(a,0,0))
        strip('rubber',0,3.97,8,1.06,.14)
        for x in (-3,-1,1,3):
            strip('iron' if 10<=i<=14 else 'ceramic' if i%4 or x<0 else 'rim',x,3.88,1.965,1.0,.107,.045)
            if i in (2,22,9,15) and x==-1:
                strip('rim',x,3.812,1.64,.78,.06,.026)
                strip('ceramic',x,3.765,1.50,.66,.05,.02)
                strip('iron',x+.56,3.73,.105,.25,.04,.012)
            if i in (1,23):
                strip('iron',x,3.81,1.93,.16,.09,.022)
                strip('ice',x,3.75,1.85,.058,.044,.01)
            if i in (11,13) and x in (-3,1):
                strip('rubber',x,3.826,1.36,.43,.04)
                for j in range(8):
                    strip('iron',x-.56+j*.16,3.798,.09,.39,.03)
        for x in (-3.91,):
            strip('rubber',x,3.77,.18,1.04,.30)
            strip('rim',x,3.61,.24,.967,.06,.018)
            strip('iron',x,3.574,.13,.79,.025)
            for s in (-1,1):
                strip('amber',x+s*.086,3.57,.017,.83,.03)
        if i in (3,21,10,14):
            for x in (-2,2):
                strip('rubber',x,3.73,1.85,.52,.23,.045)
                strip('rim',x,3.59,1.64,.36,.08,.025)
                strip('lamp' if i in (3,21) else 'ice',x,3.54,1.52,.14,.035)
                for dx in (-.55,0,.55):
                    strip('iron',x+dx,3.507,.037,.33,.04)
    for s in (-1,1):
        for y,z,r,m in [(1.02,3.26,.143,'blue'),(1.42,3.14,.09,'copper'),
                        (2.98,1.64,.105,'amber'),(2.76,-2.05,.16,'iron')]:
            cyl(m,(0,s*y,z),r,8,'x')
            for x in (-3.88,-2,0,2):
                cyl('rubber',(x,s*y,z),r+.037,.16,'x')
                cyl('rim',(x,s*y,z),r+.045,.077,'x')
        for x in (-2,2):
            start = len(k.vertices)
            box('rubber',(x,s*3.51,-.35),(3.52,.32,2.94),.13)
            box('ceramic' if x*s<0 else 'rim',(x,s*3.34,-.35),(3.29,.12,2.69),.085)
            for dx in (-1.46,1.46):
                box('rim',(x+dx,s*3.23,-.35),(.14,.16,2.56),.025)
                for z in (-1.42,.72):
                    box('amber',(x+dx,s*3.13,z),(.16,.07,.22))
            for z in (-1.31,.61):
                box('rubber',(x,s*3.23,z),(2.76,.12,.18))
                for dx in (-1,0,1):
                    box('rim',(x+dx,s*3.15,z),(.31,.06,.1))
            for m,r,y in [('rubber',.66,3.22),('amber' if x*s<0 else 'rim',.53,3.16),('iron',.47,3.12),
                          ('rubber',.32,3.07),('ice',.21,3.04),('iron',.17,3.02)]:
                cyl(m,(x,s*y,-.35),r,.09,'y',8)
            if vertical:
                # Counterrotate each rack about its own centre before standing the shell up.
                for j in range(start,len(k.vertices)):
                    u,v,w = k.vertices[j]
                    k.vertices[j] = (x+w+.35,v,x-u)
    if vertical:
        k.vertices = [(-z,y,x) for x,y,z in k.vertices]
        k.export('vertical_bay',(-12,10,0))
    else:
        k.export('habitat_bay',(0,10,0))


def machine(drill):
    k = Kit()
    box,cyl = k.box,k.cyl
    color = 'amber' if drill else 'ceramic'
    box('rubber',(0,.77,0),(3.04,.48,2.43),.13)
    box('iron',(0,.42,0),(2.85,.62,2.27),.15)
    for s in (-1,1):
        x = s*1.34
        box('rim',(x,.23,0),(.29,.82,2.5),.055)
        for z in (-.92,.92):
            box(color,(x,-.16,z),(.36,.31,.48),.052)
            cyl('rubber',(x,-.33,z),.086,.06,n=8)
            cyl('rim',(x,-.37,z),.048,.05,n=6)
        cyl('copper',(x,-.22,0),.091,1.45,'z')
        for z in (-.57,.57):
            cyl('rubber',(x,-.22,z),.126,.125,'z')
        box('rubber',(0,.02,s*1.07),(2.4,.64,.24),.04)
        for i in range(13):
            box('rim',(-1.08+i*.18,-.31,s*1.07),(.094,.07,.17))
    if drill:
        box('amber',(-.22,.035,0),(1.92,.76,1.85),.22)
        for m,r,y in [('rubber',.87,-.32),('rim',.775,-.39),('amber',.704,-.45),('iron',.61,-.52)]:
            cyl(m,(-.22,y,0),r,.14,n=12)
        for i in range(12):
            a = i*tau/12
            cyl('rubber',(-.22+.665*cos(a),-.531,.665*sin(a)),.044,.048,n=6)
        # Sealed separation drum with a recessed inspection window.
        cyl('rubber',(-.22,-.61,0),.555,.15)
        cyl('blue',(-.22,-.695,0),.49,.023)
        for i in range(8):
            a=i*tau/8
            box('rim',(-.22+.305*cos(a),-.726,.305*sin(a)),(.30,.06,.078),
                .015,(0,-a-.25,0))
        cyl('copper',(-.22,-.755,0),.201,.12)
        cyl('iron',(-.22,-.83,0),.15,.05)
        cyl('ice',(-.22,-.862,0),.076,.025)
        for sign in (-1,1):
            x=-.22+sign*.48
            box('iron',(x,-.713,0),(.095,.15,.98),.035)
            for z in (-.42,.42):
                cyl('rim',(x,-.802,z),.04,.04,n=6)
            box('rubber',(-.22,-.425,sign*.84),(1.21,.26,.14),.04)
            box('ice',(-.22,-.565,sign*.84),(.81,.021,.032))
        for z in (-.29,.29):
            box('rim',(-.22,-.81,z),(1.05,.052,.044),.01)
    else:
        box('ceramic',(-.2,.005,0),(2.02,1.02,2.11),.15)
        box('copper',(-.2,-.51,.02),(1.82,.29,1.86),.113)
        box('iron',(-.2,-.68,0),(1.68,.23,1.65),.11)
        box('rubber',(-.2,-.8,-.07),(1.42,.13,1.08),.075)
        box('heat',(-.2,-.88,-.07),(1.23,.044,.87),.019)
        for i in range(6):
            box('lamp',(-.68+i*.19,-.912,-.07),(.075,.029,.77),.01)
        for z in (-.32,-.07,.18):
            box('iron',(-.2,-.957,z),(1.33,.076,.047))
        for s in (-1,1):
            cyl('rim',(-.2+.74*s,-.836,0),.058,1.29,'z')
        box('iron',(-.2,-.75,-.87),(1.83,.69,.18),.043)
        box('amber',(-.2,-1.092,-.87),(1.58,.027,.074))
    box('iron',(.98,-.33,.03),(.51,.49,1.63),.052)
    box('rubber',(.98,-.592,.25),(.424,.067,.71),.017)
    for i in range(6):
        w = [.33,.19,.28,.12,.31,.24][i]
        box('ice',(.82+w/2,-.633,.49-i*.085),(w,.018,.035))
    for i in range(5):
        box('rubber',(.98,-.58,-.26-i*.09),(.37,.052,.043))
    k.export('drill' if drill else 'smelter',(-3 if drill else 3,0,0))


if __name__ == '__main__':
    bay()
    bay(vertical=True)
    machine(True)
    machine(False)
    print('BUILD_RESULT',out)
