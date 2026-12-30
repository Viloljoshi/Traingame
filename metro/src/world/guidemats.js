// Materials of the track and its structures. In tunnels nothing is lit by the sky: lamps are painted into the lining and the train's own lamps add to it.
import * as THREE from 'three';
import { canvasTex } from '../kit/mesher.js';

/** the leading train's head lamps: where they are, where they point, how bright */
export const HEAD = { uHead: { value: new THREE.Vector3(0, -1e4, 0) }, uAim: { value: new THREE.Vector3(1, 0, 0) }, uBeam: { value: 0 } };
export const LAMPS = 12; // metres between tunnel lamps
const seeded = (seed) => {
  let a = seed;
  return () => (a = (a * 16807) % 2147483647) / 2147483647;
};
/** lining: u once round the ring, v along LAMPS metres; rings of 1.5 m with staggered joints, bolt pockets, stains and the pool of light of one lamp */
function liningTex() {
  return canvasTex(
    1024,
    1024,
    (g, w) => {
      const R = seeded(71);
      g.fillStyle = '#a9aaa6';
      g.fillRect(0, 0, w, w);
      const rings = 8;
      const h = w / rings;
      for (let i = 0; i < 9000; i++) {
        const v = R() < 0.5 ? 0 : 255;
        g.fillStyle = `rgba(${v},${v},${v},${R() * 0.05})`;
        g.fillRect(R() * w, R() * w, 1 + R() * 9, 1 + R() * 3);
      }
      for (let j = 0; j < rings; j++) {
        g.fillStyle = `rgba(${R() < 0.5 ? '0,0,0' : '255,255,255'},${R() * 0.05})`;
        g.fillRect(0, j * h, w, h);
        g.fillStyle = 'rgba(20,20,20,.6)';
        g.fillRect(0, j * h, w, 3);
        g.fillStyle = 'rgba(255,255,255,.16)';
        g.fillRect(0, j * h + 3, w, 2);
        for (let k = 0; k < 6; k++) {
          const x = ((k + (j % 2 ? 0.5 : 0.1)) * w) / 6;
          g.fillStyle = 'rgba(20,20,20,.55)';
          g.fillRect(x, j * h, 3, h);
          for (const q of [0.25, 0.75]) {
            g.fillStyle = 'rgba(25,25,25,.5)';
            g.fillRect(x + 12, j * h + h * q - 5, 16, 10);
            g.fillRect(x + w / 6 - 26, j * h + h * q - 5, 16, 10);
          }
          g.fillStyle = 'rgba(30,30,30,.4)';
          g.beginPath();
          g.arc(x + w / 12, j * h + h / 2, 5, 0, 7);
          g.fill();
        }
      }
      for (let i = 0; i < 26; i++) {
        const [x, y] = [R() * w, R() * w];
        g.fillStyle = `rgba(${R() < 0.4 ? '215,205,180' : '50,44,36'},${0.05 + R() * 0.12})`;
        g.fillRect(x, y, 3 + R() * 14, 40 + R() * 160);
      }
    },
    { repeat: true },
  );
}
/** track slab: u across, v along 1.3 m, two fastenings */
function slabTex() {
  return canvasTex(
    256,
    256,
    (g, w) => {
      const R = seeded(9);
      g.fillStyle = '#8f8d86';
      g.fillRect(0, 0, w, w);
      for (let i = 0; i < 2600; i++) {
        const v = 70 + R() * 130;
        g.fillStyle = `rgba(${v},${v - 4},${v - 14},.16)`;
        g.fillRect(R() * w, R() * w, 1 + R() * 5, 1 + R() * 3);
      }
      g.fillStyle = 'rgba(90,58,34,.35)';
      g.fillRect(w * 0.36, 0, w * 0.28, w);
      for (const y of [0.25, 0.75]) {
        g.fillStyle = '#3c3a37';
        g.fillRect(w * 0.2, (y - 0.085) * w, w * 0.6, w * 0.17);
        g.fillStyle = '#6f4a30';
        for (const x of [0.25, 0.68]) g.fillRect(x * w, (y - 0.05) * w, w * 0.08, w * 0.1);
        g.fillStyle = '#b8b2a6';
        for (const x of [0.225, 0.745]) {
          g.beginPath();
          g.arc(x * w + 3, y * w, 5, 0, 7);
          g.fill();
        }
      }
      g.fillStyle = 'rgba(0,0,0,.3)';
      g.fillRect(0, 0, w, 2);
    },
    { repeat: true },
  );
}
/** light painted by hand: `glow` is how bright the thing is where it stands, the lamps come round every LAMPS metres */
const BORE_LIGHT = `
  float along=fract(vUv2.y);float lamp=exp(-pow((along-.5)*4.6,2.));
  vec3 to=vWorld-uHead;float far=max(length(to),1.);float cone=smoothstep(.93,.995,dot(to/far,uAim));
  float beam=uBeam*(cone*22./(1.+far*.16+far*far*.0022)+.0);
  outgoingLight=diffuseColor.rgb*(vec3(.12,.125,.14)+vec3(.95,.93,.86)*lamp*.62+vec3(1.,.97,.9)*beam*.14);`;
function bored(o) {
  const m = new THREE.MeshBasicMaterial({ vertexColors: true, ...o });
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, HEAD);
    s.vertexShader = s.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vWorld;varying vec2 vUv2;attribute float along;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvWorld=(modelMatrix*vec4(position,1.)).xyz;vUv2=vec2(0.,along);');
    s.fragmentShader = s.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vWorld;varying vec2 vUv2;uniform vec3 uHead,uAim;uniform float uBeam;')
      .replace('#include <opaque_fragment>', `${BORE_LIGHT}\n#include <opaque_fragment>`);
  };
  return m;
}
let made = null;
/** @returns {{lining: THREE.Material, inner: THREE.Material, bed: THREE.Material, bedDark: THREE.Material, steel: THREE.Material, glow: THREE.Material, glass: THREE.Material}} */
export function guideMaterials() {
  if (made) return made;
  const slab = slabTex();
  made = {
    lining: bored({ map: liningTex() }),
    inner: bored({ side: THREE.DoubleSide }),
    bedDark: bored({ map: slab }),
    bed: new THREE.MeshLambertMaterial({ map: slab, vertexColors: true }),
    steel: new THREE.MeshStandardMaterial({ vertexColors: true, metalness: 0.75, roughness: 0.38 }),
    glow: new THREE.MeshBasicMaterial({ vertexColors: true }),
    glass: new THREE.MeshStandardMaterial({
      vertexColors: true,
      transparent: true,
      opacity: 0.34,
      roughness: 0.15,
      metalness: 0.1,
      side: THREE.DoubleSide,
      depthWrite: false,
    }),
  };
  return made;
}
