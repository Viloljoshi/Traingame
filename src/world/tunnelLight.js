// Light inside the tunnels: daylight that dies away from the mouths, and what a train's headlight throws. The sun never gets in.
import * as THREE from 'three';
import { FADE } from './bores.js';

const MOUTHS = 8; // the nearest mouths, two for each tunnel
const FAR = 1e6;

/** shared by everything built in a tunnel; Tunnels.light() keeps it up to date */
export const tunnelU = {
  uDaylight: { value: new THREE.Color() },
  uGlim: { value: new THREE.Color() },
  uMouths: { value: Array.from({ length: MOUTHS }, () => new THREE.Vector3(FAR, 0, FAR)) },
};
/** @param {{x: number, y: number, z: number}[]} mouths on the map */
export function setMouths(mouths) {
  tunnelU.uMouths.value.forEach((v, i) => (mouths[i] ? v.set(mouths[i].x, mouths[i].z + 3, -mouths[i].y) : v.set(FAR, 0, FAR)));
}
const VERTEX = `#include <project_vertex>
  vec4 tp = vec4( transformed, 1.0 );
  #ifdef USE_INSTANCING
    tp = instanceMatrix * tp;
  #endif
  tp = modelMatrix * tp;
  float td = 1e6;
  for ( int i = 0; i < ${MOUTHS}; i ++ ) td = min( td, distance( tp.xyz, uMouths[ i ] ) );
  vDay = exp( - td / ${FADE.toFixed(1)} );`;
const NO_SUN = THREE.ShaderChunk.lights_fragment_begin.replace(
  'getDirectionalLightInfo( directionalLight, directLight );',
  'getDirectionalLightInfo( directionalLight, directLight ); directLight.color = vec3( 0.0 );',
);
const OWN_LIGHT = `
  irradiance = uDaylight * vDay + uGlim;
  #if defined( USE_ENVMAP ) && defined( STANDARD )
    radiance *= vDay;
  #endif
  #include <lights_fragment_end>`;

/** a copy of a material for use inside a tunnel */
export function inTunnel(from) {
  const m = from.clone();
  const before = Object.hasOwn(from, 'onBeforeCompile') ? from.onBeforeCompile : null;
  m.onBeforeCompile = (s, r) => {
    before?.call(m, s, r);
    Object.assign(s.uniforms, tunnelU);
    s.vertexShader = s.vertexShader
      .replace('#include <common>', `#include <common>\nuniform vec3 uMouths[ ${MOUTHS} ]; varying float vDay;`)
      .replace('#include <project_vertex>', VERTEX);
    s.fragmentShader = s.fragmentShader
      .replace('#include <common>', '#include <common>\nuniform vec3 uDaylight, uGlim; varying float vDay;')
      .replace('#include <lights_fragment_begin>', NO_SUN)
      .replace('#include <lights_fragment_end>', OWN_LIGHT);
  };
  m.customProgramCacheKey = () => `tunnel${from.type}${before ? from.customProgramCacheKey() : ''}`;
  return m;
}
