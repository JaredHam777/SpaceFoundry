"""Orbital Foundry's unmanned utility ship and ore-bearing asteroid."""
import os
import sys
from math import sin, cos, tau
from mathutils import noise

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from build_interior import Kit, L, mats


def ship():
    k = Kit()
    box, cyl = k.box, k.cyl
    # +X is the bow. A central spar carries the articulated tool head.
    cyl('iron',(0,0,0),.73,6,'x')
    box('rubber',(.25,0,0),(4.87,2.27,1.81),.33)
    for j,x in enumerate((-1.49,0,1.49)):
        box('ceramic',(x,0,.26),(1.46,2.47,1.65),.24)
        for s in (-1,1):
            box('iron',(x,s*1.232,.37),(1.16,.077,.69),.035)
            box('rim',(x,s*1.28,.37),(1.04,.05,.566),.021)
            if j==1:
                for i in range(6):
                    box('rubber',(x-.4+.16*i,s*1.318,.37),(.081,.039,.417))
            else:
                box('amber',(x-.38,s*1.32,.37),(.12,.033,.52))
                box('ice',(x+.32,s*1.32,.37),(.13,.033,.079))
        box('iron',(x,0,1.1),(1.19,1.52,.085),.036)
        for y in (-.53,.53):
            box('amber',(x,y,1.17),(.85,.068,.062))
    for s in (-1,1):
        # Protected propellant tanks and landing struts.
        y = s*1.13
        cyl('amber',(0,y,-.61),.388,3.82,'x')
        for x in (-1.91,1.91):
            k.add(L.bm_uvsphere(.385,32,16),'amber',(x,y,-.61),(0,0,0),0)
        for x in (-1.8,-.65,.65,1.8):
            cyl('iron',(x,y,-.61),.421,.165,'x')
            cyl('rim',(x,y,-.61),.433,.055,'x')
        for x in (-1.54,1.54):
            box('iron',(x,s*.87,-1.2),(.19,.23,1.13),.026,(s*.57,0,0))
            box('rim',(x,s*1.15,-1.69),(.81,.42,.133),.046)
        box('rubber',(1.47,s*.63,1.3),(1.58,.96,.56),.14)
        box('blue',(1.57,s*1.09,1.33),(1.05,.079,.28),.032)
        box('ceramic',(1.47,s*.63,1.61),(1.49,.97,.12),.046)
        box('lamp',(2.25,s*.72,1.31),(.06,.37,.11))
    for x,r,w,m in [(-2.37,1.08,.31,'iron'),(-2.63,.97,.32,'rim'),
                    (-2.85,.81,.42,'rubber'),(-3.09,.87,.14,'amber'),
                    (-3.22,.84,.16,'iron'),(-3.34,.89,.14,'rim'),
                    (-3.415,.78,.046,'rubber'),(-3.45,.634,.039,'ice')]:
        cyl(m,(x,0,0),r,w,'x')
    for i in range(12):
        a = i*tau/12
        cyl('copper',(-2.82,.91*cos(a),.91*sin(a)),.063,.66,'x')
    for x,r,w,m in [(2.39,.95,.33,'iron'),(2.62,.81,.18,'amber'),
                    (2.86,.58,.34,'rim'),(3.61,.23,1.27,'rubber'),
                    (4.22,.47,.33,'amber'),(4.47,.37,.22,'iron'),
                    (4.61,.284,.077,'rim'),(4.66,.17,.05,'ice')]:
        cyl(m,(x,0,0),r,w,'x')
    for i in range(6):
        a = i*tau/6
        cyl('copper',(3.56,.34*cos(a),.34*sin(a)),.067,1.21,'x')
    k.export('prospector',(0,-7,0))


def asteroid():
    # Broad lobes, eroded hollows and ridges at progressively finer scales.
    k = Kit()
    rock = L.bm_icosphere(1,6)
    for v in rock.verts:
        p = v.co.copy()
        r = 1 + sum(w*noise.noise(p*f,noise_basis='PERLIN_NEW')
                    for f,w in [(1.6,.38),(3.7,.21),(8,.105),(17,.061),(34,.031)])
        r -= .065*abs(noise.noise(p*6,noise_basis='PERLIN_NEW'))
        v.co = (p.x*r*9,p.y*r*8,p.z*r*10.7)
    k.add(rock,'iron',(0,0,0),(0,0,0),0)
    k.export('asteroid',(25,-10,0))


if __name__ == '__main__':
    ship()
    asteroid()
    print('BUILD_RESULT','Mining assets')
