import * as THREE from "three";
import surfaceUrl from "../../assets/textures/earth.jpg";
import cloudUrl from "../../assets/textures/cloud_combined_2048.jpg";
import nightUrl from "../../assets/textures/land_ocean_ice_lights_2048.jpg";
import { orbitalWorks } from "./OrbitalWorks.js";

const vertexShader = `
  varying vec2 coord;
  varying vec3 n, v;
  void main() {
    coord = uv;
    n = mat3(modelMatrix) * normal;
    vec4 world = modelMatrix * vec4(position, 1.);
    v = cameraPosition - world.xyz;
    gl_Position = projectionMatrix * viewMatrix * world;
  }`;

// Repeatable, mipmapped detail bands. Coarse terrain, finer relief and
// point lights share one lookup, with the texture fixed to the globe.
function detailAtlas() {
  const size = 512;
  let seed = 98123;
  const random = () => ((seed = (Math.imul(seed,1664525)+1013904223)>>>0)/4294967296);
  const data = new Uint8Array(size*size*4);
  const smooth = t => t*t*(3-2*t);
  for (const [channel,frequency] of [8,32,128,512].entries()) {
    const grid = Float32Array.from({length:frequency*frequency},random);
    const at = (i,j) => grid[(j%frequency)*frequency+(i%frequency)];
    for (let y=0;y<size;y++) for (let x=0;x<size;x++) {
      const u=x*frequency/size,v=y*frequency/size;
      const i=Math.floor(u),j=Math.floor(v),a=smooth(u-i),b=smooth(v-j);
      data[(y*size+x)*4+channel]=255*((1-b)*((1-a)*at(i,j)+a*at(i+1,j))+
        b*((1-a)*at(i,j+1)+a*at(i+1,j+1)));
    }
  }
  const texture=new THREE.DataTexture(data,size,size);
  texture.wrapS=texture.wrapT=THREE.RepeatWrapping;
  texture.generateMipmaps=true;
  texture.minFilter=THREE.LinearMipmapLinearFilter;
  texture.magFilter=THREE.LinearFilter;
  texture.needsUpdate=true;
  return {value:texture};
}

export function createEarth(radius = 6371) {
  const earth = new THREE.Group();
  const loader = new THREE.TextureLoader();
  function map(url, color = true) {
    const tex = loader.load(url);
    tex.wrapS = THREE.RepeatWrapping;
    if (!color) tex.wrapT = THREE.RepeatWrapping;
    if (color) tex.colorSpace = THREE.SRGBColorSpace;
    tex.anisotropy = 4;
    return { value: tex };
  }
  const uniforms = {
    industry: { value: 0 },
    bands: detailAtlas(), land: map(surfaceUrl), clouds: map(cloudUrl, false), cities: map(nightUrl),
    sun: { value: new THREE.Vector3() }, drift: { value: 0 },
  };
  const ground = new THREE.ShaderMaterial({
    uniforms, vertexShader,
    fragmentShader: `
      varying vec2 coord;
      varying vec3 n, v;
      uniform vec3 sun;
      uniform sampler2D land, clouds, cities, bands;
      uniform float drift, industry;
      // Four bilinear taps reconstruct a cubic B-spline. City brightness
      // describes a region, so individual atlas texels never become buildings.
      vec3 cubic(sampler2D atlas, vec2 uv) {
        vec2 size = vec2(textureSize(atlas,0));
        vec2 p = uv*size-.5, f = fract(p), b = floor(p);
        vec2 w0 = (1.-f)*(1.-f)*(1.-f)/6.;
        vec2 w1 = (4.-6.*f*f+3.*f*f*f)/6.;
        vec2 w3 = f*f*f/6.;
        vec2 w2 = 1.-w0-w1-w3;
        vec2 g = w0+w1;
        vec2 lo = (b-.5+w1/g)/size;
        vec2 hi = (b+1.5+w3/(w2+w3))/size;
        return mix(mix(texture2D(atlas,hi).rgb,texture2D(atlas,vec2(lo.x,hi.y)).rgb,g.x),
                   mix(texture2D(atlas,vec2(hi.x,lo.y)).rgb,texture2D(atlas,lo).rgb,g.x),g.y);
      }
      void main() {
        vec3 N = normalize(n), V = normalize(v);
        float mu = clamp(dot(N,V),0.,1.);
        float light = dot(N,sun);
        float day = smoothstep(-.095,.10,light);
        float haze = pow(1.-mu, 3.);
        float closeUp = smoothstep(.055,.43,mu);
        vec4 terrain = texture2D(bands,coord*vec2(47.,23.));
        vec4 grain = texture2D(bands,coord*vec2(181.,91.)+terrain.gb*.003);
        vec2 distort = (terrain.gb-.5)*.75 + (grain.rg-.5)*.3;
        vec2 uv = coord + closeUp*distort*vec2(.00018,.00036);
        vec3 base = texture2D(land,uv).rgb;
        float sea = smoothstep(-.008,.002,base.b-max(base.r,base.g))
                    * (1.-smoothstep(.005,.022,base.g-base.b));
        sea = max(sea,1.-smoothstep(.004,.015,max(base.g,base.r)));
        float relief = dot(terrain-.5,vec4(.22,.32,.27,.08)) +
                       dot(grain.rgb-.5,vec3(.29,.18,.12));
        vec3 ground = base*1.6*(1.+closeUp*relief);
        // Suppress JPEG blocks in deep water while preserving bright shelves.
        vec3 ocean = vec3(.002,.015,.049) + vec3(.009,.19,.19)*smoothstep(.006,.14,base.g);
        ocean *= 1.+.22*relief;
        vec3 color = mix(ground,ocean,sea);
        vec2 q = coord + vec2(drift,.00035/(mu+.12));
        vec4 weather = texture2D(bands,q*vec2(33.,17.));
        vec2 curl = vec2(weather.g-.5,.5-weather.r);
        vec2 cloudUV = q + closeUp*(curl*.00064+(weather.ba-.5)*.00017);
        float cloud = cubic(clouds,cloudUV).r;
        vec2 local = cloudUV*vec2(1.,.5);
        float billow = texture2D(clouds,local*vec2(9.,12.)+curl*.002).r;
        float mist = texture2D(clouds,local*vec2(38.,43.)+curl*.006).r;
        cloud = clamp(cloud + closeUp*sqrt(cloud)*
          (.57*(billow-.42)+.29*(mist-.37)+.21*(weather.b-.5)+.08*(grain.b-.5)),0.,1.);
        float shadow = cubic(clouds,cloudUV + vec2(.0009,-.0008)).r;
        color *= 1.-.55*shadow;
        color += sea*pow(max(dot(reflect(-sun,N),V),0.),95.)*vec3(1.1,1.,.82)*(.46+relief*.65);
        color = mix(color,vec3(.93,.96,1.),smoothstep(.115,.94,cloud));
        color *= .32+1.18*sqrt(max(0.,light));
        float city = cubic(cities,uv).r;
        float density = smoothstep(.002,.6,city)*(1.-.9*sea);
        float streets = .42*terrain.g+.26*terrain.b+.32*grain.g;
        float blocks = smoothstep(.58,.84,streets+grain.b*.18+density*.165);
        float lights = blocks * smoothstep(.55,.76,grain.a + .11*terrain.a);
        float network = smoothstep(.89,.995,1.-abs(grain.g-.48)*2.)*blocks;
        float glow = density*(.018+.042*streets+closeUp*(1.85*lights+.26*network));
        vec3 night = vec3(.0015,.005,.015)*(1.+.6*cloud+.5*relief)
          + glow*vec3(1.5,.8,.32)*(1.-.87*cloud);
        color = mix(night,color,day);
        if(industry>.5) {
          float mills = smoothstep(.48,.72,streets+.12*grain.b);
          float lanes = smoothstep(.91,.99,1.-abs(terrain.r-.52)*2.);
          float grid = (.18+.82*(1.-sea))*(.04+1.8*mills*lights+.48*lanes+.5*network);
          color = color*.64+vec3(1.65,.75,.21)*grid*(1.-.54*cloud);
        }
        color = mix(color,vec3(.085,.34,.86)*(.15+day),.66*haze);
        color += vec3(.1,.36,.83)*pow(1.-mu,11.)*(.23+day);
        gl_FragColor = vec4(color,1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  });
  const surface = new THREE.Mesh(new THREE.SphereGeometry(radius, 320, 192), ground);
  surface.name = "EarthSurface";
  earth.add(surface);

  // On the back face, the impact parameter is the distance from the ray to
  // the centre of Earth. Fade outwards from sea level to the top of the air.
  const atmosphere = new THREE.Mesh(new THREE.SphereGeometry(radius*1.014,320,192),
    new THREE.ShaderMaterial({
      vertexShader, uniforms, transparent: true, depthWrite: false,
      side: THREE.BackSide, blending: THREE.AdditiveBlending,
      fragmentShader: `
        varying vec3 n,v;
        uniform vec3 sun;
        void main() {
          vec3 N=normalize(n), V=normalize(v);
          float height=max(0.,1.014*length(cross(N,V))-1.);
          float glow=exp(-height*355.)*(1.-smoothstep(.01,.014,height));
          float day=smoothstep(-.16,.17,dot(normalize(N-dot(N,V)*V),sun));
          gl_FragColor=vec4(mix(vec3(.08,.31,.87),vec3(.58,.87,1.),glow),glow*(.19+.78*day));
        }`,
    }));
  atmosphere.name = "Atmosphere";
  earth.add(atmosphere);
  earth.rotation.set(1.33, -.05, .15);
  earth.userData.industrialize=()=>{
    if(uniforms.industry.value) return;
    uniforms.industry.value=1;
    orbitalWorks(earth);
  };
  earth.userData.updateSun = (dir,dt) => {
    uniforms.sun.value.copy(dir);
    uniforms.drift.value += dt * .000022;
    surface.rotation.y += dt * .00023;
  };
  return earth;
}

