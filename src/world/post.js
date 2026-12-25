// Final picture: contact shadows from depth, a soft bloom for lamps, filmic grade, light sharpening.
import * as THREE from 'three';

const VS = 'varying vec2 v;void main(){v=uv;gl_Position=vec4(position.xy,0.,1.);}';
const AO = `
varying vec2 v; uniform sampler2D tD; uniform mat4 uIP; uniform vec2 uPx; uniform float uF; uniform vec2 uNF;
float lin(float d){float z=d*2.-1.;return 2.*uNF.x*uNF.y/(uNF.y+uNF.x-z*(uNF.y-uNF.x));}
vec3 vp(vec2 u){float z=lin(texture2D(tD,u).x);vec4 q=uIP*vec4(u*2.-1.,1.,1.);vec3 r=q.xyz/q.w;return r*(z/-r.z);}
void main(){
  vec3 p=vp(v); float z=-p.z; if(z>420.){gl_FragColor=vec4(1.,1.,0.,1.);return;}
  vec3 dx1=vp(v+vec2(uPx.x,0.))-p,dx2=p-vp(v-vec2(uPx.x,0.)),dy1=vp(v+vec2(0.,uPx.y))-p,dy2=p-vp(v-vec2(0.,uPx.y));
  vec3 n=normalize(cross(abs(dx1.z)<abs(dx2.z)?dx1:dx2,abs(dy1.z)<abs(dy2.z)?dy1:dy2));
  float R=clamp(z*.05,.35,3.2), rp=R*uF/z; float a=fract(52.9829*fract(dot(gl_FragCoord.xy,vec2(.06711,.00584))))*6.2832, o=0.;
  for(int i=0;i<10;i++){ float r=(float(i)+.6)/10.; float t=a+float(i)*2.4; vec2 u=v+vec2(cos(t),sin(t))*r*rp*vec2(uPx.x/uPx.y,1.); vec3 d=vp(u)-p; float l=length(d); o+=max(0.,dot(d,n)/(l+.001)-.09)*smoothstep(R*1.5,R*.3,l); }
  float k=clamp(1.-o/10.*2.6,0.,1.); gl_FragColor=vec4(mix(k,1.,smoothstep(160.,420.,z)),min(1.,z/420.),0.,1.);
}`;
const BLUR = `varying vec2 v;uniform sampler2D tA;uniform vec2 uD;void main(){vec4 c=texture2D(tA,v);float s=c.x,w=1.;for(int i=-3;i<=3;i++){if(i==0)continue;vec4 q=texture2D(tA,v+uD*float(i));float k=exp(-abs(q.y-c.y)*420./(1.+c.y*30.))*exp(-float(i*i)*.12);s+=q.x*k;w+=k;}gl_FragColor=vec4(s/w,c.y,0.,1.);}`;
const BRIGHT = `varying vec2 v;uniform sampler2D tC;uniform vec2 uD;uniform float uFirst;void main(){vec3 s=vec3(0.);float w=0.;for(int i=-6;i<=6;i++){vec3 c=min(texture2D(tC,v+uD*float(i)).rgb,vec3(6.));if(uFirst>.5)c*=smoothstep(1.05,2.2,max(c.r,max(c.g,c.b)));float k=exp(-float(i*i)*.07);s+=c*k;w+=k;}gl_FragColor=vec4(s/w,1.);}`;
const FINAL = `varying vec2 v;uniform sampler2D tC,tA,tB;uniform vec2 uPx;uniform float uAO,uSat;
void main(){ vec3 c=texture2D(tC,v).rgb; vec3 b=(texture2D(tC,v+vec2(uPx.x,0.)).rgb+texture2D(tC,v-vec2(uPx.x,0.)).rgb+texture2D(tC,v+vec2(0.,uPx.y)).rgb+texture2D(tC,v-vec2(0.,uPx.y)).rgb)*.25;
  c=max(vec3(0.),c+clamp(c-b,-.25,.25)*.35); c*=mix(1.,texture2D(tA,v).x,uAO); c+=texture2D(tB,v).rgb*.55; float l=dot(c,vec3(.2126,.7152,.0722)); c=max(vec3(0.),mix(vec3(l),c,uSat));
  vec2 q=v-.5; c*=1.-dot(q,q)*.32; gl_FragColor=vec4(c,1.);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`;
const LIGHT = { format: THREE.RGBFormat, type: THREE.UnsignedInt101111Type }; // bright colours in half the memory of half-float RGBA
export class Post {
  constructor(renderer) {
    this.r = renderer;
    this.quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2));
    this.quad.frustumCulled = false;
    this.sc = new THREE.Scene();
    this.sc.add(this.quad);
    this.cam = new THREE.Camera();
    const u = (o) => Object.fromEntries(Object.entries(o).map(([k, x]) => [k, { value: x }])),
      V2 = () => new THREE.Vector2(),
      mk = (f, o, tm = false) => new THREE.ShaderMaterial({ vertexShader: VS, fragmentShader: f, uniforms: u(o), depthTest: false, depthWrite: false, toneMapped: tm });
    this.ao = mk(AO, { tD: null, uIP: new THREE.Matrix4(), uPx: V2(), uF: 1, uNF: V2() });
    this.blur = mk(BLUR, { tA: null, uD: V2() });
    this.bright = mk(BRIGHT, { tC: null, uD: V2(), uFirst: 1 });
    this.fin = mk(FINAL, { tC: null, tA: null, tB: null, uPx: V2(), uAO: 1, uSat: 1.1 }, true);
  }
  resize(w, h) {
    this.free();
    const o = { format: THREE.RGFormat, type: THREE.HalfFloatType, depthBuffer: false },
      hw = w >> 1,
      hh = h >> 1;
    this.w = w;
    this.h = h;
    this.main = new THREE.WebGLRenderTarget(w, h, { ...LIGHT, samples: 4 });
    this.main.depthTexture = new THREE.DepthTexture(w, h, THREE.FloatType);
    this.a = [new THREE.WebGLRenderTarget(hw, hh, o), new THREE.WebGLRenderTarget(hw, hh, o)];
    const q = { ...LIGHT, depthBuffer: false };
    this.b = [new THREE.WebGLRenderTarget(w >> 2, h >> 2, q), new THREE.WebGLRenderTarget(w >> 2, h >> 2, q)];
  }
  free() {
    this.main?.depthTexture?.dispose();
    for (const t of [this.main, ...(this.a || []), ...(this.b || [])]) t?.dispose();
  }
  pass(mat, to) {
    this.quad.material = mat;
    this.r.setRenderTarget(to);
    this.r.render(this.sc, this.cam);
  }
  render(scene, cam) {
    const r = this.r,
      U = (m) => m.uniforms;
    r.setRenderTarget(this.main);
    r.render(scene, cam);
    const sm = r.shadowMap.autoUpdate;
    r.shadowMap.autoUpdate = false;
    U(this.ao).tD.value = this.main.depthTexture;
    U(this.ao).uIP.value.copy(cam.projectionMatrixInverse);
    U(this.ao).uPx.value.set(2 / this.w, 2 / this.h);
    U(this.ao).uF.value = cam.projectionMatrix.elements[5] * 0.5;
    U(this.ao).uNF.value.set(cam.near, cam.far);
    this.pass(this.ao, this.a[0]);
    U(this.blur).tA.value = this.a[0].texture;
    U(this.blur).uD.value.set(2 / this.w, 0);
    this.pass(this.blur, this.a[1]);
    U(this.blur).tA.value = this.a[1].texture;
    U(this.blur).uD.value.set(0, 2 / this.h);
    this.pass(this.blur, this.a[0]);
    U(this.bright).tC.value = this.main.texture;
    U(this.bright).uFirst.value = 1;
    U(this.bright).uD.value.set(3 / this.w, 0);
    this.pass(this.bright, this.b[0]);
    U(this.bright).tC.value = this.b[0].texture;
    U(this.bright).uFirst.value = 0;
    U(this.bright).uD.value.set(0, 4 / this.h);
    this.pass(this.bright, this.b[1]);
    const f = U(this.fin);
    f.tC.value = this.main.texture;
    f.tA.value = this.a[0].texture;
    f.tB.value = this.b[1].texture;
    f.uPx.value.set(1 / this.w, 1 / this.h);
    this.pass(this.fin, null);
    r.shadowMap.autoUpdate = sm;
  }
}
