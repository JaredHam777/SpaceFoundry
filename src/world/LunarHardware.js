import * as T from "three";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import { finishHardware } from "./Finishes.js";

// Collapse fixed parts into painted metal, lamps and glass batches. Keep the
// articulated groups separate so deployment, preview and welding still work.
export function bake(group){
  const bins=new Map();
  group.updateMatrixWorld(true);
  const inverse=group.matrixWorld.clone().invert();
  const sources=new Set();
  group.traverse(m=>{
    if(!m.isMesh)return;
    const k=m.material.transparent?"glass":m.material.isMeshBasicMaterial?"lit":m.material.side===T.DoubleSide?"reflector":"shell";
    if(!bins.has(k))bins.set(k,[]);
    const geo=m.geometry.index?m.geometry.toNonIndexed():m.geometry.clone();
    geo.applyMatrix4(new T.Matrix4().multiplyMatrices(inverse,m.matrixWorld));
    const color=new T.BufferAttribute(new Float32Array(geo.attributes.position.count*3),3);
    const pos=geo.attributes.position,norm=geo.attributes.normal;
    for(let i=0;i<color.count;i++){
      m.material.color.toArray(color.array,i*3);
      if(m.userData.bench) {
        // Strip lights above the sample bench fall off toward its back wall.
        const level=T.MathUtils.clamp((pos.getY(i)-1.34)/1.14,0,1);
        const light=.54+.46*Math.max(0,norm.getY(i))+.26*Math.abs(norm.getZ(i));
        const glow=level*level;
        color.setXYZ(i,color.getX(i)*light+.018*glow,
          color.getY(i)*light+.16*glow,color.getZ(i)*light+.25*glow);
      }
    }
    geo.setAttribute("color",color);
    bins.get(k).push(geo);
    sources.add(m.geometry);
  });
  group.clear();
  for(const [k,geos] of bins){
    const mat=k==="lit"?new T.MeshBasicMaterial({vertexColors:true,toneMapped:false}):
      k==="glass"?new T.MeshStandardMaterial({vertexColors:true,transparent:true,opacity:.33,roughness:.17,metalness:.29,depthWrite:false}):
      new T.MeshStandardMaterial({vertexColors:true,metalness:.27,roughness:.52});
    if(k==="reflector")mat.side=T.DoubleSide;
    group.add(new T.Mesh(mergeGeometries(geos),mat));
    for(const geo of geos)geo.dispose();
  }
  for(const geo of sources)geo.dispose();
  return finishHardware(group);
}

export function casing(m,r=.055){
  const {width,height,depth}=m.geometry.parameters;
  m.geometry.dispose();
  m.geometry=new RoundedBoxGeometry(width,height,depth,1,r);
  return m;
}
