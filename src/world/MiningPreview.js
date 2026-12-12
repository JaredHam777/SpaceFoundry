import * as THREE from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import shipUrl from "../../assets/models/prospector.glb?url";
import asteroidUrl from "../../assets/models/asteroid.glb?url";

// Object-space stone grain stays continuous across the entire displaced surface.
function rockMaterial(sunDir) {
  return new THREE.ShaderMaterial({
    uniforms: { sunDir: { value: sunDir } },
    vertexShader: `
      varying vec3 p, n, world;
      void main() {
        p = position;
        n = normalize(mat3(modelMatrix)*normal);
        world = (modelMatrix*vec4(position,1.)).xyz;
        gl_Position = projectionMatrix*viewMatrix*vec4(world,1.);
      }`,
    fragmentShader: `
      varying vec3 p, n, world;
      uniform vec3 sunDir;
      float hash(vec3 v) {
        v = fract(v*.1031);
        v += dot(v, v.yzx + 33.33);
        return fract((v.x + v.y)*v.z);
      }
      float grain(vec3 v) {
        vec3 i=floor(v), f=fract(v);
        f=f*f*(3.-2.*f);
        vec3 x=vec3(1,0,0), y=x.zxy, z=x.yzx;
        return mix(mix(mix(hash(i),hash(i+x),f.x),mix(hash(i+y),hash(i+x+y),f.x),f.y),
                   mix(mix(hash(i+z),hash(i+x+z),f.x),mix(hash(i+y+z),hash(i+x+y+z),f.x),f.y),f.z);
      }
      void main() {
        float veins=grain(p*.64)+.25*grain(p*3.);
        float dust=grain(p*7.)*.56+grain(p*19.)*.29+grain(p*43.)*.15;
        float ore=smoothstep(.77,.82,veins)*smoothstep(.36,.71,dust);
        vec3 albedo=mix(vec3(.12,.109,.098),vec3(.52,.23,.071),ore);
        albedo*= (.46+veins)*(.19+1.7*dust);
        vec3 normal=normalize(n);
        vec3 dx=dFdx(world), dy=dFdy(world);
        vec3 u=cross(dy,normal), v=cross(normal,dx);
        float h=.095*dust+.13*veins;
        normal=normalize(normal-(dFdx(h)*u+dFdy(h)*v)/max(dot(dx,u),.000001));
        float diffuse=max(0.,dot(normal,sunDir));
        vec3 c=albedo*(vec3(.14,.18,.26)+vec3(1.8,1.65,1.48)*diffuse);
        gl_FragColor=vec4(c,1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  });
}

export async function createMiningPreview(sunDir) {
  const loader = new GLTFLoader();
  const [ship, rock] = await Promise.all([shipUrl, asteroidUrl].map(url => loader.loadAsync(url)));
  const group = new THREE.Group();
  const stone = rockMaterial(sunDir);
  rock.scene.traverse(node => { if (node.isMesh) node.material = stone; });
  rock.scene.position.set(12, 0, -3);
  ship.scene.position.set(-7, 0, 0);
  group.add(ship.scene, rock.scene);
  group.position.set(0, 0, 150);
  return group;
}
