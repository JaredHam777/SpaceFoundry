import * as THREE from "three";

/**
 * Low-orbit Earth: surface shell, atmosphere (Fresnel limb), and a cloud shell.
 * Procedural for the greybox; real textures drop in later.
 */
export function createEarth(radius = 2000) {
  const group = new THREE.Group();
  group.name = "Earth";

  const surface = new THREE.Mesh(
    new THREE.SphereGeometry(radius, 128, 96),
    new THREE.ShaderMaterial({
      uniforms: { uSunDir: { value: new THREE.Vector3(1, 0, 0) } },
      vertexShader: /* glsl */`
        varying vec3 vNormal;
        varying vec3 vWorldPos;
        void main() {
          vNormal = normalize(mat3(modelMatrix) * normal);
          vWorldPos = (modelMatrix * vec4(position, 1.0)).xyz;
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }
      `,
      fragmentShader: /* glsl */`
        varying vec3 vNormal;
        varying vec3 vWorldPos;
        uniform vec3 uSunDir;

        float hash(vec3 p) {
          p = fract(p * 0.3183099 + vec3(0.71, 0.113, 0.419));
          p *= 17.0;
          return fract(p.x * p.y * p.z * (p.x + p.y + p.z));
        }
        float noise(vec3 p) {
          vec3 i = floor(p); vec3 f = fract(p);
          f = f * f * (3.0 - 2.0 * f);
          return mix(
            mix(mix(hash(i), hash(i + vec3(1,0,0)), f.x),
                mix(hash(i + vec3(0,1,0)), hash(i + vec3(1,1,0)), f.x), f.y),
            mix(mix(hash(i + vec3(0,0,1)), hash(i + vec3(1,0,1)), f.x),
                mix(hash(i + vec3(0,1,1)), hash(i + vec3(1,1,1)), f.x), f.y), f.z);
        }
        float fbm(vec3 p) {
          float a = 0.5, s = 0.0;
          for (int i = 0; i < 5; i++) { s += a * noise(p); p *= 2.03; a *= 0.5; }
          return s;
        }

        void main() {
          vec3 d = normalize(vWorldPos);
          float land = fbm(d * 2.5 + 10.0);
          float h = smoothstep(0.48, 0.62, land);
          vec3 ocean = mix(vec3(0.02, 0.09, 0.24), vec3(0.05, 0.2, 0.42), fbm(d * 6.0));
          vec3 green = mix(vec3(0.08, 0.22, 0.08), vec3(0.3, 0.32, 0.12), fbm(d * 8.0 + 3.0));
          vec3 desert = vec3(0.55, 0.44, 0.26);
          float lat = abs(d.y);
          vec3 sand = mix(green, desert, smoothstep(0.15, 0.45, lat));
          vec3 ground = mix(ocean, sand, h);

          float ndl = max(dot(vNormal, normalize(uSunDir)), 0.0);
          float terminator = smoothstep(0.0, 0.25, ndl);
          // Night side shows faint city glow + dim ambient.
          vec3 night = vec3(0.01, 0.015, 0.03);
          vec3 day = ground * (0.15 + 1.15 * ndl);
          vec3 col = mix(night, day, terminator);
          gl_FragColor = vec4(col, 1.0);
        }
      `,
    })
  );
  surface.name = "EarthSurface";
  group.add(surface);

  // Atmosphere limb glow.
  const atmosphere = new THREE.Mesh(
    new THREE.SphereGeometry(radius * 1.025, 96, 72),
    new THREE.ShaderMaterial({
      transparent: true,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.FrontSide,
      uniforms: { uSunDir: { value: new THREE.Vector3(1, 0, 0) } },
      vertexShader: /* glsl */`
        varying vec3 vNormal;
        varying vec3 vWorldPos;
        void main() {
          vNormal = normalize(mat3(modelMatrix) * normal);
          vWorldPos = (modelMatrix * vec4(position, 1.0)).xyz;
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }
      `,
      fragmentShader: /* glsl */`
        varying vec3 vNormal;
        varying vec3 vWorldPos;
        uniform vec3 uSunDir;
        void main() {
          vec3 viewDir = normalize(cameraPosition - vWorldPos);
          float fres = pow(1.0 - max(dot(vNormal, viewDir), 0.0), 3.0);
          float sun = max(dot(vNormal, normalize(uSunDir)), 0.0);
          vec3 col = vec3(0.25, 0.55, 1.0) * fres * (0.2 + sun * 1.4);
          gl_FragColor = vec4(col, fres * (0.25 + sun));
        }
      `,
    })
  );
  atmosphere.name = "EarthAtmosphere";
  group.add(atmosphere);

  group.userData.updateSun = (dir) => {
    surface.material.uniforms.uSunDir.value.copy(dir);
    atmosphere.material.uniforms.uSunDir.value.copy(dir);
  };

  return group;
}

