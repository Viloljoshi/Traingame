// The cab's windows seen from inside: a slight tint, dust and grime at the edges, arcs kept clean by the wipers, rain, sun glare, and at night the lit desk mirrored in them.
import * as THREE from 'three';
import { U } from '../uniforms.js';
import { dot, sub, unit } from './build.js';
import { paneMesh } from './shell.js';
import { flatPane } from './light.js';
import { three } from './material.js';

/** how many lit things the glass can mirror */
export const GLOWS = 8;
const VERT = `
attribute vec2 aFlat; attribute vec4 aSize; attribute float aRound; attribute float aWiped;
varying vec2 vF; varying vec4 vS; varying float vR,vW; varying vec3 vP,vN;
void main(){ vF=aFlat; vS=aSize; vR=aRound; vW=aWiped; vP=position; vN=normal; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }`;
const FRAG = `
varying vec2 vF; varying vec4 vS; varying float vR,vW; varying vec3 vP,vN;
uniform float uTime,uWet,uNight,uWip,uOn,uIdle,uV; uniform vec3 uEye,uSunDir,uSunCol,uSky,uGround; uniform vec3 uPivot[2]; uniform vec4 uReach; uniform float uFar; uniform vec4 uGlowAt[${GLOWS}]; uniform vec3 uGlow[${GLOWS}];
float h(vec2 p){vec3 q=fract(vec3(p.xyx)*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y);}
// time since the blade passed (in strokes) and whether the place lies in its arc: x 0..2, y 0 or 1
vec2 swept(vec2 m){
  vec2 r=vec2(2.,0.);
  for(int i=0;i<2;i++){ vec2 d=(m-uPivot[i].xy)*vec2(uPivot[i].z,uReach.z); float l=length(d); float a=atan(d.x,d.y);
    float in1=smoothstep(uReach.x-.006,uReach.x+.006,l)*smoothstep(uReach.y+.006,uReach.y-.006,l); float ph=(a-uReach.w)/(uFar-uReach.w); // from the parked side to the far side
    in1*=step(-.01,ph)*step(ph,1.01); if(in1<.02)continue;
    float w=mod(uWip,2.); float ago=uWip<ph?2.:w>=2.-ph?w-2.+ph:w>=ph?w-ph:w+ph; ago=min(2.,ago+uIdle); r=vec2(min(r.x,mix(2.,ago,in1)),max(r.y,in1)); }
  return r; }
// one layer of drops: xy the slope of the water's surface, z how much of the place is covered
vec3 drops(vec2 p,float size,float t,float keep,float slip){
  vec2 q=p/size; q.y+=slip*t; q.x+=sin(q.y*1.7+floor(q.x)*2.)*.12; vec2 i=floor(q),f=fract(q)-.5; float r=h(i+size*91.); vec2 o=(vec2(h(i+3.1),h(i+7.7))-.5)*.5; float life=fract(t*(.05+.09*h(i+1.3))+r*7.);
  vec2 d=(f-o)*vec2(1.,.8+.25*h(i+5.)); float rad=(.13+.24*h(i+9.))*smoothstep(0.,.12,life)*smoothstep(1.,.82,life); float l=length(d); float c=smoothstep(rad,rad*.82,l)*step(keep,r); return vec3(d/max(rad,.02),1.)*c; }
void main(){
  vec2 c=vF-vS.xy; vec2 e=abs(c)-vS.zw+vR; float edge=-(length(max(e,0.))+min(max(e.x,e.y),0.)-vR);
  vec3 V=normalize(vP-uEye); vec3 N=normalize(vN); float cosv=abs(dot(V,N)); float fr=.04+.96*pow(1.-cosv,5.);
  vec2 sw=vW>.5?swept(vF):vec2(2.,0.); float clean=sw.y;
  float g1=n(vF*7.),g2=n(vF*41.),g3=n(vF*vec2(190.,23.));
  // grime: thick in the corners, thin over the parts no blade reaches, a ridge along the edge of the arc
  float grime=exp(-max(edge,0.)/(.016+.03*g1))*(.45+.4*g2)+.035*g1*(1.-clean)+.004*g3*(1.-clean*.6);
  vec3 light=uSky*.55+uGround*.45; vec3 col=light*vec3(.62,.56,.46)*grime*.9; float a=grime*.62+.035; col+=light*vec3(.03,.05,.045)*.4;
  // sky and cab mirrored faintly by day
  col+=uSky*fr*.10*(1.-uNight);
  // sun on the dust
  float s=max(dot(V,uSunDir),0.); float dust=.35+.65*g2*g3+1.6*step(.985,h(floor(vF*520.)))*.5; col+=uSunCol*(pow(s,10.)*.05+pow(s,90.)*.3)*dust*(1.-clean*.45);
  if(uWet>.01){
    float age=vW>.5?sw.x:2.; float fresh=smoothstep(1.55,2.,age); // 1 where no blade comes: there the big drops stay
    float run=vW>.5?uV*.011:.02+uV*.004; vec2 p=vF; p.x+=vW>.5?0.:uTime*uV*.012;
    float back=smoothstep(.1,1.7,age);
    vec3 k=drops(p,.021,uTime,mix(1.02,.42-.1*uWet,fresh),.25+run*2.); vec3 k2=drops(p+3.7,.0115,uTime*1.2,mix(1.-.2*back,.5,fresh),.05); vec3 k3=drops(p+9.2,.0062,uTime*.8,mix(1.-.36*back,.45,fresh),0.); vec3 k4=drops(p*vec2(1.,.45)+5.1,.034,uTime,mix(1.02,.8,fresh),2.2+run*8.);
    vec3 w=k4.z>.01?k4:k.z>.01?k:k2.z>.01?k2:k3; w.z*=uWet;
    float top=smoothstep(-.75,.75,w.y); vec3 lens=mix(uSky*1.05,uGround*.42,top); float rim=dot(w.xy,w.xy); lens*=mix(1.,.45,smoothstep(.5,1.,rim)); lens+=uSky*1.5*smoothstep(.22,.05,length(w.xy-vec2(-.35,.42)));
    float cov=clamp(w.z,0.,1.)*mix(.5,.86,smoothstep(.1,.9,rim)); col=mix(col,lens,cov); a=mix(a,1.,cov*.92);
    float film=uWet*(.05+.06*n(vF*vec2(26.,3.)+vec2(0.,uTime*.5)))*smoothstep(.1,1.4,age); col=col*(1.-film)+light*.62*film; a=a+(1.-a)*film;
    if(clean>.02&&uOn>.5){ float smear=smoothstep(.28,.0,age)*(.06+.1*n(vec2(length(vF-uPivot[0].xy)*260.,1.))); col+=light*smear*.5; a=a+(1.-a)*smear*.5; }
  }
  // what is lit in the cab, seen again in the glass
  vec3 R=reflect(V,N); vec3 ghost=vec3(0.);
  for(int i=0;i<${GLOWS};i++){ vec3 d=uGlowAt[i].xyz-vP; float t=dot(d,R); if(t<=0.)continue; vec3 o=(d-R*t)/abs(uGlowAt[i].w); vec2 q=vec2(o.z,o.y*1.25);
    float dial=length(q); float ang=atan(q.y,q.x); float marks=smoothstep(.72,.78,dial)*smoothstep(.97,.9,dial)*smoothstep(.55,.9,cos(ang*24.))+.5*smoothstep(.45,.52,dial)*smoothstep(.68,.6,dial)*smoothstep(.2,.9,cos(ang*8.));
    vec2 e=abs(q)-vec2(1.05,.8); float lit=smoothstep(.06,-.06,max(e.x,e.y)); float rows=.35+.65*smoothstep(.1,.5,sin(q.y*17.))*step(.3,h(floor(vec2(q.x*5.,q.y*5.4))+3.)); 
    ghost+=uGlow[i]*(uGlowAt[i].w>0.?smoothstep(1.03,.97,dial)*(.2+1.6*marks):lit*rows)+uGlow[i]*.02*exp(-dial); }
  col+=ghost*(fr*1.5+.02);
  gl_FragColor=vec4(col,clamp(a,0.,1.)); }`;

/** @returns {THREE.ShaderMaterial} the glass; `wipers` is [{pivot: [across, height], way}], see wipers.js */
function material(shared, wipers, reach) {
  const pivots = [0, 1].map((i) => new THREE.Vector3(...(wipers[i] ? [...wipers[i].pivot, wipers[i].way] : [99, 99, 1])));
  return new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    premultipliedAlpha: true,
    vertexShader: VERT,
    fragmentShader: FRAG,
    uniforms: {
      ...U,
      uSky: shared.uGlassSky,
      uGround: shared.uGlassGround,
      uWip: { value: 0 },
      uOn: { value: 0 },
      uIdle: { value: 2 },
      uV: { value: 0 },
      uEye: { value: new THREE.Vector3() },
      uSunDir: { value: new THREE.Vector3(0, 1, 0) },
      uSunCol: { value: new THREE.Color(0) },
      uPivot: { value: pivots },
      uReach: { value: new THREE.Vector4(reach.from, reach.to, reach.up, reach.park) },
      uFar: { value: reach.far },
      uGlowAt: { value: Array.from({ length: GLOWS }, () => new THREE.Vector4(0, -90, 0, 0.01)) },
      uGlow: { value: Array.from({ length: GLOWS }, () => new THREE.Color(0)) },
    },
  });
}
/** one mesh with every pane of the cab */
export function glassMesh(panes, sides, shared, wipers, reach) {
  const [pos, nor, flat, size, round, wiped, idx] = [[], [], [], [], [], [], []];
  for (const p of [...panes, ...sides]) {
    const m = paneMesh(p);
    const w = flatPane(p);
    const base = pos.length / 3;
    const into = dot(w.n, sub([w.c[0] - 2, 0, w.c[2]], w.c)) < 0 ? w.n.map((v) => -v) : w.n;
    const n = three(unit(into));
    m.pts.forEach((q, i) => {
      pos.push(q[0], q[2], -q[1]);
      nor.push(n.x, n.y, n.z);
      flat.push(...m.flat[i]);
      size.push((p.y0 + p.y1) / 2, (p.z0 + p.z1) / 2, (p.y1 - p.y0) / 2 + (p.splay || 0) * 0.5, (p.z1 - p.z0) / 2);
      round.push(p.r);
      wiped.push(p.side ? 0 : 1);
    });
    for (const i of m.idx) idx.push(i + base);
  }
  const g = new THREE.BufferGeometry();
  for (const [name, a, k] of [
    ['position', pos, 3],
    ['normal', nor, 3],
    ['aFlat', flat, 2],
    ['aSize', size, 4],
    ['aRound', round, 1],
    ['aWiped', wiped, 1],
  ])
    g.setAttribute(name, new THREE.Float32BufferAttribute(a, k));
  g.setIndex(idx);
  const mat = material(shared, wipers, reach);
  mat.side = THREE.DoubleSide;
  const mesh = new THREE.Mesh(g, mat);
  mesh.renderOrder = 6;
  return mesh;
}
