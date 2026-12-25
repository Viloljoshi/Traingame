// Procedural surface textures. Everything is painted at load time, so no image files are shipped.
import * as THREE from 'three';
import { canvasTex } from './mesher.js';

const seeded = (s) => () => (s = (s * 16807) % 2147483647) / 2147483647;
const memo = new Map();
const once = (k, f) => {
  if (!memo.has(k)) memo.set(k, f());
  return memo.get(k);
};
/** draw something at every wrap position so the tile repeats without a seam */
const wrapDraw = (g, w, x, y, r, f) => {
  for (const a of [0, -w, w])
    for (const b of [0, -w, w])
      if (x + a > -r && x + a < w + r && y + b > -r && y + b < w + r) {
        g.save();
        g.translate(x + a, y + b);
        f();
        g.restore();
      }
};

export const soilTex = () =>
  once('soil', () =>
    canvasTex(
      1024,
      1024,
      (g, w) => {
        const R = seeded(11);
        g.fillStyle = '#8d7a5d';
        g.fillRect(0, 0, w, w);
        for (let i = 0; i < 260; i++) {
          const r = 30 + R() * 90,
            x = R() * w,
            y = R() * w,
            c = R() < 0.5 ? '70,56,40' : '176,156,124',
            a = 0.05 + R() * 0.08;
          wrapDraw(g, w, x, y, r, () => {
            const q = g.createRadialGradient(0, 0, 0, 0, 0, r);
            q.addColorStop(0, `rgba(${c},${a})`);
            q.addColorStop(1, `rgba(${c},0)`);
            g.fillStyle = q;
            g.fillRect(-r, -r, 2 * r, 2 * r);
          });
        }
        for (let i = 0; i < 9000; i++) {
          const v = 78 + R() * 110,
            s = 0.8 + R() ** 3 * 7,
            x = R() * w,
            y = R() * w,
            t = R() * 3;
          g.fillStyle = `rgba(20,14,8,.35)`;
          g.beginPath();
          g.ellipse(x + 1, y + 1.4, s, s * 0.7, t, 0, 7);
          g.fill();
          g.fillStyle = `rgb(${v + 14},${v + 2},${v - 16})`;
          g.beginPath();
          g.ellipse(x, y, s, s * 0.7, t, 0, 7);
          g.fill();
        }
        for (let i = 0; i < 500; i++) {
          g.strokeStyle = ['#b9a878', '#6d5a3c', '#a6985f'][i % 3];
          g.lineWidth = 1 + R();
          const x = R() * w,
            y = R() * w,
            a = R() * 6.3,
            l = 6 + R() * 16;
          g.beginPath();
          g.moveTo(x, y);
          g.lineTo(x + Math.cos(a) * l, y + Math.sin(a) * l);
          g.stroke();
        }
      },
      { repeat: true },
    ),
  );

export const turfTex = () =>
  once('turf', () =>
    canvasTex(
      1024,
      1024,
      (g, w) => {
        const R = seeded(23);
        g.fillStyle = '#57602f';
        g.fillRect(0, 0, w, w);
        for (let i = 0; i < 26000; i++) {
          const x = R() * w,
            y = R() * w,
            a = R() * 6.3,
            l = 7 + R() * 17,
            v = R();
          g.strokeStyle = v < 0.2 ? '#2f3a1a' : v < 0.52 ? '#62702f' : v < 0.8 ? '#7d8a40' : v < 0.93 ? '#a59d5c' : '#c2b678';
          g.lineWidth = 1 + R() * 1.6;
          g.beginPath();
          g.moveTo(x, y);
          g.quadraticCurveTo(x + Math.cos(a) * l * 0.5 + 2, y + Math.sin(a) * l * 0.5, x + Math.cos(a) * l, y + Math.sin(a) * l + 3);
          g.stroke();
        }
      },
      { repeat: true },
    ),
  );

/** Kota-stone paving with joints, stains and paan marks; one tile is 3.6 m square */
/** coursed rubble masonry, as in the old hill tunnels: uneven stones, dark joints, lime weeping out */
export const liningTex = () =>
  once('lining', () =>
    canvasTex(
      1024,
      1024,
      (g, w) => {
        const R = seeded(37);
        g.fillStyle = '#3d3832';
        g.fillRect(0, 0, w, w);
        const rows = 13;
        const high = w / rows;
        for (let j = 0; j < rows; j++) {
          const n = 6 + Math.floor(R() * 3);
          const cuts = Array.from({ length: n }, (_, i) => ((i + 0.3 * (R() - 0.5)) / n) * w).sort((a, b) => a - b);
          const slip = R() * w;
          cuts.forEach((x, i) => {
            const wide = (cuts[i + 1] ?? cuts[0] + w) - x - 7;
            const v = 92 + R() * 44;
            wrapDraw(g, w, x + slip, j * high + 3, wide + 10, () => {
              g.fillStyle = `rgb(${v + 6},${v},${v - 10})`;
              g.beginPath();
              g.roundRect(0, 0, wide, high - 7, 5 + R() * 7);
              g.fill();
              g.fillStyle = 'rgba(255,248,230,.1)';
              g.fillRect(4, 1, wide - 8, 3);
              g.fillStyle = 'rgba(0,0,0,.16)';
              g.fillRect(3, high - 13, wide - 6, 5);
            });
          });
        }
        for (let i = 0; i < 9000; i++) {
          g.fillStyle = R() < 0.6 ? `rgba(24,20,16,${R() * 0.22})` : `rgba(226,218,198,${R() * 0.14})`;
          g.fillRect(R() * w, R() * w, 1 + R() * 5, 1 + R() * 4);
        }
        for (let i = 0; i < 9; i++) {
          const [x, y, r] = [R() * w, R() * w, 40 + R() * 80];
          wrapDraw(g, w, x, y, r, () => {
            const q = g.createRadialGradient(0, 0, 0, 0, 0, r);
            q.addColorStop(0, i % 3 ? 'rgba(18,15,12,.3)' : 'rgba(214,208,190,.2)');
            q.addColorStop(1, 'rgba(0,0,0,0)');
            g.fillStyle = q;
            g.fillRect(-r, -r, 2 * r, 2 * r);
          });
        }
      },
      { repeat: true },
    ),
  );
export const pavingTex = () =>
  once('paving', () =>
    canvasTex(
      1024,
      1024,
      (g, w) => {
        const R = seeded(5),
          n = 6,
          s = w / n;
        g.fillStyle = '#6f6b62';
        g.fillRect(0, 0, w, w);
        for (let i = 0; i < n; i++)
          for (let j = 0; j < n; j++) {
            const v = 128 + R() * 34,
              x = i * s,
              y = j * s;
            g.fillStyle = `rgb(${v},${v - 1},${v - 12})`;
            g.fillRect(x + 1.5, y + 1.5, s - 3, s - 3);
            for (let k = 0; k < 90; k++) {
              const q = 100 + R() * 90;
              g.fillStyle = `rgba(${q},${q},${q - 10},.25)`;
              g.fillRect(x + R() * s, y + R() * s, 1 + R() * 3, 1 + R() * 2);
            }
            if (R() < 0.12) {
              g.strokeStyle = 'rgba(40,36,30,.6)';
              g.lineWidth = 1.2;
              g.beginPath();
              g.moveTo(x + R() * s, y);
              g.lineTo(x + R() * s, y + s * 0.5);
              g.lineTo(x + R() * s, y + s);
              g.stroke();
            }
          }
        for (let i = 0; i < 80; i++) {
          const r = 14 + R() * 70,
            x = R() * w,
            y = R() * w,
            a = 0.05 + R() * 0.12;
          wrapDraw(g, w, x, y, r, () => {
            const q = g.createRadialGradient(0, 0, 0, 0, 0, r);
            q.addColorStop(0, `rgba(42,34,26,${a})`);
            q.addColorStop(1, 'rgba(42,34,26,0)');
            g.fillStyle = q;
            g.fillRect(-r, -r, 2 * r, 2 * r);
          });
        }
        for (let i = 0; i < 26; i++) {
          g.fillStyle = `rgba(120,34,22,${0.25 + R() * 0.3})`;
          const x = R() * w,
            y = R() * w;
          for (let k = 0; k < 7; k++) {
            g.beginPath();
            g.arc(x + (R() - 0.5) * 13, y + (R() - 0.5) * 13, 1 + R() * 3.4, 0, 7);
            g.fill();
          }
        }
      },
      { repeat: true },
    ),
  );

/** convert a canvas to raw pixels whose transparent texels keep a leaf colour, so mipmaps do not fringe */
function cutout(size, draw, fill) {
  const c = document.createElement('canvas');
  c.width = c.height = size;
  const g = c.getContext('2d', { willReadFrequently: true });
  draw(g, size);
  const d = g.getImageData(0, 0, size, size).data,
    out = new Uint8Array(d.length);
  for (let i = 0; i < d.length; i += 4) {
    const a = d[i + 3];
    for (let k = 0; k < 3; k++) out[i + k] = a > 8 ? d[i + k] : fill[k];
    out[i + 3] = a;
  }
  const t = new THREE.DataTexture(out, size, size, THREE.RGBAFormat);
  t.colorSpace = THREE.SRGBColorSpace;
  t.generateMipmaps = true;
  t.minFilter = THREE.LinearMipmapLinearFilter;
  t.magFilter = THREE.LinearFilter;
  t.anisotropy = 8;
  t.needsUpdate = true;
  return t;
}
const leaf = (g, x, y, a, l, w, col) => {
  g.save();
  g.translate(x, y);
  g.rotate(a);
  g.fillStyle = col;
  g.beginPath();
  g.moveTo(0, 0);
  g.quadraticCurveTo(l * 0.45, w, l, 0);
  g.quadraticCurveTo(l * 0.45, -w, 0, 0);
  g.fill();
  g.strokeStyle = 'rgba(210,225,150,.3)';
  g.lineWidth = 1;
  g.beginPath();
  g.moveTo(0, 0);
  g.lineTo(l * 0.92, 0);
  g.stroke();
  g.restore();
};
/** a leafy spray; the lowest 1/32 corner is solid white for trunks */
export const leafTex = () =>
  once('leaf', () =>
    cutout(
      512,
      (g, w) => {
        const R = seeded(77),
          c = w / 2;
        g.strokeStyle = '#4d3d2a';
        for (let i = 0; i < 9; i++) {
          const a = (i / 9) * 6.3 + R();
          g.lineWidth = 3;
          g.beginPath();
          g.moveTo(c, c);
          g.quadraticCurveTo(c + Math.cos(a) * 80, c + Math.sin(a) * 80 + 14, c + Math.cos(a + 0.2) * 190, c + Math.sin(a + 0.2) * 190);
          g.stroke();
        }
        for (let i = 0; i < 230; i++) {
          const a = R() * 6.3,
            r = Math.sqrt(R()) * 196,
            t = i / 230,
            v = t * 0.75 + R() * 0.25;
          leaf(g, c + Math.cos(a) * r, c + Math.sin(a) * r, a + (R() - 0.5) * 1.8, 34 + R() * 26, 7 + R() * 6, `rgb(${46 + v * 74},${70 + v * 92},${24 + v * 34})`);
        }
        g.clearRect(0, 0, 20, 20);
        g.fillStyle = '#fff';
        g.fillRect(0, 0, 16, 16);
      },
      [70, 100, 40],
    ),
  );
export const tuftTex = () =>
  once('tuft', () =>
    cutout(
      256,
      (g, w) => {
        const R = seeded(31);
        for (let i = 0; i < 74; i++) {
          const x = w * (0.12 + R() * 0.76),
            h = w * (0.4 + R() * 0.56),
            b = (R() - 0.5) * 90,
            v = R(),
            k = i / 74;
          g.fillStyle = v < 0.55 ? `rgb(${70 + k * 60},${92 + k * 62},${36 + k * 22})` : `rgb(${148 + k * 46},${136 + k * 40},${78 + k * 26})`;
          g.beginPath();
          g.moveTo(x - 3, 0);
          g.quadraticCurveTo(x + b * 0.25, h * 0.6, x + b, h);
          g.quadraticCurveTo(x + b * 0.25 + 4, h * 0.6, x + 3.4, 0);
          g.fill();
        }
      },
      [112, 118, 60],
    ),
  );
export const frondTex = () =>
  once('frond', () =>
    cutout(
      256,
      (g, w) => {
        const R = seeded(8),
          c = w / 2;
        g.fillStyle = '#8d8a4c';
        g.fillRect(0, c - 3, w, 6);
        for (let x = 6; x < w; x += 4.5) {
          const l = (c - 4) * Math.sin(0.35 + (x / w) * 2.6) ** 0.6;
          for (const s of [-1, 1]) {
            const v = R();
            g.strokeStyle = `rgb(${66 + v * 60},${92 + v * 60},${34 + v * 26})`;
            g.lineWidth = 3.4;
            g.beginPath();
            g.moveTo(x, c);
            g.lineTo(Math.min(w, x + l * 0.45), c + s * l);
            g.stroke();
          }
        }
        g.fillStyle = '#fff';
        g.fillRect(0, 0, 8, 8);
      },
      [84, 108, 44],
    ),
  );

/** world-space grime, streaks and grain for plain-coloured concrete and steel */
export const DETAIL = `
  float dh(vec3 p){p=mod(p,512.);return fract(sin(dot(p,vec3(12.71,78.23,37.72)))*4375.5);}
  float dn(vec3 p){vec3 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(mix(dh(i),dh(i+vec3(1,0,0)),f.x),mix(dh(i+vec3(0,1,0)),dh(i+vec3(1,1,0)),f.x),f.y),mix(mix(dh(i+vec3(0,0,1)),dh(i+vec3(1,0,1)),f.x),mix(dh(i+vec3(0,1,1)),dh(i+vec3(1,1,1)),f.x),f.y),f.z);}
  vec3 grime(vec3 c,vec3 p,float up,float wet){
    float fw=max(fwidth(p.x),max(fwidth(p.y),fwidth(p.z)));
    float a=dn(p*.55),b=dn(p*vec3(2.6,.42,2.6)+7.),d=mix(.5,dn(p*17.),1.-smoothstep(.02,.09,fw));
    float s=mix(smoothstep(.45,.85,b)*.42,smoothstep(.5,.8,a)*.2,up);
    c*=(.86+.24*a+.16*(d-.5)); c=mix(c,c*vec3(.55,.5,.45),s); return c*(1.-.28*wet*up);
  }`;
export function weathered(mat, U) {
  mat.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, U);
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vWP;varying float vUp;').replace(
      '#include <begin_vertex>',
      `#include <begin_vertex>
      vec4 dwp=vec4(position,1.); vec3 dnn=normal;
      #ifdef USE_INSTANCING
      dwp=instanceMatrix*dwp; dnn=mat3(instanceMatrix)*dnn;
      #endif
      vWP=(modelMatrix*dwp).xyz; vUp=abs(normalize(mat3(modelMatrix)*dnn).y);`,
    );
    s.fragmentShader = s.fragmentShader
      .replace('#include <common>', `#include <common>\nvarying vec3 vWP;varying float vUp;uniform float uWet;${DETAIL}`)
      .replace('#include <color_fragment>', '#include <color_fragment>\ndiffuseColor.rgb=grime(diffuseColor.rgb,vWP,smoothstep(.3,.8,vUp),uWet);');
  };
  return mat;
}
