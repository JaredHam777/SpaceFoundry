import * as T from "three";
import { MarchingCubes } from "three/addons/objects/MarchingCubes.js";
import { treeFor } from "./Collision.js";

// 16 cells plus one shared endpoint and two ghost samples for seamless normals.
const width=16, size=width+3, step=.22, half=64, n=2*half+3;
const index=(x,y,z)=>x+half+1+n*(y+half+1+n*(z+half+1));

export class Excavation {
  constructor(rock,cuts) {
    this.rock=rock;
    this.cuts=cuts;
    this.chunks=new Map();
    const mesh=rock.getObjectByProperty("isMesh",true);
    const tree=treeFor(mesh.geometry);
    this.mc=new MarchingCubes(size,mesh.material,false,false,5*width**3);
    this.mc.isolation=0;
    // Rasterize the original stone once. Each pair of crossings bounds solid rock.
    const field=this.field=new Float32Array(n**3).fill(-1);
    const ray=new T.Ray(new T.Vector3(),new T.Vector3(0,0,1));
    for(let x=-half;x<=half;x++) for(let y=-half;y<=half;y++) {
      ray.origin.set(x*step,y*step,-20);
      const hits=tree.raycast(ray,T.DoubleSide).sort((a,b)=>a.distance-b.distance);
      for(let i=1;i<hits.length;i+=2) {
        const a=hits[i-1].point.z,b=hits[i].point.z;
        for(let z=Math.floor(a/step)-3;z<=Math.ceil(b/step)+3;z++) {
          const j=index(x,y,z);
          field[j]=Math.max(field[j],Math.min(1,z*step-a,b-z*step));
        }
      }
    }
    mesh.removeFromParent();
    mesh.geometry.dispose();
    for(const cut of cuts) this.carve(cut,false);
    for(let x=-half;x<half;x+=width) for(let y=-half;y<half;y+=width)
      for(let z=-half;z<half;z+=width) this.rebuild(x,y,z);
  }

  cut(point,source,mass) {
    const local=this.rock.worldToLocal(point.clone());
    const outward=this.rock.worldToLocal(source.clone()).sub(local).normalize();
    const radius=.65;
    local.addScaledVector(outward,radius-Math.min(.35,.11*mass));
    const cut=[...local.toArray(),radius].map(a=>Math.round(a*1000)/1000);
    this.cuts.push(cut);
    this.carve(cut,true);
  }

  carve([a,b,c,r],update) {
    const [i,j,k]=[a,b,c].map(p=>Math.round(p/step));
    const w=Math.ceil(r/step)+2;
    for(let x=i-w;x<=i+w;x++) for(let y=j-w;y<=j+w;y++) for(let z=k-w;z<=k+w;z++) {
      if(Math.max(Math.abs(x),Math.abs(y),Math.abs(z))>half) continue;
      const h=index(x,y,z);
      this.field[h]=Math.min(this.field[h],Math.hypot(x*step-a,y*step-b,z*step-c)-r);
    }
    if(!update) return;
    const start=x=>Math.max(-half,Math.floor((x-w-2)/width)*width);
    for(let x=start(i);x<=i+w+1 && x<half;x+=width)
      for(let y=start(j);y<=j+w+1 && y<half;y+=width)
        for(let z=start(k);z<=k+w+1 && z<half;z+=width) this.rebuild(x,y,z);
  }

  rebuild(x,y,z) {
    const key=index(x,y,z),old=this.chunks.get(key),m=this.mc;
    if(old) {
      old.removeFromParent();
      old.geometry.dispose();
      this.chunks.delete(key);
    }
    for(let j=0;j<size;j++) for(let k=0;k<size;k++) {
      const at=index(x-1,y+j-1,z+k-1);
      m.field.set(this.field.subarray(at,at+size),size*(j+size*k));
    }
    m.normal_cache.fill(0);
    m.update();
    if(!m.count) return;
    const geo=new T.BufferGeometry();
    for(const name of ["position","normal"]) {
      geo.setAttribute(name,new T.BufferAttribute(m.geometry.attributes[name].array.slice(0,m.count*3),3));
    }
    const h=size/2;
    geo.scale(h*step,h*step,h*step).translate((x+h-1)*step,(y+h-1)*step,(z+h-1)*step);
    geo.normalizeNormals();
    geo.computeBoundingBox();
    const mesh=new T.Mesh(geo,m.material);
    this.chunks.set(key,mesh);
    this.rock.add(mesh);
    mesh.updateMatrixWorld();
  }
}

export function nearestStone(rock,position,limit) {
  const p=rock.worldToLocal(position.clone());
  let best=null;
  rock.traverse(mesh=>{
    if(!mesh.isMesh) return;
    const g=mesh.geometry;
    if(!g.boundingBox) g.computeBoundingBox();
    if(g.boundingBox.distanceToPoint(p)>limit) return;
    const hit=treeFor(g).closestPointToPoint(p,{},0,limit);
    if(hit && hit.distance<limit) {
      best=hit.point;
      limit=hit.distance;
    }
  });
  return best && rock.localToWorld(best);
}
