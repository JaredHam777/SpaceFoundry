"""Build the orbital module jacket, PV wing, and conveyor hardware."""
import os
import sys
from math import pi, sin, cos, tau

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from build_interior import Kit, L, mats

mats['cell'] = L.new_material('Foundry PV', (.023,.068,.245), .32,.22)
mats['bus'] = L.new_material('Foundry Grid', (.23,.46,.73), .55,.28)


def jacket():
    k = Kit()
    def arc(mat,x,width,r,a=0,span=tau):
        # Open-ended tube with shared normals around each continuous arc.
        count = round(144*span/tau)
        base = len(k.vertices)
        for i in range(count if span == tau else count+1):
            angle = a + span*(i/count-.5)
            for dx in (-width/2,width/2):
                k.vertices.append((x+dx,-r*sin(angle),r*cos(angle)))
        for i in range(count):
            j = base + i*2
            t = base if i==count-1 and span==tau else j+2
            k.faces.append((j,t,t+1,j+1))
            k.slots.append(list(mats).index(mat))
    arc('rubber',0,7.99,4.1)
    for i in range(18):
        a = tau*i/18
        def panel(m,x,r,w,h,d,edge=.012):
            k.box(m,(x,-r*sin(a),r*cos(a)),(w,h,d),edge,(a,0,0))
        for j,x in enumerate((-3,-1,1,3)):
            arc('rim' if (i+j*3)%13==0 else 'ceramic',x,1.965,4.135,a,tau/18-.006)
            if (i,j) in ((1,2),(8,0),(15,1)):
                panel('iron',x,4.151,1.31,.76,.075)
                panel('rim',x,4.20,1.2,.67,.054)
                for n in range(6):
                    panel('rubber',x-.42+.17*n,4.23,.082,.51,.015,0)
            else:
                for dx in (-.88,.88):
                    panel('iron',x+dx,4.145,.071,.075,.036,0)
            if (i*3+j)%17==0:
                panel('amber',x+.74,4.15,.081,.68,.037)
        for x in (-3.82,3.82):
            panel('iron',x,4.17,.265,1.51,.136)
            panel('rim',x,4.25,.205,1.46,.075)
            panel('rubber',x,4.29,.13,.34,.05)
            if i%3==0:
                panel('lamp',x,4.33,.098,.24,.036)
        if i in (3,13):
            # Recessed service trays break up the continuous ceramic skin.
            panel('iron',-.74,4.15,2.96,1.11,.11,.045)
            panel('rubber',-.74,4.215,2.74,.94,.035)
            a-=.051
            for j in range(3):
                panel('copper' if j else 'rim',-.74,4.268,2.42,.09,.1,.03)
                a+=.051
            a-=.102
            for x in (-1.8,-.3,.23):
                panel('rim',x,4.30,.11,.73,.11,.025)
            panel('lamp',.41,4.304,.08,.36,.055)
        if i in (7,11):
            panel('iron',0,4.21,7.99,.21,.23)
            panel('amber',0,4.345,7.97,.079,.054)
    k.export('jacket',(0,20,0))


def wing():
    k = Kit()
    for i in range(4):
        x = -3+i*2
        for side in (-1,1):
            y = side*1.26
            k.box('iron',(x,y,0),(1.976,2.4,.11),.022)
            k.box('cell',(x,y,0),(1.87,2.31,.124),.009)
            for n in range(1,8):
                k.box('bus',(x-.935+n*1.87/8,y,0),(.012,2.31,.132))
            for n in range(1,11):
                k.box('bus',(x,y-1.155+n*.21,0),(1.87,.012,.132))
            k.box('amber',(x,side*2.46,0),(1.97,.066,.146))
        for dx in (-.96,.96):
            k.box('rim',(x+dx,0,0),(.062,4.95,.155))
        k.cyl('amber',(x,0,0),.152,.23,'x')
    k.cyl('rim',(0,0,0),.116,8,'x')
    for x in (-3.85,3.85):
        k.cyl('iron',(x,0,0),.237,.3,'x')
    k.export('solar_array',(0,28,0))


def coupling():
    k = Kit()
    for x,r,w,m in [(0,.392,.22,'rubber'),(0,.405,.12,'rim'),
                    (-.084,.398,.028,'amber'),(.084,.398,.028,'amber')]:
        k.cyl(m,(x,0,0),r,w,'x',48)
    for i in range(8):
        a = i*tau/8
        k.box('iron',(0,-.403*sin(a),.403*cos(a)),(.144,.088,.052),.009,(a,0,0))
    k.export('coupling',(6,0,0))


if __name__ == '__main__':
    jacket()
    wing()
    coupling()
    print('BUILD_RESULT', 'Exterior kit')
