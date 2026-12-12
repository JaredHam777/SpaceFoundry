import * as THREE from "three";

/**
 * Procedural-ish star field plus a placeholder Milky Way band.
 * This will be replaced by a proper cubemap skybox once the concept art exists.
 */
export function createSkybox() {
  const geo = new THREE.SphereGeometry(9000, 64, 48);
  const mat = new THREE.ShaderMaterial({
    side: THREE.BackSide,
    depthWrite: false,
    uniforms: {
      sunDir:{value:new THREE.Vector3()},
      storm:{value:0}, flareTime:{value:0},
    },
    vertexShader: /* glsl */`
      varying vec3 vDir;
      void main() {
        vDir = normalize(position);
        // Infinite sky. Ignore camera translation and keep the disc behind
        // even the largest planets during transfers.
        vec4 clip = projectionMatrix * vec4(mat3(viewMatrix) * position, 1.);
        gl_Position = clip.xyww;
      }
    `,
    fragmentShader: /* glsl */`
      varying vec3 vDir;
      uniform vec3 sunDir;
      uniform float storm, flareTime;

      float hash(vec3 p) {
        p = fract(p * 0.3183099 + vec3(0.71, 0.113, 0.419));
        p *= 17.0;
        return fract(p.x * p.y * p.z * (p.x + p.y + p.z));
      }

      float noise(vec3 p) {
        vec3 i = floor(p);
        vec3 f = fract(p);
        f = f * f * (3.0 - 2.0 * f);
        return mix(
          mix(mix(hash(i + vec3(0,0,0)), hash(i + vec3(1,0,0)), f.x),
              mix(hash(i + vec3(0,1,0)), hash(i + vec3(1,1,0)), f.x), f.y),
          mix(mix(hash(i + vec3(0,0,1)), hash(i + vec3(1,0,1)), f.x),
              mix(hash(i + vec3(0,1,1)), hash(i + vec3(1,1,1)), f.x), f.y), f.z);
      }

      void main() {
        vec3 d = normalize(vDir);

        // Faint nebulous band across the sky (placeholder for the Milky Way).
        float band = smoothstep(0.18, 0.0, abs(d.y - 0.05 + 0.12 * sin(d.x * 2.0)));
        float clouds = noise(d * 3.0) * 0.6 + noise(d * 7.0) * 0.4;
        vec3 nebul = vec3(0.06, 0.07, 0.12) * band * (0.6 + clouds);

        // Star field via layered sparse noise.
        float s1 = pow(noise(d * 220.0), 48.0);
        float s2 = pow(noise(d * 480.0 + 13.0), 64.0);
        float stars = clamp((s1 + s2) * 3.0, 0.0, 1.0);
        vec3 starCol = mix(vec3(0.7, 0.8, 1.0), vec3(1.0, 0.9, 0.75), noise(d * 90.0));

        vec3 col = vec3(0.0) + nebul + starCol * stars;
        // Angular disc and optical bloom follow the same direction as the shadow light.
        float r=length(d-sunDir);
        float disc=1.-smoothstep(.026,.029,r);
        float rim=exp(-r*47.)*3.2+exp(-r*10.)*.56;
        vec3 axis=normalize(cross(sunDir,vec3(0.,1.,0.)));
        float angle=atan(dot(d,axis),dot(d,cross(axis,sunDir))+1e-7);
        float rays=pow(abs(cos(4.*angle+.72)),72.)*exp(-r*16.)*.85;
        float corona=noise(d*48.)*.36+.72;
        col+=vec3(1.,.73,.44)*(rim*corona+rays)+vec3(1.4,1.26,1.1)*disc;
        if(storm>0.) {
          float t=flareTime;
          float strand=noise(d*24.+t*.26);
          float stream=noise(vec3(cos(angle)*14.,sin(angle)*14.,t*.34+strand));
          float ray=pow(.5+.5*sin(angle*114.+strand*11.+t),6.)*stream;
          col+=storm*vec3(1.,.19,.035)*exp(-r*3.)*(.12+.54*strand+.46*stream+.22*ray);
          if(r<.42) {
            vec2 p=vec2(dot(d,axis),dot(d,cross(axis,sunDir)));
            float grain=noise(d*160.+t*.65);
            float radius=.045+.022*storm;
            float edge=r-radius+.004*(grain-.5);
            float fire=exp(-max(edge,0.)*48.);
            col+=storm*fire*vec3(3.,.7,.09)*(.7+grain+ray*.4);
            col+=storm*vec3(1.4,1.1,.68)*(1.-smoothstep(-.012,.002,edge));
            // Magnetic arcs lift off the limb in fine, moving filaments.
            for(int i=0;i<3;i++){
              float a=float(i)*2.24+.5;
              vec2 u=vec2(cos(a),sin(a));
              vec2 q=vec2(dot(p,u)-radius,dot(p,vec2(-u.y,u.x)));
              q.y*=1.55;
              float bend=length(q)-(.074+.033*sin(t*.85+a)+.012*strand);
              float loop=abs(bend+.005*(grain-.5));
              col+=storm*vec3(1.,.32,.06)*(exp(-loop*100.)*.85+exp(-loop*620.)*2.6)*(.3+grain);
            }
          }
        }
        gl_FragColor = vec4(col, 1.0);
      }
    `,
  });
  const mesh = new THREE.Mesh(geo, mat);
  mesh.name = "Skybox";
  mesh.frustumCulled = false;
  return mesh;
}


// Streaks travel away from the actual sun. Fade both ends of the volume
// so particles can recycle without popping as KIT flies through them.
export function createSolarWind() {
  const count=1200;
  const geometry=new THREE.BufferGeometry();
  const positions=new THREE.BufferAttribute(new Float32Array(count*6),3);
  const colors=new THREE.BufferAttribute(new Float32Array(count*6),3);
  const seeds=Array.from({length:count},()=>({
    x:Math.random()*80-40,y:Math.random()*80-40,
    phase:Math.random(),speed:.24+Math.random()*.45
  }));
  geometry.setAttribute("position",positions);
  geometry.setAttribute("color",colors);
  const wind=new THREE.LineSegments(geometry,new THREE.LineBasicMaterial({
    transparent:true,vertexColors:true,depthWrite:false,blending:THREE.AdditiveBlending,toneMapped:false
  }));
  const axis=new THREE.Vector3(0,0,1);
  wind.visible=false;
  wind.frustumCulled=false;
  wind.update=(origin,sun,time,strength)=>{
    wind.visible=strength>0;
    if(!wind.visible) return;
    wind.position.copy(origin);
    wind.quaternion.setFromUnitVectors(axis,sun);
    wind.material.opacity=strength;
    for(let i=0;i<count;i++) {
      const {x,y,phase,speed}=seeds[i];
      const u=(phase+time*speed)%1,z=40-80*u;
      const light=Math.sin(Math.PI*u)*speed;
      positions.setXYZ(2*i,x,y,z);
      positions.setXYZ(2*i+1,x,y,z+speed*4);
      colors.setXYZ(2*i,light,light*.52,light*.14);
    }
    positions.needsUpdate=colors.needsUpdate=true;
  };
  return wind;
}
