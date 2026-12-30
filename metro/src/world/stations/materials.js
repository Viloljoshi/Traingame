// Materials of the stations. All stations above ground share one set; every hall below ground has its own, because it mirrors its own walls.
import * as THREE from 'three';
import { U } from '../../kit/uniforms.js';
import { openAir, belowGround } from './shaders.js';

const air = { uLampOn: { value: 0 }, uDay: { value: 0 }, uWet: U.uWet, uWarm: { value: new THREE.Color(1, 0.94, 0.84) } };
const both = { vertexColors: true, side: THREE.DoubleSide };
const clearGlass = { transparent: true, depthWrite: false, premultipliedAlpha: true, fog: false };

function outdoor(o, params = {}) {
  const mat = new THREE.MeshStandardMaterial({ ...both, ...params });
  const uniforms = o.slide ? { ...air, uGate: { value: new THREE.Vector2() } } : air;
  mat.onBeforeCompile = openAir(o, uniforms);
  mat.customProgramCacheKey = () => `metro-air-${JSON.stringify(o)}`;
  mat.userData.gate = uniforms.uGate;
  return mat;
}
function indoor(o, uniforms, params = {}) {
  const mat = new THREE.MeshBasicMaterial({ ...both, ...params });
  const mine = o.slide ? { ...uniforms, uGate: { value: new THREE.Vector2() } } : uniforms;
  mat.onBeforeCompile = belowGround(o, mine);
  mat.customProgramCacheKey = () => `metro-bore-${JSON.stringify(o)}`;
  mat.userData.gate = mine.uGate;
  return mat;
}
let shared;
/** @returns {Record<string, THREE.Material>} the set for everything in the open, made once */
export function airMaterials() {
  shared ||= {
    main: outdoor({}),
    small: outdoor({}),
    floor: outdoor({ floor: true }),
    glass: outdoor({ glass: true }, clearGlass),
    glow: new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.DoubleSide }),
  };
  return shared;
}
/** boards of a station in the open, or gates with leaves that move */
export const airSign = (map) => outdoor({ map: 1 }, { map });
export const airLeaf = () => ({ leaf: outdoor({ slide: true }), pane: outdoor({ slide: true, glass: true }, clearGlass) });

/**
 * The set for one hall.
 * @param {{edge: number, ceiling: number, lamps: number[], post: number[], line: string, wall: string, door: number}} room measures for the reflections
 */
export function hallMaterials(room) {
  const linear = (hex) => new THREE.Color(hex);
  const uniforms = {
    uRoom: { value: new THREE.Vector4(room.edge, room.ceiling, ...room.lamps) },
    uPost: { value: new THREE.Vector4(...room.post) },
    uLine: { value: linear(room.line) },
    uWall: { value: linear(room.wall) },
    uDoor: { value: room.door },
    uPower: { value: 1.16 },
  };
  const glow = new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.DoubleSide });
  glow.color.setScalar(1.7);
  return {
    main: indoor({}, uniforms),
    small: indoor({}, uniforms),
    floor: indoor({ floor: true }, uniforms),
    glass: indoor({ glass: true }, uniforms, clearGlass),
    glow,
    leaf: indoor({ slide: true }, uniforms),
    pane: indoor({ slide: true, glass: true }, uniforms, clearGlass),
    sign: (map) => indoor({ map: 1 }, uniforms, { map }),
  };
}
/** @param {number} night 0 to 1 */
export function lightUp(night) {
  air.uLampOn.value = 0.3 + 0.7 * night;
  air.uDay.value = (1 - night) ** 1.5;
  airMaterials().glow.color.setScalar(0.85 + 0.95 * night);
}
