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
      strength:{value:1},
    },
    vertexShader: /* glsl */`
      varying vec3 vDir;
      void main() {
        vDir = normalize(position);
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: /* glsl */`
      varying vec3 vDir;
      uniform vec3 sunDir;
      uniform float strength;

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
        float disc=1.-smoothstep(.014,.016,r);
        float rim=exp(-r*66.)*1.6+exp(-r*12.)*.26;
        vec3 axis=normalize(cross(sunDir,vec3(0.,1.,0.)));
        float angle=atan(dot(d,axis),dot(d,cross(axis,sunDir))+1e-7);
        float rays=pow(abs(cos(6.*angle)),32.)*exp(-r*26.)*.55;
        col+=strength*(vec3(1.,.69,.38)*(rim+rays)+vec3(1.25)*disc);
        gl_FragColor = vec4(col, 1.0);
      }
    `,
  });
  const mesh = new THREE.Mesh(geo, mat);
  mesh.name = "Skybox";
  mesh.frustumCulled = false;
  return mesh;
}

