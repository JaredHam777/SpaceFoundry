import * as T from "three";

// A periodic relief field. Store signed slopes and occlusion together so the
// smallest stones fade into the dust as their footprints shrink below a pixel.
function gritMap() {
  let seed=1871;
  const random=()=>((seed=Math.imul(1664525,seed)+1013904223>>>0)/4294967296);
  const size=512, count=size*size;
  const at=(x,y)=>(x&511)+((y&511)<<9);
  const relief=new Float32Array(count);
  const shade=new Float32Array(count);
  const lerp=T.MathUtils.lerp;
  for(let k=64;k>=1;k/=2) {
    const lattice=Float32Array.from({length:count},()=>random()-.5);
    for(let y=0;y<size;y++) for(let x=0;x<size;x++) {
      const l=x-x%k,b=y-y%k;
      const u=T.MathUtils.smoothstep(x-l,0,k),w=T.MathUtils.smoothstep(y-b,0,k);
      const value=lerp(lerp(lattice[at(l,b)],lattice[at(l+k,b)],u),
        lerp(lattice[at(l,b+k)],lattice[at(l+k,b+k)],u),w);
      relief[at(x,y)]+=value*.34*k**.71;
      shade[at(x,y)]+=value*.155;
    }
  }
  for(let i=0;i<4800;i++){
    const x=random()*512,y=random()*512;
    const crater=i<115;
    const r=crater?3+random()**4*28:1+random()**5*5;
    const aspect=.64+random()*.52;
    const limit=Math.ceil(r*1.6),tint=random()*.5-.31;
    for(let j=-limit;j<=limit;j++) for(let k=-limit;k<=limit;k++){
      const a=Math.floor(x)+j,b=Math.floor(y)+k;
      const d=Math.hypot(a-x,(b-y)/aspect)/r;
      if(d>1.45) continue;
      const p=at(a,b);
      if(crater){
        const profile=.092*Math.exp(-55*(d-1)**2)-.29*(1-T.MathUtils.smoothstep(d,0,1));
        relief[p]+=profile*r;
        shade[p]+=profile*.63;
      } else {
        relief[p]+=r*.53*Math.max(0,1-d*d);
        shade[p]+=d<1?tint:-.28*(1.45-d);
      }
    }
  }
  const bytes=new Uint8ClampedArray(count*4);
  for(let y=0;y<size;y++) for(let x=0;x<size;x++) {
    const i=at(x,y);
    bytes[4*i]=128+93*(relief[at(x-1,y)]-relief[at(x+1,y)]);
    bytes[4*i+1]=128+93*(relief[at(x,y-1)]-relief[at(x,y+1)]);
    bytes[4*i+2]=128+shade[i]*205;
    bytes[4*i+3]=255;
  }
  const tex=new T.DataTexture(new Uint8Array(bytes.buffer),size,size);
  tex.wrapS=tex.wrapT=T.RepeatWrapping;
  tex.minFilter=T.LinearMipmapLinearFilter;
  tex.magFilter=T.LinearFilter;
  tex.anisotropy=4;
  tex.generateMipmaps=tex.needsUpdate=true;
  return tex;
}

export function regolith() {
  const grit=gritMap();
  const material=new T.MeshStandardMaterial({vertexColors:true,roughness:1});
  // Both the ground and the instanced ejecta share metre coordinates.
  // Project along all three axes so vertical fractures retain their grain.
  material.onBeforeCompile=shader=>{
    shader.uniforms.grit={value:grit};
    const vary="varying vec3 rockPoint, rockNormal;\nvarying mat3 terrainFrame;\n";
    shader.vertexShader=vary+shader.vertexShader.replace("#include <begin_vertex>",`
      #include <begin_vertex>
      vec4 gritPosition=vec4(position,1.);
      #ifdef USE_INSTANCING
        gritPosition=instanceMatrix*gritPosition;
      #endif
      rockPoint=gritPosition.xyz;
      terrainFrame=mat3(modelViewMatrix);
      rockNormal=transpose(terrainFrame)*transformedNormal;
    `);
    shader.fragmentShader=vary+`
      uniform sampler2D grit;
      vec3 sampleDust(vec2 p){
        vec2 offset=texture2D(grit,p*.0087).rg-.5;
        vec3 coarse=texture2D(grit,p*.011+offset*.025).rgb-.5;
        vec3 mid=texture2D(grit,p*.051+coarse.xy*.009).rgb-.5;
        vec3 fine=texture2D(grit,p*.218+mid.xy*.007).rgb-.5;
        vec3 grains=texture2D(grit,p*.91).rgb-.5;
        return .59*coarse+.69*mid+.81*fine+.72*grains;
      }
    `+shader.fragmentShader.replace("#include <color_fragment>",`
      #include <color_fragment>
      vec3 weights=pow(abs(normalize(rockNormal)),vec3(4.));
      weights/=dot(weights,vec3(1.));
      vec3 soil=sampleDust(rockPoint.xz)*weights.y;
      vec3 slope=vec3(soil.x,0.,soil.y);
      float variation=soil.z;
      #ifdef USE_INSTANCING
        vec3 side=sampleDust(rockPoint.zy*2.)*weights.x;
        vec3 front=sampleDust(rockPoint.xy*2.)*weights.z;
        slope+=vec3(front.x,front.y+side.y,side.x);
        slope*=1.7;
        variation+=side.z+front.z;
      #endif
      diffuseColor.rgb*=clamp(.94+variation*1.68,.26,1.54);
    `).replace("#include <normal_fragment_maps>",`
      #include <normal_fragment_maps>
      normal=normalize(normal+terrainFrame*slope*.47);
    `);
  };
  return material;
}
