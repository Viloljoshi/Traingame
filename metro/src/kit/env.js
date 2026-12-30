// Sky, sun, haze, monsoon. Everything that depends on the clock or the weather lives in U (shared uniforms).
import * as THREE from 'three';

import { free } from './mesher.js';
import { U } from './uniforms.js';
export { U };
const SKY_FRAG = `
varying vec3 vDir; uniform vec3 uSun, uTop, uHor, uGlow; uniform float uCloud, uTime, uStar;
float h(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y);}
float fbm(vec2 p){float a=.5,s=0.;for(int i=0;i<5;i++){s+=a*n(p);p=p*2.03+7.1;a*=.5;}return s;}
void main(){
  vec3 d=normalize(vDir); float e=max(d.y,0.);
  vec3 c=mix(uHor,uTop,pow(e,.45));
  float s=max(dot(d,uSun),0.);
  c+=uGlow*(pow(s,6.)*.35+pow(s,60.)*.5)*(1.-uCloud*.85);
  c+=vec3(1.,.93,.8)*smoothstep(.9994,.9997,s)*(1.-uCloud)*2.;
  if(d.y>0.){vec2 q=d.xz/(d.y+.12)*1.6+uTime*.004;float f=fbm(q);float m=smoothstep(.62-uCloud*.5,.95-uCloud*.35,f);
    vec3 cl=mix(uHor*1.12,uHor*.55,uCloud*f);c=mix(c,cl,m*smoothstep(0.,.18,d.y)*(.55+.45*uCloud));
    c+=vec3(step(.9985,h(floor(d.xz/(d.y+.3)*220.))))*uStar*.6*(1.-m)*smoothstep(.1,.5,d.y);}
  gl_FragColor=vec4(c,1.);
  #include <colorspace_fragment>
}`;
const SHADOW = 3072; // texels across the 190 m the sun's shadows cover
const C = (h) => new THREE.Color(h);
// sun elevation -> palette
const KEYS = [
  { e: -14, top: C('#070b18'), hor: C('#1d2030'), sun: C('#8fa6d8'), si: 0.12, amb: C('#3a4668'), ai: 0.55, glow: C('#000000') },
  { e: -5, top: C('#1c2747'), hor: C('#6b4f5c'), sun: C('#a89ac0'), si: 0.15, amb: C('#5a6388'), ai: 0.75, glow: C('#d9683a') },
  { e: 2, top: C('#47628f'), hor: C('#e0a077'), sun: C('#ffb070'), si: 1.5, amb: C('#93a0c0'), ai: 1.1, glow: C('#ff9a55') },
  { e: 14, top: C('#4c82bd'), hor: C('#d9d0bd'), sun: C('#ffe2b8'), si: 2.7, amb: C('#aebfd6'), ai: 1.3, glow: C('#ffdca8') },
  { e: 45, top: C('#3f7fc4'), hor: C('#cfd8dc'), sun: C('#fff4e0'), si: 3.1, amb: C('#bcd0e4'), ai: 1.4, glow: C('#fff0d0') },
];
const mixKey = (e) => {
  let i = 0;
  while (i < KEYS.length - 2 && KEYS[i + 1].e < e) i++;
  const a = KEYS[i],
    b = KEYS[i + 1],
    t = Math.max(0, Math.min(1, (e - a.e) / (b.e - a.e))),
    o = {};
  for (const k of ['top', 'hor', 'sun', 'amb', 'glow']) o[k] = a[k].clone().lerp(b[k], t);
  o.si = a.si + (b.si - a.si) * t;
  o.ai = a.ai + (b.ai - a.ai) * t;
  return o;
};

export class Env {
  constructor(scene, o) {
    this.pm = new THREE.PMREMGenerator(o.renderer);
    this.skyScene = new THREE.Scene();
    this.hi = o.shadows !== false;
    this.scene = scene;
    this.wet = o.wet;
    this.open = { sky: C('#fff'), glow: C('#fff'), night: 0 }; // the light outside, whatever roof the camera is under
    this.sun = new THREE.DirectionalLight(0xffffff, 2);
    this.sun.castShadow = o.shadows !== false;
    const sh = this.sun.shadow;
    sh.mapSize.set(SHADOW, SHADOW);
    sh.bias = -0.0003;
    sh.normalBias = 0.035;
    Object.assign(sh.camera, { left: -95, right: 95, top: 95, bottom: -95, near: 10, far: 700 });
    this.hemi = new THREE.HemisphereLight(0xffffff, 0x6b5f4c, 1);
    this.skyU = {
      uSun: { value: new THREE.Vector3() },
      uTop: { value: C('#fff') },
      uHor: { value: C('#fff') },
      uGlow: { value: C('#fff') },
      uCloud: { value: o.wet ? 1 : 0.25 },
      uTime: U.uTime,
      uStar: { value: 0 },
    };
    this.sky = new THREE.Mesh(
      new THREE.SphereGeometry(1, 32, 20),
      new THREE.ShaderMaterial({
        side: THREE.BackSide,
        depthWrite: false,
        fog: false,
        uniforms: this.skyU,
        vertexShader: 'varying vec3 vDir;void main(){vDir=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
        fragmentShader: SKY_FRAG,
      }),
    );
    this.sky.scale.setScalar(14000);
    this.sky.frustumCulled = false;
    this.sky.renderOrder = -10;
    scene.fog = new THREE.FogExp2(0xffffff, 0.0003);
    scene.add(this.sun, this.sun.target, this.hemi, this.sky);
    this.makeRain(scene);
  }
  /** centre the shadow map ahead of the camera and step it in whole texels, so edges do not crawl */
  aim(cam, dir, look) {
    const c = cam.clone();
    if (look) {
      c.x += look.x * 62;
      c.z += look.z * 62;
    }
    const r = new THREE.Vector3(0, 1, 0).cross(dir).normalize(),
      u = dir.clone().cross(r),
      k = 190 / SHADOW;
    const a = Math.round(c.dot(r) / k) * k,
      b = Math.round(c.dot(u) / k) * k,
      d = c.dot(dir);
    c.set(0, 0, 0).addScaledVector(r, a).addScaledVector(u, b).addScaledVector(dir, d);
    this.sun.target.position.copy(c);
    this.sun.position.copy(c).addScaledVector(dir, 350);
    this.sun.target.updateMatrixWorld();
  }
  /** the sky itself lights and reflects in glossy surfaces */
  reflect(e, under) {
    if (this.refE === undefined || Math.abs(this.refE - e) > 1.5) {
      this.refE = e;
      const p = this.sky.position.clone();
      this.sky.position.set(0, 0, 0);
      this.sky.visible = true;
      this.skyScene.add(this.sky);
      const rt = this.pm.fromScene(this.skyScene, 0, 1, 20000);
      this.scene.add(this.sky);
      this.sky.position.copy(p);
      this.env?.dispose();
      this.env = rt;
      this.scene.environment = rt.texture;
    }
    this.scene.environmentIntensity = 0.62 * (1 - under * 0.97);
  }
  dispose() {
    this.env?.dispose();
    this.pm.dispose();
    this.sun.dispose(); // with its shadow map
    free(this.sky);
    free(this.rain);
  }
  makeRain(scene) {
    const N = 5000,
      p = new Float32Array(N * 6),
      r = Math.random;
    for (let i = 0; i < N; i++) {
      const x = (r() - 0.5) * 60,
        y = r() * 30,
        z = (r() - 0.5) * 60;
      p.set([x, y, z, x, y, z], i * 6);
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(p, 3));
    g.setAttribute(
      'end',
      new THREE.BufferAttribute(
        Float32Array.from({ length: N * 2 }, (_, i) => i & 1),
        1,
      ),
    );
    this.rainU = { uTime: U.uTime, uCam: { value: new THREE.Vector3() }, uVel: { value: new THREE.Vector3() }, uCol: { value: C('#cdd8e4') } };
    this.rain = new THREE.LineSegments(
      g,
      new THREE.ShaderMaterial({
        transparent: true,
        depthWrite: false,
        uniforms: this.rainU,
        vertexShader:
          'attribute float end;uniform float uTime;uniform vec3 uCam,uVel;void main(){vec3 b=vec3(60.,30.,60.);vec3 v=vec3(1.5,-13.,.5);vec3 p=position+v*uTime;p=mod(p-uCam+b*.5,b)-b*.5+uCam;p+=(v-uVel)*.035*end;gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);}',
        fragmentShader: 'uniform vec3 uCol;void main(){gl_FragColor=vec4(uCol,.28);}',
      }),
    );
    this.rain.frustumCulled = false;
    this.rain.visible = false;
    scene.add(this.rain);
  }
  /** t: seconds of the day; cam: camera position; under: 0..1 how sheltered (tunnel or roof); shade: the shadow map is redrawn this frame */
  update(t, cam, vel, under, look, shade = true) {
    const h = (t / 3600) % 24,
      el = 62 * Math.sin(((h - 6.35) / 12.45) * Math.PI),
      a = ((h - 12.5) / 12.45) * Math.PI;
    const e = h > 6.35 && h < 18.8 ? el : h >= 18.8 ? Math.max(-30, -(h - 18.8) * 14) : Math.max(-30, -(6.35 - h) * 14);
    const k = mixKey(e),
      er = (Math.max(e, e < -5 ? 38 : 4) * Math.PI) / 180;
    const dir = new THREE.Vector3(-Math.sin(a) * Math.cos(er), Math.sin(er), Math.cos(er) * 0.45).normalize();
    const w = this.wet ? 1 : 0,
      grey = k.hor.clone().lerp(C('#8d98a3').multiplyScalar(Math.max(0.09, Math.min(1, (e + 9) / 22))), 0.8);
    if (w) {
      k.hor.copy(grey);
      k.top.copy(grey).multiplyScalar(0.72);
      k.si *= 0.22;
      k.ai *= 0.95;
      k.amb.lerp(C('#a9b4be'), 0.6);
      k.glow.multiplyScalar(0.1);
    }
    this.sun.color.copy(k.sun);
    this.sun.intensity = k.si * (1 - under);
    this.hemi.color.copy(k.amb);
    this.open.sky.copy(k.amb).multiplyScalar(k.ai);
    this.open.glow.copy(k.hor);
    this.hemi.intensity = k.ai * (1 - under * 0.93);
    if (shade) this.aim(cam, dir, look);
    this.skyU.uSun.value.set(-Math.sin(a) * Math.cos((e * Math.PI) / 180), Math.sin((e * Math.PI) / 180), 0.45 * Math.cos((e * Math.PI) / 180)).normalize();
    this.skyU.uTop.value.copy(k.top);
    this.skyU.uHor.value.copy(k.hor);
    this.skyU.uGlow.value.copy(k.glow);
    this.skyU.uStar.value = Math.max(0, Math.min(1, (-e - 6) / 8)) * (1 - w);
    this.scene.fog.color.copy(k.hor).multiplyScalar(1 - under * 0.9);
    this.scene.fog.density = w ? 0.00105 : 0.00042;
    U.uNight.value = Math.max(0, Math.min(1, (6 - e) / 9 + w * 0.15));
    U.uWet.value = w;
    this.night = this.open.night = U.uNight.value;
    this.elev = e;
    this.sky.position.copy(cam);
    this.sky.visible = under < 0.99;
    this.reflect(e, under);
    this.rain.visible = !!w && under < 0.5;
    this.rainU.uCam.value.copy(cam);
    this.rainU.uVel.value.copy(vel);
    this.rainU.uCol.value.set('#cdd8e4').multiplyScalar(0.25 + 0.75 * (1 - this.night));
  }
}
