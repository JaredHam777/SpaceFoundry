"""Ten-metre four-port crossing. The clear bore stays open on all four faces."""
from math import pi, tau, sin, cos
import os
import sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from build_interior import Kit, mats


# Match the closure and collision clearance in src/world/Station.js.
BORE_RADIUS = 2.5
LIP_HEIGHT = 3.14


def fair(point):
    # Round the edges of the shared cube without opening seams at the octants.
    x,y,z = (abs(v)/4.88 for v in point)
    factor=(1+.51*((x*y)**2+(y*z)**2+(x*z)**2))**(-.37)
    return tuple(v*factor for v in point)


def annulus(k, material, z, width, depth, square=False, bore=BORE_RADIUS):
    """Closed slab or collar with a continuous clear vertical opening."""
    assert width > bore
    start = len(k.vertices)
    n = 128
    for level, outer in [(-1,False),(-1,True),(1,True),(1,False)]:
        for i in range(n):
            x,y = cos(i*tau/n),sin(i*tau/n)
            r = width/max(abs(x),abs(y)) if square else width
            r = r if outer else bore
            p=(r*x,r*y,z+level*depth/2)
            k.vertices.append(fair(p) if outer and square else p)
    for j in range(4):
        a,b = start+j*n,start+((j+1)%4)*n
        for i in range(n):
            t = (i+1)%n
            k.faces.append((a+i,a+t,b+t,b+i))
            k.slots.append(list(mats).index(material))


def elbow(k, offset, z, radius, mat):
    # Each quadrant closes the two adjacent service runs at the bay interface.
    c = offset+.65
    for s in (0,1):
        axis = 'y' if s else 'x'
        def at(d):
            return (offset,d,z) if s else (d,offset,z)
        k.cyl(mat,at((5+c)/2),radius,5-c,axis)
        for d in (c+.065,4.84):
            k.cyl('rubber',at(d),radius+.042,.15,axis)
            k.cyl('rim',at(d),radius+.058,.062,axis)
    base = len(k.vertices)
    for i in range(25):
        a = pi+i*pi/48
        for j in range(32):
            b = j*tau/32
            r = .65+radius*cos(b)
            k.vertices.append((c+r*cos(a),c+r*sin(a),z+radius*sin(b)))
    for i in range(24):
        for j in range(32):
            v = base+i*32+j
            w = base+i*32+(j+1)%32
            k.faces.append((v,v+32,w+32,w))
            k.slots.append(list(mats).index(mat))


def crossing():
    k = Kit()
    # Build one quadrant, then repeat it about the vertical axis.
    def quadrant():
        face = Kit()
        box, cyl = face.box, face.cyl
        # Loft the circular threshold into a shared, rounded pressure shell.
        rings = [(5,4.17,'rim'), (5,3.82,'iron'), (4.52,3.82,'rim'),
                 (4.52,4.04,'amber'), (4.52,4.18,'iron'), (4.52,None,'ceramic'),
                 (4.88,None,'ceramic'), (4.88,4.17,'ceramic')]
        count = 128
        for x,r,_ in rings:
            for i in range(count):
                y,z = cos(tau*i/count),sin(tau*i/count)
                radius = r or 4.88/max(abs(y),abs(z))
                p=(x,radius*y,radius*z)
                face.vertices.append(fair(p) if r is None else p)
        for j,(_,_,m) in enumerate(rings):
            for i in range(count):
                a,b = j*count, ((j+1)%len(rings))*count
                t = (i+1)%count
                face.faces.append((a+i,a+t,b+t,b+i))
                face.slots.append(list(mats).index(m))
        for i in range(24):
            a = i*tau/24
            for x in (4.47,4.92):
                box('rim',(x,4.28*cos(a),4.28*sin(a)),(.12,.21,.67),.022,(a,0,0))
                box('ice' if i%3==0 else 'rubber',
                    (x+(.063 if x>4.6 else -.063),4.28*cos(a),4.28*sin(a)),
                    (.025,.076,.41),0,(a,0,0))
        # Continuous curved interior cove with a vertical guidance strip.
        start=len(face.vertices)
        for j in range(33):
            a=j*pi/64
            for z in (-3.3,3.3):
                face.vertices.append((4.54-1.08*cos(a),4.54-1.08*sin(a),z))
        for j in range(32):
            t=start+2*j
            face.faces.append((t,t+2,t+3,t+1))
            face.slots.append(list(mats).index('ice' if j==15 else 'ceramic'))
        for side in (-1,1):
            for i in range(3):
                a=i*tau/12
                box('rim',(3.21*cos(a),3.21*sin(a),side*5.12),
                    (.26,.46,.11),.035,(0,0,a))
        elbow(face,2.98,1.64,.105,'amber')
        elbow(face,2.76,-2.05,.16,'iron')
        # Extend both lines through solid receivers on the manifold skirt.
        for y,z,r,m in [(1.02,3.26,.143,'blue'),(1.42,3.14,.09,'copper')]:
            for side in (-1,1):
                face.box('iron',(2.88,side*y,3.59),(.38,.39,.84),.045)
                cyl(m,(3.94,side*y,z),r,2.12,'x')
                for x,w,d,finish in [(3.07,.07,.22,'rubber'),(3.19,.054,.10,'rim'),
                                     (3.26,.02,.065,'amber'),(4.81,.034,.095,'rim')]:
                    cyl(finish,(x,side*y,z),r+w,d,'x')
        return face

    q = quadrant()
    for i in range(4):
        a = i*pi/2
        base = len(k.vertices)
        k.vertices.extend((x*cos(a)-y*sin(a),y*cos(a)+x*sin(a),z) for x,y,z in q.vertices)
        k.faces.extend(tuple(base+i for i in f) for f in q.faces)
        k.slots.extend(q.slots)
    for s in (-1,1):
        annulus(k,'ceramic',4.70*s,4.88,.36,True)

        # A dark liner and structural shell share the same axis.
        annulus(k,'iron',3.98*s,2.96,1.08,bore=2.64)
        annulus(k,'rubber',3.98*s,2.64,1.08)
        for r,z,m in [(3.75,5,'rim'),(3.42,5.06,'rubber'),(3.28,5.12,'iron'),
                      (3.05,5.18,'amber'),(2.9,5.24,'ceramic'),(2.68,5.3,'rim')]:
            annulus(k,m,z*s,r,.06)
        # Identical flared openings above and below the crossing.
        for i,(r,m) in enumerate([(2.65,'iron'),(2.73,'ice'),(2.78,'rubber'),
                                  (2.85,'rim'),(2.90,'amber'),(2.96,'iron')]):
            annulus(k,m,(LIP_HEIGHT+.025+.05*i)*s,r,.05)
    k.export('junction',(18,12,0))


if __name__ == '__main__':
    crossing()
    print('BUILD_RESULT','Junction')
