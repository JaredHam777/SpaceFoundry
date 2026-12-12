import * as THREE from "three";
import luna from "../../assets/textures/luna.webp";
import elevation from "../../assets/textures/luna-height.webp";
import jupiter from "../../assets/textures/jupiter.webp";
import europa from "../../assets/textures/europa.webp";

const charts={2:luna,3:jupiter,4:europa,elevation};
const loader=new THREE.TextureLoader();
const maps=new Map();

// The two lander charts and the orbital meshes share the same maps.
// Request each one only when its destination comes into range.
export function survey(site) {
  if(!maps.has(site)) {
    const map=loader.load(charts[site]);
    map.wrapS=THREE.RepeatWrapping;
    map.anisotropy=4;
    if(typeof site==="number") map.colorSpace=THREE.SRGBColorSpace;
    maps.set(site,map);
  }
  return maps.get(site);
}

const vertexShader=`
  varying vec3 n,v,axis;
  varying vec2 coord;
  void main(){
    coord=uv;
    n=mat3(modelMatrix)*normal;
    axis=mat3(modelMatrix)[1];
    vec4 point=modelMatrix*vec4(position,1.);
    v=cameraPosition-point.xyz;
    gl_Position=projectionMatrix*viewMatrix*point;
  }
`;

const fragmentShader=`
  varying vec3 n,v,axis;
  varying vec2 coord;
  uniform sampler2D chart,relief,bands;
  uniform vec3 sun;

  void main(){
    vec3 N=normalize(n), V=normalize(v);
    float facing=clamp(dot(N,V),0.,1.);
    float light=dot(N,sun);
    vec3 rgb=texture2D(chart,coord).rgb;
    #if SITE == 2
      // LOLA height differences in the local east and north directions.
      vec2 stepUV=1./vec2(textureSize(relief,0));
      vec3 tangent=cross(axis,N);
      vec3 east=tangent/max(.001,length(tangent));
      vec3 north=cross(N,east);
      float dx=texture2D(relief,coord+vec2(stepUV.x,0.)).r-texture2D(relief,coord-vec2(stepUV.x,0.)).r;
      float dy=texture2D(relief,coord+vec2(0.,stepUV.y)).r-texture2D(relief,coord-vec2(0.,stepUV.y)).r;
      float latitude=max(.15,length(tangent)/length(axis));
      vec3 slope=normalize(N-13.*(east*dx/latitude+north*dy));
      // Trace the solar horizon over nearby crater walls. Texture wrapping
      // keeps both the height field and the shadow continuous at longitude 0.
      vec2 ray=stepUV*vec2(dot(east,sun)/latitude,dot(north,sun));
      float h=texture2D(relief,coord).r;
      float horizon=0.;
      for(int i=1;i<=6;i++){
        float d=float(i*i)*.58;
        float wall=texture2D(relief,coord+ray*d).r;
        horizon=max(horizon,(wall-h)*15./d);
      }
      float direct=max(0.,dot(slope,sun))*smoothstep(-.10,.14,light-horizon);
      float albedo=dot(rgb,vec3(.25,.65,.10));
      rgb=pow(mix(vec3(albedo),rgb,.26),vec3(1.72));
      rgb*=vec3(.065,.077,.103)+vec3(1.67,1.60,1.56)*direct;
    #elif SITE == 3
      // Hubble resolves the storms. Add finer wisps aligned to the cloud
      // belts, curling around the Red Spot, for the close orbital view.
      vec2 p=(coord-vec2(.2,.374))*vec2(27.,18.);
      float swirl=5.*exp(-dot(p,p));
      vec2 vortex=mat2(cos(swirl),sin(swirl),-sin(swirl),cos(swirl))*p;
      vec2 flow=coord+(vortex-p)/vec2(27.,18.);
      vec2 curl=texture2D(relief,flow*vec2(8.,6.)).rg-.5;
      vec2 stream=flow*vec2(9.,24.)+curl*.16;
      vec2 eddy=texture2D(relief,stream).gr-.5;
      vec4 wisps=texture2D(relief,stream*vec2(2.,4.)+.27*eddy);
      float filament=smoothstep(.55,.88,.68*wisps.g+.32*wisps.b);
      rgb=texture2D(chart,coord+.0015*(wisps.rg-.5)).rgb;
      rgb*=1.+dot(wisps.rgb-.5,vec3(.43,.40,.13))+.18*eddy.y;
      rgb+=vec3(.105,.074,.047)*filament;
      // Hubble does not cover the poles. Blend to cold high-altitude haze
      // before either unobserved strip reaches the limb.
      float lat=abs(coord.y-.5);
      rgb=mix(rgb,vec3(.18,.16,.15),smoothstep(.37,.438,lat));
      rgb*=vec3(1.05,.93,.86);
    #elif SITE == 4
      // Separate ice and darker mineral deposits in the Europa mosaic.
      // The coverage of the stitched survey varies. Use a common base
      // scale and pick out broad, high-contrast fractures.
      rgb=textureLod(chart,coord,1.35).rgb;
      vec3 local=textureLod(chart,coord,3.25).rgb;
      float fissure=smoothstep(.018,.15,local.g-rgb.g);
      float oxide=smoothstep(.14,.36,rgb.r-rgb.b)*.46+fissure;
      rgb*=mix(vec3(.35,.73,1.34),vec3(1.14,.45,.16),min(1.,oxide));
    #elif SITE == 5
      // Lumen stores height in red and mountain texture in green.
      vec2 ridge=texture2D(bands,coord*vec2(24.,12.)).rg-.5;
      vec2 micro=texture2D(bands,coord*vec2(70.,35.)+ridge*.13).rg-.5;
      float h=texture2D(chart,coord+ridge*.003).r+.022*ridge.g+.013*micro.g;
      vec3 ocean=mix(vec3(.002,.032,.102),vec3(.008,.36,.39),smoothstep(.35,.50,h));
      vec3 land=mix(vec3(.036,.17,.058),vec3(.32,.35,.17),smoothstep(.52,.79,h));
      land*=.58+rgb.g+.64*ridge.g+.42*micro.g;
      land=mix(vec3(.21,.28,.19),land,smoothstep(.5,.54,h));
      rgb=mix(ocean,land,smoothstep(.486,.51,h));
      float cloud=texture2D(relief,coord+.0015*ridge).r;
      cloud*=.92+.42*ridge.r+.32*micro.r;
      rgb=mix(rgb,vec3(.92,.96,1.),smoothstep(.12,.88,cloud));
    #endif
    #if SITE != 2
      rgb*=vec3(.11,.14,.22)+max(light,0.)*1.14;
      float day=smoothstep(-.24,.25,light);
      #if SITE == 3
        rgb+=vec3(.48,.62,.83)*pow(1.-facing,5.)*(.14+.65*day);
      #elif SITE == 5
        rgb+=vec3(.08,.34,.9)*pow(1.-facing,3.)*(.18+day);
      #endif
    #endif
    gl_FragColor=vec4(rgb,1.);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }
`;

export function orbitalGlobe(site, radius, sun, chart=survey(site)) {
  const relief=site===2?survey("elevation"):site===3?maps.get("bands"):site===5?survey("clouds"):null;
  const material=new THREE.ShaderMaterial({
    defines:{SITE:site},vertexShader,fragmentShader,
    uniforms:{chart:{value:chart},relief:{value:relief},sun:{value:sun},bands:{value:maps.get("bands")}}
  });
  return new THREE.Mesh(new THREE.SphereGeometry(radius,192,128),material);
}

export function installCharts(earth){
  // Reuse the large Earth maps for the lunar lander and Lumen weather.
  const {land,clouds,bands}=earth.getObjectByName("EarthSurface").material.uniforms;
  maps.set("bands",bands.value);
  maps.set(0,land.value);
  maps.set("clouds",clouds.value);
  const style=document.createElement("style");
  style.textContent=`.terrain-2{background-image:url("${luna}")}.terrain-4{background-image:url("${europa}")}`;
  document.head.append(style);
}
