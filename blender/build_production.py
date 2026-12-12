"""Build wall appliances in their installed orientation."""
import os
import sys
from math import pi, tau, cos, sin
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from build_interior import Kit, L


def chassis(accent):
    k = Kit()
    box,cyl = k.box,k.cyl
    box('rubber',(0,.79,0),(3.04,.45,2.41),.1)
    box('iron',(0,.41,0),(2.87,.57,2.27),.13)
    for s in (-1,1):
        box('rim',(s*1.39,.13,0),(.248,.84,2.48),.06)
        for z in (-1.03,1.03):
            box(accent,(s*1.39,-.28,z),(.28,.27,.35),.035)
            cyl('rubber',(s*1.39,-.433,z),.073,.07,n=6)
        box('iron',(0,-.12,s*1.126),(2.68,.82,.203),.046)
        box(accent,(0,-.545,s*1.126),(2.41,.041,.09))
    # Recessed control strip to the right of the process chamber.
    box('rim',(1.064,-.35,0),(.412,1.13,2.05),.055)
    box('rubber',(1.064,-.926,.186),(.368,.095,1.32),.035)
    for j,w in enumerate([.235,.12,.27,.21,.15,.255]):
        box('ice',(.925+w/2,-.98,.63-j*.104),(w,.035,.04))
    for z in (-.21,-.65):
        cyl('iron',(1.064,-.968,z),.136,.116)
        cyl(accent,(1.064,-1.037,z),.084,.04)
    return k


def electrolyzer():
    k = chassis('blue')
    for x in (-.83,.23):
        for z in (-.82,.82):
            k.cyl('rim',(x,-.34,z),.459,.273,'z')
            k.cyl('rubber',(x,-.34,z*.79),.44,.078,'z')
        k.cyl('blue',(x,-.34,0),.39,1.51,'z')
        k.box('iron',(x,-.738,0),(.216,.12,1.21),.031)
        for i in range(8):
            k.box('ice' if i<6 else 'rubber',(x,-.806,-.46+.132*i),(.13,.03,.085))
        for dx in (-.29,.29):
            k.cyl('rim',(x+dx,-.64,0),.027,1.59,'z')
    k.cyl('copper',(-.302,-.46,0),.066,2.14,'z')
    k.export('electrolyzer',(0,36,0))


def furnace():
    k = chassis('copper')
    k.box('copper',(-.236,-.272,0),(2.08,1.15,2.05),.16)
    for r,y,m in [(.947,-.825,'iron'),(.852,-.89,'rim'),(.731,-.959,'rubber'),
                  (.634,-1.02,'heat'),(.512,-1.049,'lamp'),(.39,-1.083,'heat')]:
        k.cyl(m,(-.23,y,0),r,.089,n=64)
    for i in range(12):
        a = i*tau/12
        k.cyl('iron',(-.23+.796*cos(a),-.956,.796*sin(a)),.047,.06,n=6)
    for x in (-.39,-.13,.13,.39):
        k.box('iron',(x-.23,-1.137,0),(.054,.075,1.37),.009)
    k.export('alloy_furnace',(4,36,0))


def assembler():
    k = chassis('amber')
    for s in (-1,1):
        k.box('ceramic',(-.21,-.44,.918*s),(2.08,1.11,.215),.045)
        k.cyl('rim',(-.21+s*.878,-.46,0),.091,1.86,'z')
    for i in range(9):
        k.cyl('iron',(-1.07+i*.214,-.42,-.681),.09,.97)
    k.box('amber',(-.21,-.48,.528),(1.91,.231,.216),.03)
    k.box('iron',(-.43,-.502,.354),(.521,.578,.61),.065)
    k.cyl('rim',(-.43,-.502,-.049),.163,.28,'z')
    k.cyl('ice',(-.43,-.502,-.182),.113,.062,'z')
    k.box('rim',(-.43,-.488,-.48),(.71,.56,.229),.04)
    for j in range(6):
        k.box('blue',(-.68+j*.104,-.77,-.48),(.054,.037,.16))
    k.export('assembler',(8,36,0))


def kiln():
    k = chassis('ceramic')
    k.box('rubber',(-.219,-.298,0),(2.1,1.12,1.92),.12)
    for i in range(6):
        x = -1.01+.315*i
        k.cyl('ceramic',(x,-.813,0),.132,1.7,'z')
        k.cyl('lamp',(x,-.813,0),.139,1.32,'z')
        for z in (-.71,.71):
            k.cyl('copper',(x,-.813,z),.154,.124,'z')
    for z in (-.875,-.29,.29,.875):
        k.box('iron',(-.219,-.981,z),(2.085,.129,.119),.017)
    k.export('kiln',(12,36,0))


if __name__ == '__main__':
    electrolyzer()
    furnace()
    assembler()
    kiln()
    print('BUILD_RESULT','Wall racks')
