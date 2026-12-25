// The surface shader of the cab: light that comes in through the windows only, reflections of the windows, painted, moulded, trodden and brushed finishes, lit lamps.
import * as THREE from 'three';
import { LAMPS } from './kit.js';

const WINDOWS = 4;
const BOXES = 8;
/** car space (x forward, y left, z up) to three's axes */
export const three = (q, v = new THREE.Vector3()) => v.set(q[0], q[2], -q[1]);
const fill = (n, make) => Array.from({ length: n }, make);

/** shader values shared by everything in one cab */
export function sharedValues(windows, shade) {
  const at = (key) => fill(WINDOWS, (_, i) => (windows[i] ? three(windows[i][key]) : new THREE.Vector3(0, -900, 0)));
  const box = (hi) =>
    fill(BOXES, (_, i) => (shade[i] ? new THREE.Vector3(shade[i][0 + hi], shade[i][4 + hi], hi ? -shade[i][2] : -shade[i][3]) : new THREE.Vector3(0, -900 + hi, 0)));
  return {
    uToCar: { value: new THREE.Matrix4() },
    uWc: { value: at('c') },
    uWa: { value: at('a') },
    uWb: { value: at('b') },
    uWh: { value: fill(WINDOWS, (_, i) => (windows[i] ? new THREE.Vector3(windows[i].ha, windows[i].hb, windows[i].r) : new THREE.Vector3(0, 0, 0))) },
    uLo: { value: box(0) },
    uHi: { value: box(1) },
    uSky: { value: new THREE.Color() },
    uGround: { value: new THREE.Color() },
    uBounce: { value: new THREE.Color() },
    uCabLamp: { value: new THREE.Color() },
    uLamp: { value: new Float32Array(LAMPS) },
  };
}
const VERT_HEAD = `
attribute vec4 aMat; attribute vec4 aBake; uniform mat4 uToCar; uniform float uLamp[${LAMPS}];
varying vec4 vBake; varying vec3 vCar, vRest, vRestN; varying vec3 vKind; varying float vGlow;`;
const VERT_BODY = `
vBake=aBake; vRest=position; vRestN=normal; vKind=aMat.xyz; vGlow=uLamp[int(aMat.w+.5)]; vCar=(uToCar*mvPosition).xyz;`;
const FRAG_HEAD = `
uniform mat4 uToCar; uniform vec3 uWc[${WINDOWS}],uWa[${WINDOWS}],uWb[${WINDOWS}],uWh[${WINDOWS}],uLo[${BOXES}],uHi[${BOXES}]; uniform vec3 uSky,uGround,uBounce,uCabLamp;
varying vec4 vBake; varying vec3 vCar, vRest, vRestN; varying vec3 vKind; varying float vGlow;
float cH(vec2 p){vec3 q=fract(vec3(p.xyx)*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
float cN(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(cH(i),cH(i+vec2(1,0)),f.x),mix(cH(i+vec2(0,1)),cH(i+vec2(1,1)),f.x),f.y);}
// how much of a ray from p along d leaves through a window; soft is the spread of the ray
float cWin(vec3 p,vec3 d,float soft){
  float s=0.;
  for(int i=0;i<${WINDOWS};i++){ vec3 n=cross(uWa[i],uWb[i]); float k=dot(d,n); float t=dot(uWc[i]-p,n)/(abs(k)<1e-4?1e-4:k); if(t<=0.)continue;
    vec3 q=p+d*t-uWc[i]; vec2 e=abs(vec2(dot(q,uWa[i]),dot(q,uWb[i])))-uWh[i].xy+uWh[i].z; float r=length(max(e,0.))+min(max(e.x,e.y),0.)-uWh[i].z; float w=.003+t*soft;
    s=max(s,smoothstep(w,-w,r)); }
  return s; }
float cOpen(vec3 p,vec3 d){
  vec3 inv=1./(abs(d)+vec3(1e-5))*sign(d+vec3(1e-7));
  for(int i=0;i<${BOXES};i++){ vec3 a=(uLo[i]-p)*inv,b=(uHi[i]-p)*inv; vec3 lo=min(a,b),hi=max(a,b); float n=max(max(lo.x,lo.y),max(lo.z,.025)),f=min(hi.x,min(hi.y,hi.z)); if(n<f)return 0.; }
  return 1.; }
float cHeight,cTone,cRough;
// relief (metres), shade and roughness of a finish at a place on the surface
void cFinish(){
  vec3 a=abs(vRestN); vec2 p=a.y>max(a.x,a.z)?vRest.xz:a.x>a.z?vRest.zy:vRest.xy; vec2 w=fwidth(p); float px=max(w.x,w.y); int k=int(vKind.z+.5);
  cHeight=0.; cTone=1.; cRough=0.;
  float big=cN(p*3.1)*.6+cN(p*8.3)*.4;
  #define FADE(s) (1.-smoothstep(.25,.9,px/(s)))
  if(k==1){ cHeight=.00011*cN(p*210.)*FADE(.005)+.00022*cN(p*38.)*FADE(.026); cTone=.93+.1*big; cRough=.16*(cN(p*14.)-.5); }
  else if(k==2){ cHeight=.00005*cN(p*160.)*FADE(.006); cTone=.97+.04*big+.02*(cN(p*700.)-.5)*FADE(.0015); cRough=.12*(cN(p*6.)-.4); }
  else if(k==3){ vec2 g=p/.034; vec2 c=floor(g); vec2 f=fract(g)-.5; float s=mod(c.x+c.y,2.)<.5?1.:-1.; vec2 q=vec2(f.x+f.y*s,f.y-f.x*s)*.7071; float e=length(q*vec2(1.65,5.2)); float m=(1.-smoothstep(.72,1.02,e)); float fd=FADE(.02);
    cHeight=.0013*m*fd; cTone=mix(1.,mix(.66,1.12,m),fd)*(.72+.4*big); cRough=mix(.2,-.1,m)*fd+.2*(big-.5); }
  else if(k==4){ float f=cN(p*420.)*FADE(.003); cTone=.86+.2*big+.16*(f-.5); cRough=.2*(big-.5); cHeight=.0001*f; }
  else if(k==5){ cHeight=(.00022*cN(p*330.)+.00025*cN(p*150.+7.))*FADE(.004); cTone=.92+.14*big; cRough=.14*(cN(p*22.)-.5); }
  else if(k==6){ float f=cN(vec2(p.x*24.,p.y*900.))*FADE(.0016); cTone=.92+.12*f; cRough=.16*(f-.5)+.14*(cN(p*30.)-.5); }
  else if(k==7){ cTone=.95+.05*big+.07*(cN(p*520.)-.5)*FADE(.002); cRough=.1*(big-.5); }
  else if(k==8){ cTone=.86+.3*cN(p*26.); cRough=.14*(cN(p*40.)-.5); }
  else if(k==9){ float t=sin(p.x*2600.)*sin(p.y*2600.)*FADE(.0025); cHeight=.0001*t; cTone=.92+.08*t+.08*(big-.5); }
  else if(k==10){ cHeight=.0002*cN(p*620.)*FADE(.0017); cTone=.94+.1*big; }
}`;
const BUMP = `
{ vec3 q=-vViewPosition,sx=dFdx(q),sy=dFdy(q); vec3 r1=cross(sy,normal),r2=cross(normal,sx); float det=dot(sx,r1); vec3 g=sign(det)*(dFdx(cHeight)*r1+dFdy(cHeight)*r2); normal=normalize(abs(det)*normal-g); }`;
// edges that turn within one picture point get a wider, weaker highlight, or they would sparkle
const CALM = `
{ vec3 nx=dFdx(normal),ny=dFdy(normal); material.roughness=min(1.,sqrt(material.roughness*material.roughness+min(1.2*(dot(nx,nx)+dot(ny,ny)),.35))); }`;
const SUN = `directLight.color *= cSun( directLight.direction );`;
const GATHER = `
{ reflectedLight.directSpecular=min(reflectedLight.directSpecular,vec3(.7)); // the sun on a hair-thin edge must not flash white
  vec3 lift=vBake.x*uSky+vBake.y*uGround+vBake.z*uBounce+vBake.w*uCabLamp; irradiance=lift;
  vec3 rv=mat3(uToCar)*reflect(-geometryViewDir,normal); float w=cWin(vCar,rv,.02+material.roughness*.75);
  float up=smoothstep(-.75,.7,rv.y); vec3 room=(uBounce*vBake.z*(.45+.75*up)+uCabLamp*vBake.w*.4*up+uSky*vBake.x*.6)*.32*(.75+.5*smoothstep(-.6,.9,rv.x));
  radiance=mix(room,radiance*mix(.42,1.,smoothstep(-.06,.05,rv.y)),w*mix(1.,.55,material.roughness)); }`;
const FRAG_SUN = `
float cSun(vec3 dir){ vec3 d=normalize(mat3(uToCar)*dir); return cWin(vCar,d,.006)*cOpen(vCar,d); }`;

/** makes a standard material behave as a surface inside the cab */
export function inCab(mat, shared) {
  mat.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, shared);
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', `#include <common>${VERT_HEAD}`)
      .replace('#include <project_vertex>', `#include <project_vertex>${VERT_BODY}`);
    const begin = THREE.ShaderChunk.lights_fragment_begin
      .replace('getDirectionalLightInfo( directionalLight, directLight );', `getDirectionalLightInfo( directionalLight, directLight ); ${SUN}`)
      .replace(
        'getSpotLightInfo( spotLight, geometryPosition, directLight );',
        'getSpotLightInfo( spotLight, geometryPosition, directLight ); directLight.color = vec3( 0.0 );',
      );
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', `#include <common>${FRAG_HEAD}${FRAG_SUN}`)
      .replace('#include <color_fragment>', '#include <color_fragment>\ncFinish(); diffuseColor.rgb*=cTone;')
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor=clamp(vKind.x+cRough,.04,1.);')
      .replace('#include <metalnessmap_fragment>', 'float metalnessFactor=vKind.y;')
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>${BUMP}`)
      .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance+=diffuseColor.rgb*vGlow;')
      .replace('#include <lights_physical_fragment>', `#include <lights_physical_fragment>${CALM}`)
      .replace('#include <lights_fragment_begin>', begin)
      .replace('#include <lights_fragment_end>', `${GATHER}\n#include <lights_fragment_end>`);
  };
  mat.customProgramCacheKey = () => 'cab';
  return mat;
}
/** a three.js geometry from collected shapes and their baked light; pivot moves its origin (car space) */
export function geometryOf(b, light, pivot = [0, 0, 0]) {
  const g = new THREE.BufferGeometry();
  const n = b.count;
  const [p, m] = [new Float32Array(n * 3), new Float32Array(n * 3)];
  for (let i = 0; i < n; i++) {
    p.set([b.p[i * 3] - pivot[0], b.p[i * 3 + 2] - pivot[2], -(b.p[i * 3 + 1] - pivot[1])], i * 3);
    m.set([b.n[i * 3], b.n[i * 3 + 2], -b.n[i * 3 + 1]], i * 3);
  }
  const put = (name, a, k) => g.setAttribute(name, new THREE.BufferAttribute(a, k));
  put('position', p, 3);
  put('normal', m, 3);
  put('color', new Float32Array(b.c), 3);
  put('uv', new Float32Array(b.t), 2);
  put('aMat', new Float32Array(b.m), 4);
  put('aBake', light, 4);
  g.setIndex(b.i);
  return g;
}
