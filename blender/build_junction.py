"""Ten-metre four-port crossing. The clear bore stays open on all four faces."""
from math import pi, tau, sin, cos
import os
import sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from build_interior import Kit, mats


# Match the closure and collision clearance in src/world/Station.js.
BORE_RADIUS = 2.5
LIP_HEIGHT = 3.14


def annulus(k, material, z, width, depth, square=False, bore=BORE_RADIUS):
    """Closed slab or collar with a continuous clear vertical opening."""
    assert width > bore
    start = len(k.vertices)
    n = 96
    for level, outer in [(-1,False),(-1,True),(1,True),(1,False)]:
        for i in range(n):
            x,y = cos(i*tau/n),sin(i*tau/n)
            r = width/max(abs(x),abs(y)) if square else width
            r = r if outer else bore
            k.vertices.append((r*x,r*y,z+level*depth/2))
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
        # Loft the circular threshold into the square pressure bulkhead.
        rings = [(5,4.17,'rim'), (5,3.82,'iron'), (4.52,3.82,'rim'),
                 (4.52,4.04,'amber'), (4.52,4.18,'iron'), (4.52,None,'iron'),
                 (4.88,None,'ceramic'), (4.88,4.17,'ceramic')]
        count = 128
        for x,r,_ in rings:
            for i in range(count):
                y,z = cos(tau*i/count),sin(tau*i/count)
                radius = r or 4.88/max(abs(y),abs(z))
                face.vertices.append((x,radius*y,radius*z))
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
        # Corners contain service trunks, instrument panels and ceiling lights.
        box('iron',(4.59,4.59,0),(.78,.78,9.76),.08)
        for x,y,m,r in [(3.98,3.98,'blue',.19),(4.22,3.56,'copper',.123)]:
            cyl(m,(x,y,0),r,9.13,'z')
            for z in (-3,-1,1,3):
                cyl('rim',(x,y,z),r+.06,.17,'z')
        box('iron',(3.6,3.6,-.16),(.31,1.39,3.05),.07,(0,0,pi/4))
        box('rubber',(3.46,3.46,-.16),(.14,1.20,2.79),.05,(0,0,pi/4))
        for i in range(11):
            box('rim',(3.39,3.39,-1.23+i*.17),(.10,.95,.069),0,(0,0,pi/4))
        box('lamp',(3.39,3.39,1),(.11,.84,.15),.025,(0,0,pi/4))
        # Edge beams, service vents and retention clips around the roof hatch.
        for side in (-1,1):
            box('iron',(4.62,0,side*4.98),(.29,9.34,.14),.035)
            box('amber',(4.62,0,side*5.06),(.058,8.99,.036))
            box('rim',(3.74,3.74,side*5.04),(1.42,1.42,.16),.06)
            box('rubber',(3.74,3.74,side*5.13),(1.17,1.17,.054),.025)
            for i in range(7):
                box('iron',(3.26+i*.16,3.74,side*5.17),(.072,1.07,.074),.011)
            for y in (-2.62,-1.44,0,1.44,2.62):
                box('iron',(4.08,y,side*4.987),(.66,.16,.035))
                box('lamp' if y==0 else 'rim',(4.08,y,side*5.023),(.28,.094,.055))
            for i in range(6):
                a = i*tau/24
                box('iron',(3.56*cos(a),3.56*sin(a),side*5.072),
                    (.58,.29,.107),.035,(0,0,a))
                box('amber',(3.56*cos(a),3.56*sin(a),side*5.138),
                    (.094,.25,.043),0,(0,0,a))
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
        annulus(k,'iron',4.69*s,4.88,.35,True)
        annulus(k,'ceramic',4.9*s,4.785,.15,True)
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
