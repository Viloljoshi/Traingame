// The surface shader of the cab. It takes the light of the scene (sun, sky, surroundings) but lets it in through the windows only, and adds
// fine surface patterns, lit lamps and the cab's own lamp by night, without any light of its own in the scene.
import * as THREE from 'three';
import { LAMPS } from './kit.js';
import { cross, dot, scale } from './build.js';

const PANES = 6;
const BOXES = 3;
/** places at which the desk's edge is known to the shader */
export const EDGE = 24;
const fill = (n, make) => Array.from({ length: n }, (_, i) => make(i));
const vec = (a) => new THREE.Vector3(...a);

/** values shared by every material of one cab; quads and boxes as in bake.js, edge as in desk.js */
export function sharedValues(quads, boxes, edge) {
  // each pane is a slanted piece: the point c + a*u + b*v; du and dv give u and v back
  const pane = (q) => {
    const n = cross(q.a, q.b);
    const k = 1 / dot(n, n);
    return { c: q.c, n, du: scale(cross(q.b, n), k), dv: scale(cross(n, q.a), k), size: [Math.hypot(...q.a), Math.hypot(...q.b), 0] };
  };
  const none = { c: [0, -900, 0], n: [0, 1, 0], du: [9, 0, 0], dv: [0, 0, 9], size: [1, 1, 0] };
  const panes = fill(PANES, (i) => (quads[i] ? pane(quads[i]) : none));
  const of = (key) => ({ value: panes.map((p) => vec(p[key])) });
  const side = (k) => ({ value: fill(BOXES, (i) => (boxes[i] ? vec(boxes[i].slice(k, k + 3)) : new THREE.Vector3(0, -900 + k, 0))) });
  return {
    uToCar: { value: new THREE.Matrix4() },
    uPc: of('c'),
    uPn: of('n'),
    uPu: of('du'),
    uPv: of('dv'),
    uPs: of('size'),
    uLo: side(0),
    uHi: side(3),
    uEdge: { value: edge.at.map(([x, y]) => new THREE.Vector2(x, y)) },
    uEdgeZ: { value: new THREE.Vector2(edge.from, edge.to) },
    uCabLamp: { value: new THREE.Color(0) },
    uLamp: { value: new Float32Array(LAMPS) },
  };
}
const VERT_HEAD = `
attribute vec4 aMat; attribute vec4 aBake; uniform mat4 uToCar; uniform float uLamp[${LAMPS}];
varying vec4 vBake; varying vec3 vCar, vRest, vRestN, vKind; varying float vGlow;`;
const VERT_BODY = `
vBake=aBake; vRest=position; vRestN=normal; vKind=aMat.xyz; vGlow=uLamp[int(aMat.w+.5)]; vCar=(uToCar*mvPosition).xyz;`;
const FRAG_HEAD = `
uniform mat4 uToCar; uniform vec3 uPc[${PANES}],uPn[${PANES}],uPu[${PANES}],uPv[${PANES}],uPs[${PANES}],uLo[${BOXES}],uHi[${BOXES}]; uniform vec3 uCabLamp; uniform vec2 uEdge[${EDGE}],uEdgeZ;
varying vec4 vBake; varying vec3 vCar, vRest, vRestN, vKind; varying float vGlow;
float cH(vec2 p){vec3 q=fract(vec3(p.xyx)*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
float cN(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(cH(i),cH(i+vec2(1,0)),f.x),mix(cH(i+vec2(0,1)),cH(i+vec2(1,1)),f.x),f.y);}
// how much of a ray from p along d leaves through a window; soft is the spread of the ray
float cWin(vec3 p,vec3 d,float soft){
  float s=0.;
  for(int i=0;i<${PANES};i++){ float k=dot(d,uPn[i]); float t=dot(uPc[i]-p,uPn[i])/(abs(k)<1e-5?1e-5:k); if(t<=0.)continue;
    vec3 q=p+d*t-uPc[i]; vec2 e=(1.-abs(vec2(dot(q,uPu[i]),dot(q,uPv[i]))))*uPs[i].xy; float w=.004+t*soft; s=max(s,smoothstep(-w,w,min(e.x,e.y))); }
  return s; }
float cOpen(vec3 p,vec3 d){
  vec3 inv=1./(abs(d)+vec3(1e-5))*sign(d+vec3(1e-7));
  for(int i=0;i<${BOXES};i++){ vec3 a=(uLo[i]-p)*inv,b=(uHi[i]-p)*inv; vec3 lo=min(a,b),hi=max(a,b); if(max(max(lo.x,lo.y),max(lo.z,.03))<min(hi.x,min(hi.y,hi.z)))return 0.; }
  return 1.; }
vec2 cEdge(float z){ float k=clamp((z-uEdgeZ.x)/(uEdgeZ.y-uEdgeZ.x),0.,1.)*${EDGE - 1}.; int i=min(int(k),${EDGE - 2}); return mix(uEdge[i],uEdge[i+1],k-float(i)); }
// the shadow of the desk: where the ray comes up through its plane it must be this side of the edge
float cDesk(vec3 p,vec3 d){ if(d.y<.02)return 1.; vec2 e=cEdge(p.z); for(int i=0;i<2;i++)e=cEdge(p.z+d.z*max(0.,e.y-p.y)/d.y); float t=(e.y-p.y)/d.y; return t<.004?1.:1.-smoothstep(-.004,.004,p.x+d.x*t-e.x); }
float cSun(vec3 dir){ vec3 d=normalize(mat3(uToCar)*dir); return cWin(vCar+d*.01,d,.006)*cOpen(vCar,d)*cDesk(vCar,d); }
float cHeight,cTone,cRough;
// relief (metres), shade and roughness of a surface pattern
void cFinish(){
  vec3 a=abs(vRestN); vec2 p=a.y>max(a.x,a.z)?vRest.xz:a.x>a.z?vRest.zy:vRest.xy; vec2 w=fwidth(p); float px=max(w.x,w.y); int k=int(vKind.z+.5);
  cHeight=0.; cTone=1.; cRough=0.; float big=cN(p*3.1)*.6+cN(p*8.3)*.4;
  #define FADE(s) (1.-smoothstep(.25,.9,px/(s)))
  if(k==1){ cHeight=.00010*cN(p*420.)*FADE(.0025); cTone=.95+.08*big; cRough=.12*(cN(p*14.)-.5); }
  else if(k==2){ cHeight=.00007*cN(p*260.)*FADE(.004); cTone=.965+.05*big; cRough=.12*(cN(p*6.)-.4); }
  else if(k==3){ cTone=.9+.2*cN(p*26.); cRough=.14*(cN(p*40.)-.5); }
  else if(k==4){ cHeight=(.0002*cN(p*330.)+.0002*cN(p*150.+7.))*FADE(.004); cTone=.93+.12*big; cRough=.14*(cN(p*22.)-.5); }
  else if(k==5){ float f=cN(vec2(p.x*24.,p.y*900.))*FADE(.0016); cTone=.93+.1*f; cRough=.14*(f-.5)+.1*(cN(p*30.)-.5); }
  else if(k==6){ float t=sin(p.x*1700.)*sin(p.y*1700.)*FADE(.003); vec2 c=p/.021; c.x+=.5*mod(floor(c.y),2.); vec2 f=abs(fract(c)-.5); float s=smoothstep(.09,.05,abs(f.x+f.y*.6-.2))*step(.35,cH(floor(c)))*FADE(.012); cHeight=.0001*t; cTone=(.92+.08*t+.08*(big-.5))*mix(1.,.62,s); }
  else if(k==7){ vec2 g=fract(p/.026)-.5; float dotty=smoothstep(.34,.26,length(g))*FADE(.014); float speck=step(.93,cH(floor(p*330.)))*FADE(.003); cHeight=.0006*dotty; cTone=(.82+.24*big)*(1.+.12*dotty)+.35*speck; cRough=-.12*dotty+.2*(big-.5); }
}`;
const BUMP = `
{ vec3 q=-vViewPosition,sx=dFdx(q),sy=dFdy(q); vec3 r1=cross(sy,normal),r2=cross(normal,sx); float det=dot(sx,r1); vec3 g=sign(det)*(dFdx(cHeight)*r1+dFdy(cHeight)*r2); normal=normalize(abs(det)*normal-g); }`;
// edges that turn within one picture point get a wider, weaker highlight, or they would sparkle
const CALM = `
{ vec3 nx=dFdx(normal),ny=dFdy(normal); material.roughness=min(1.,sqrt(material.roughness*material.roughness+min(1.2*(dot(nx,nx)+dot(ny,ny)),.35))); }`;
// replaces the light from all round by what comes in through the windows and what the room throws back
const GATHER = `
{ reflectedLight.directSpecular=min(reflectedLight.directSpecular,vec3(.6)); // the sun on a hair-thin edge must not flash white
  vec3 up=normalize((viewMatrix*vec4(0.,1.,0.,0.)).xyz); vec3 sky=ambientLightColor,ground=ambientLightColor*.6;
  #if NUM_HEMI_LIGHTS > 0
    sky+=hemisphereLights[0].skyColor; ground+=hemisphereLights[0].groundColor;
  #endif
  #if defined( USE_ENVMAP ) && defined( ENVMAP_TYPE_PMREM )
    sky+=getIBLIrradiance(up); ground+=getIBLIrradiance(-up)*.5;
  #endif
  sky=mix(vec3(dot(sky,vec3(.3,.5,.2)))*vec3(1.02,1.,.96),sky,.22); // the pale room mixes the blue of the sky with its own colour
  vec3 room=(sky*.6+ground*.4)*vec3(1.,.97,.92)*.55*vBake.z;
  irradiance=vBake.x*sky*1.35+vBake.y*ground*1.2+room+vBake.w*uCabLamp;
  vec3 rv=mat3(uToCar)*reflect(-geometryViewDir,normal); float w=cWin(vCar,rv,.02+material.roughness*.75);
  vec3 dim=(room*1.6+uCabLamp*vBake.w*(.35+.65*smoothstep(-.2,.9,rv.y)))*.32*(.7+.5*smoothstep(-.6,.8,rv.y));
  radiance=mix(dim,radiance*mix(.45,1.,smoothstep(-.06,.05,rv.y)),w*mix(1.,.5,material.roughness)); }`;

/** makes a standard material behave as a surface inside the cab */
export function inCab(mat, shared) {
  mat.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, shared);
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', `#include <common>${VERT_HEAD}`)
      .replace('#include <project_vertex>', `#include <project_vertex>${VERT_BODY}`);
    const info = 'getDirectionalLightInfo( directionalLight, directLight );';
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <clipping_planes_pars_fragment>', `#include <clipping_planes_pars_fragment>${FRAG_HEAD}`)
      .replace('#include <color_fragment>', '#include <color_fragment>\ncFinish(); diffuseColor.rgb*=cTone;')
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor=clamp(vKind.x+cRough,.04,1.);')
      .replace('#include <metalnessmap_fragment>', 'float metalnessFactor=vKind.y;')
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>${BUMP}`)
      .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance+=diffuseColor.rgb*vGlow;')
      .replace('#include <lights_physical_fragment>', `#include <lights_physical_fragment>${CALM}`)
      .replace('#include <lights_fragment_begin>', THREE.ShaderChunk.lights_fragment_begin.replace(info, `${info} directLight.color*=cSun(directLight.direction);`))
      .replace('#include <lights_fragment_end>', `${GATHER}\n#include <lights_fragment_end>`);
  };
  mat.customProgramCacheKey = () => 'metro-cab';
  return mat;
}
/** a three.js geometry from collected shapes and their baked light; pivot moves its origin (car space) */
export function geometryOf(b, light, pivot = [0, 0, 0]) {
  const g = new THREE.BufferGeometry();
  const put = (name, a, k) => g.setAttribute(name, new THREE.BufferAttribute(a, k));
  put(
    'position',
    Float32Array.from(b.p, (v, i) => v - pivot[i % 3]),
    3,
  );
  put('normal', new Float32Array(b.n), 3);
  put('color', new Float32Array(b.c), 3);
  put('uv', new Float32Array(b.t), 2);
  put('aMat', new Float32Array(b.m), 4);
  put('aBake', light, 4);
  g.setIndex(b.i);
  return g;
}
