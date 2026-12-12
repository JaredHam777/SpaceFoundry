// One repeatable surface map shared by all industrial materials. The channels
// encode mottled finish, fine scratches, and pits in the protective coating.
import * as THREE from "three";

function makeWearMap() {
  const size = 512;
  let seed = 19;
  const random = () => ((seed = Math.imul(seed,1664525) + 1013904223 >>> 0) / 4294967296);
  const data = new Uint8Array(size * size * 4);
  const fields = [4, 8, 16, 32, 64, 128, 256].map(n => {
    const grid = Float32Array.from({length:n*n}, random);
    const sample = (i,j) => grid[(j % n)*n + i % n];
    return (x,y) => {
      const u = x*n/size, v = y*n/size;
      const i = Math.floor(u), j = Math.floor(v);
      const a = u-i, b = v-j;
      return (1-b)*((1-a)*sample(i,j)+a*sample(i+1,j)) +
        b*((1-a)*sample(i,j+1)+a*sample(i+1,j+1));
    };
  });
  for (let y=0;y<size;y++) for (let x=0;x<size;x++) {
    const i = (y*size+x)*4;
    let noise = 0;
    for (const f of fields) noise += f(x,y);
    data[i] = Math.min(255,Math.max(0,128 + (noise-3.5)*79 + (random()-.5)*46));
    data[i+2] = random() < .008 ? random()*240 : 0;
    data[i+3] = 255;
  }
  for (let line=0;line<105;line++) {
    const x = random()*size, y = random()*size;
    const angle = random()<.55 ? random()*.26 : random()*Math.PI;
    const length = 3 + random()**3*30;
    for (let t=0;t<length;t++) {
      const u = Math.floor(x+Math.cos(angle)*t+size)%size;
      const v = Math.floor(y+Math.sin(angle)*t+size)%size;
      data[(v*size+u)*4+1] = Math.sin(Math.PI*t/length)*(100+random()*155);
    }
  }
  const tex = new THREE.DataTexture(data,size,size);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.generateMipmaps = true;
  tex.minFilter = THREE.LinearMipmapLinearFilter;
  tex.magFilter = THREE.LinearFilter;
  tex.needsUpdate = true;
  return tex;
}

const wear = makeWearMap();
const treated = new WeakSet();

export function finishHardware(group) {
  group.traverse(mesh => {
    const mat = mesh.material;
    if (!mesh.isMesh || !mat?.isMeshStandardMaterial || mat.transparent) return;
    mesh.receiveShadow = true;
    mesh.castShadow = true;
    if (treated.has(mat) || mat.emissive.getHex() || /Grid|PV/.test(mat.name)) return;
    treated.add(mat);
    mat.onBeforeCompile = shader => {
      shader.uniforms.wearMap = { value: wear };
      const vary = "varying vec3 part, faceDir;\n";
      shader.vertexShader = vary + shader.vertexShader.replace("#include <begin_vertex>", `
        #include <begin_vertex>
        part = position;
        faceDir = normal;
      `);
      shader.fragmentShader = vary + "uniform sampler2D wearMap;\n" + shader.fragmentShader
        .replace("#include <color_fragment>", `
          #include <color_fragment>
          // Triplanar projection avoids UV seams on cylinders and bevels.
          vec3 weights = pow(abs(normalize(faceDir)), vec3(5.));
          weights /= dot(weights,vec3(1.));
          vec3 p = part*.58;
          vec3 film = weights.x*texture2D(wearMap,p.zy).rgb
                    + weights.y*texture2D(wearMap,p.xz).rgb
                    + weights.z*texture2D(wearMap,p.xy).rgb;
          float stain = smoothstep(.55,.93,film.r);
          diffuseColor.rgb *= (1.04 - .19*film.r - .13*stain - .19*film.b);
          diffuseColor.rgb = mix(diffuseColor.rgb,vec3(.47,.48,.5),film.g*.18);
        `)
        .replace("#include <roughnessmap_fragment>", `
          #include <roughnessmap_fragment>
          roughnessFactor = clamp(roughnessFactor+.25*(film.r-.4)+.12*stain-.07*film.g,.17,.93);
        `);
    };
    mat.needsUpdate = true;
  });
  return group;
}
