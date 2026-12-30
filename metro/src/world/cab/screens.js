// The flat screens of a cab: a canvas each, redrawn one after another a few times a second, so no frame has to send more than one to the graphics card.
import * as THREE from 'three';
import { drawDmi } from './dmi.js';
import { drawCctv, drawTcms } from './tcms.js';
import { inCab } from './material.js';

const HIGH = 430; // pixels from top to bottom
const RATE = { dmi: 0.125, tcms: 0.25, cctv: 0.5 }; // s between two pictures
const DRAW = { dmi: drawDmi, tcms: drawTcms, cctv: drawCctv };

/** @param {{kind: string, w: number, h: number}} o @param {Object} shared values of the cab's shader */
export function makeScreen(o, shared, rake, seed) {
  const canvas = document.createElement('canvas');
  canvas.height = HIGH;
  canvas.width = Math.round((HIGH * o.w) / o.h);
  const g = canvas.getContext('2d');
  const map = new THREE.CanvasTexture(canvas);
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = 8;
  const material = inCab(new THREE.MeshStandardMaterial({ vertexColors: true, emissive: 0xffffff, emissiveMap: map }), shared);
  let wait = 0;
  /** counts down; true when a new picture is due */
  const due = (dt) => (wait -= dt) <= 0;
  const draw = (state) => {
    wait = RATE[o.kind];
    DRAW[o.kind](g, canvas.width, canvas.height, state, rake, seed);
    map.needsUpdate = true;
  };
  const dispose = () => {
    map.dispose();
    material.dispose();
  };
  return { material, due, draw, dispose, late: () => -wait };
}
