// The panes seen from inside: almost nothing by day but a dark printed edge and a breath of sky at a flat angle; drops and runs in the rain, wiped away where the blades go.
import * as THREE from 'three';
import { U } from '../../kit/uniforms.js';
import { onWindow } from './plan.js';

const DEEP = -0.03; // the glass lies this far outside the lining
const VERT = `
attribute vec4 aFlat; attribute vec3 aSize; varying vec4 vF; varying vec3 vS,vP,vN;
#include <common>
#include <logdepthbuf_pars_vertex>
void main(){ vF=aFlat; vS=aSize; vP=(modelMatrix*vec4(position,1.)).xyz; vN=mat3(modelMatrix)*normal; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
#include <logdepthbuf_vertex>
}`;
const FRAG = `
varying vec4 vF; varying vec3 vS,vP,vN;
uniform float uTime,uWet,uPhase,uOn,uV; uniform vec3 uSky,uGround,uRoom; uniform vec4 uArm[2]; uniform vec2 uSwing;
#include <common>
#include <logdepthbuf_pars_fragment>
float h(vec2 p){vec3 q=fract(vec3(p.xyx)*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y);}
// x: share of a stroke since a blade passed (0 just now, 1 long ago), y: whether a blade comes here at all
vec2 swept(vec2 m){
  vec2 r=vec2(1.,0.);
  for(int i=0;i<2;i++){ vec2 d=m-uArm[i].xy; float l=length(d); float inside=smoothstep(uArm[i].z-.006,uArm[i].z+.006,l)*smoothstep(uArm[i].w+.006,uArm[i].w-.006,l);
    float s=(atan(d.x,d.y)-uSwing.x)/(uSwing.y-uSwing.x); inside*=step(0.,s)*step(s,1.); if(inside<.02)continue;
    float half1=acos(clamp(1.-2.*s,-1.,1.))/6.28318; float back=1.-half1; float ago=min(fract(uPhase-half1),fract(uPhase-back)); // the blade passes twice in a turn
    r=vec2(min(r.x,mix(1.,ago,inside)),max(r.y,inside)); }
  return r; }
// one layer of drops: xy slope of the water's face, z cover
vec3 drops(vec2 p,float size,float t,float keep,float slip){
  vec2 q=p/size; q.y+=slip*t; q.x+=sin(q.y*1.7+floor(q.x)*2.)*.1; vec2 i=floor(q),f=fract(q)-.5; float r=h(i+size*91.); vec2 o=(vec2(h(i+3.1),h(i+7.7))-.5)*.5; float life=fract(t*(.05+.09*h(i+1.3))+r*7.);
  vec2 d=(f-o)*vec2(1.,.8+.25*h(i+5.)); float rad=(.11+.2*h(i+9.))*smoothstep(0.,.12,life)*smoothstep(1.,.82,life); float c=smoothstep(rad,rad*.8,length(d))*step(keep,r); return vec3(d/max(rad,.02),1.)*c; }
void main(){
  #include <logdepthbuf_fragment>
  vec2 size=vS.xy; vec2 c=abs(vF.zw-.5)*size; vec2 e=c-size*.5+vS.z; float edge=-(length(max(e,0.))+min(max(e.x,e.y),0.)-vS.z);
  vec3 V=normalize(vP-cameraPosition); float fr=pow(1.-abs(dot(V,normalize(vN))),5.);
  // printed black edge that breaks up into dots
  vec2 g=fract(vF.xy/.005)-.5; float band=smoothstep(.013,.010,edge); float full=1.-smoothstep(.009,.026,edge); float px=max(fwidth(vF.x),fwidth(vF.y))/.005;
  float dots=smoothstep(.0,.06+px,full*.62-length(g)); float frit=max(band,mix(dots,full*full,smoothstep(.12,.4,px)));
  vec3 light=uSky*.6+uGround*.4; float haze=.006+.012*n(vF.xy*5.)*n(vF.xy*47.)+.02*exp(-max(edge-.03,0.)/.03);
  vec3 col=light*haze+uSky*fr*.16+uRoom*(.05+fr)*.5; float a=.028+haze*.5+fr*.1;
  if(uWet>.01){
    vec2 sw=vS.x>1.6?swept(vF.xy):vec2(1.,0.); float stay=sw.y>.5?smoothstep(.1,.55,sw.x)*.55*(uOn>.5?1.:1.8):1.; vec2 p=vF.xy; float slide=vS.x>1.6?0.:uV*.01; p.x+=uTime*slide;
    vec3 k=drops(p,.017,uTime,1.02-.3*stay,.3+uV*.012); vec3 k2=drops(p+3.7,.0092,uTime*1.2,1.-.26*stay,.04); vec3 k3=drops(p+9.2,.005,uTime*.8,1.-.3*stay,0.); vec3 k4=drops(p*vec2(1.,.4)+5.1,.024,uTime,1.02-.14*stay,2.+uV*.05);
    vec3 w=k4.z>.01?k4:k.z>.01?k:k2.z>.01?k2:k3; float rim=dot(w.xy,w.xy);
    vec3 lens=mix(uSky*.8,uGround*.45,smoothstep(-.7,.7,w.y))*mix(1.,.5,smoothstep(.45,1.,rim))+uSky*.45*smoothstep(.24,.05,length(w.xy-vec2(-.35,.42)));
    float cover=clamp(w.z,0.,1.)*mix(.22,.6,smoothstep(.1,.9,rim))*uWet; col=mix(col,lens,cover); a=mix(a,1.,cover*.85);
    float film=uWet*.05*stay; col=col*(1.-film)+light*.6*film; a+=(1.-a)*film; }
  col=mix(col,light*.012,frit); a=mix(a,1.,frit);
  gl_FragColor=vec4(col,a);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`;

/** one mesh with every pane; arms as in wipers.js */
export function glassMesh(plan, arms) {
  const [pos, nor, flat, size, idx] = [[], [], [], [], []];
  for (const w of plan.windows) {
    const [na, nb] = [w.cuts, 10];
    const wide = Math.abs(w.b(plan.eye[1]) - w.a(plan.eye[1]));
    const base = pos.length / 3;
    for (let j = 0; j <= nb; j++)
      for (let i = 0; i <= na; i++) {
        const [a, b] = [i / na, j / nb];
        const y = w.y0(a) + (w.y1(a) - w.y0(a)) * b;
        const s = w.a(y) + (w.b(y) - w.a(y)) * a;
        pos.push(...onWindow(plan, w, a, b, DEEP));
        nor.push(...plan.inward(s, y));
        flat.push(s, y, a, b);
        size.push(wide, w.y1(a) - w.y0(a), w.r);
      }
    for (let j = 0; j < nb; j++)
      for (let i = 0; i < na; i++) {
        const k = base + j * (na + 1) + i;
        idx.push(k, k + 1, k + na + 2, k, k + na + 2, k + na + 1);
      }
  }
  const g = new THREE.BufferGeometry();
  for (const [name, a, k] of [['position', pos, 3], ['normal', nor, 3], ['aFlat', flat, 4], ['aSize', size, 3]]) g.setAttribute(name, new THREE.Float32BufferAttribute(a, k)); // prettier-ignore
  g.setIndex(idx);
  const mesh = new THREE.Mesh(g, glassMaterial(arms));
  mesh.renderOrder = 6;
  return mesh;
}
function glassMaterial(arms) {
  const arm = (i) => new THREE.Vector4(arms.pivots[i] ?? 99, arms.low, arms.inner, arms.outer);
  return new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    blending: THREE.CustomBlending, // colour is already weighted: what the glass adds plus what it lets through
    blendSrc: THREE.OneFactor,
    blendDst: THREE.OneMinusSrcAlphaFactor,
    vertexShader: VERT,
    fragmentShader: FRAG,
    uniforms: {
      uTime: U.uTime,
      uWet: U.uWet,
      uPhase: { value: 0 },
      uOn: { value: 0 },
      uV: { value: 0 },
      uSky: { value: new THREE.Color(0.8, 0.86, 0.92) },
      uGround: { value: new THREE.Color(0.35, 0.34, 0.3) },
      uRoom: { value: new THREE.Color(0) },
      uArm: { value: [arm(0), arm(1)] },
      uSwing: { value: new THREE.Vector2(...arms.swing) },
    },
  });
}
