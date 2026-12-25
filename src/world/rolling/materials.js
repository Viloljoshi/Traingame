// The three materials all rolling stock is drawn with: the body (paint, steel, rubber, saloon and lamps in one), glass, and
// markings. What each spot is comes from the vertices (shape.js); what a car is doing comes from the per-car attribute `state`:
// headlight level (or pantograph height on motor coaches), marker lamps (positive white, negative red), flasher, wear.
import * as THREE from 'three';
import { U } from '../uniforms.js';
import { wearMaps } from './grunge.js';
import { KIND } from './shape.js';

export const PAN_BASE = 4.16; // height the pantograph folds down to
const VARY = 'varying vec4 vSurf; varying vec3 vCar; varying vec3 vCarN; varying vec3 vAlong; varying vec3 vUpward; varying vec2 vState; varying float vRound;';

const HEAD = `#include <common>
attribute vec4 surf; attribute vec4 state; uniform float uNight; ${VARY}`;
const BODY = `#include <begin_vertex>
float knd = floor(surf.w * 255. + .5);
vSurf = vec4(surf.xyz, knd); vCar = position; vCarN = normal;
if (knd > ${KIND.panto - 0.5}) { transformed.y = ${PAN_BASE.toFixed(2)} + (position.y - ${PAN_BASE.toFixed(2)}) * state.x; vSurf.w = 0.; }
float lit = 0.;
if (knd == ${KIND.head}.) lit = state.x;
else if (knd == ${KIND.marker}.) lit = max(state.y, 0.) * (.3 + uNight);
else if (knd == ${KIND.tail}.) lit = max(-state.y, 0.) * (.7 + uNight);
else if (knd == ${KIND.flash}.) lit = state.z;
else if (knd == ${KIND.tube}.) lit = .22 + uNight * 1.5;
vState = vec2(lit, state.w);
vec3 along = normalize(cross(vec3(0., 1., 0.001), normal));
#ifdef USE_INSTANCING
  mat3 turn = mat3(modelViewMatrix) * mat3(instanceMatrix);
#else
  mat3 turn = mat3(modelViewMatrix);
#endif
vAlong = turn * along; vUpward = turn * vec3(0., 1., 0.);`;
const COLOUR = `#include <color_vertex>
vColor.rgb = pow(color.rgb, vec3(2.2));`;

const FRAG = `#include <common>
uniform float uNight, uWet; uniform sampler2D uGrunge, uWaves; ${VARY}
float soil = 0.;
/** how far a spot counts as roof: the two ways of laying the dirt on melt into each other round the shoulder */
float roofward() { return smoothstep(.45, .8, vCarN.y); }`;
/** dust thrown up from below, runs from the gutter, rust where the paint has gone, soot on the roof */
const WEAR = `#include <color_fragment>
float knd = floor(vSurf.w + .5); float wear = vState.y;
if (knd == 1. || knd == 3.) {
  float up = knd == 1. ? roofward() : 0.;
  vec2 q = vec2(vRound, vCar.y);
  vec3 g = texture2D(uGrunge, q * vec2(.29, .33) + vec2(wear * 5.3, .11)).rgb;
  vec3 f = texture2D(uGrunge, q * vec2(.83, .55) + vec2(.37, wear * 3.1)).rgb;
  if (knd == 1.) {
    float low = smoothstep(1.75, .8, vCar.y);
    float high = smoothstep(2.5, 3.42, vCar.y);
    float dust = (low * (.1 + .8 * g.g * (.5 + f.g)) + .2 * g.g * f.g) * wear;
    float runs = (f.r * .55 + g.r * .75) * (.34 + .3 * low + .4 * high) * wear;
    float edge = max(low, high);
    float rust = smoothstep(.74, .84, f.b * .5 + g.g * .42 + .16 * edge) * wear * wear;
    if (up > 0.) {
      vec2 r = vCar.xz * vec2(.29, .27);
      vec3 a = texture2D(uGrunge, r + wear).rgb;
      vec3 b = texture2D(uGrunge, vCar.xz * vec2(.93, .87) + wear * 2.).rgb;
      // rain leaves soot in tongues from the ridge to the gutter
      float t = texture2D(uGrunge, vec2(vCar.x * .37, abs(vCar.z) * -.21 + wear)).r;
      dust = mix(dust, (.12 + .55 * a.g + .3 * b.g * a.g) * (.45 + .6 * wear), up);
      runs = mix(runs, (.75 * t + .2 * b.r) * (.3 + .6 * wear), up);
      rust = mix(rust, .75 * smoothstep(.66, .8, b.b * .5 + a.g * .5) * wear * wear, up);
    }
    vec3 c = diffuseColor.rgb;
    c = mix(c, c * vec3(.40, .31, .22) + vec3(.034, .024, .014), clamp(dust, 0., .88));
    c = mix(c, c * vec3(.30, .23, .16), clamp(runs, 0., .85));
    c = mix(c, vec3(.13, .045, .015) * (.6 + .8 * f.g), clamp(rust, 0., .8));
    diffuseColor.rgb = c;
    soil = clamp(dust + runs * .7 + rust, 0., 1.);
  } else {
    vec3 c = mix(diffuseColor.rgb, vec3(.105, .072, .046), .18 + .5 * g.g);
    c = mix(c, vec3(.12, .045, .02), smoothstep(.55, .75, f.b * .7 + g.g * .3) * .4);
    diffuseColor.rgb = c * (.75 + .5 * f.g); soil = .7;
  }
}`;
const ROUGH = `float roughnessFactor = clamp(vSurf.x + soil * .42, .04, 1.);
if (uWet > .5 && (knd == 1. || knd == 3.)) { roughnessFactor *= .5; diffuseColor.rgb *= .8; }`;
/** big sheets are never quite flat: the sky wobbles a little in them */
const WAVES = `#include <normal_fragment_begin>
if (knd == 1.) {
  vec2 s = mix(texture2D(uWaves, vec2(vRound, vCar.y) * vec2(.23, .31)).rg, texture2D(uWaves, vCar.xz * vec2(.23, .31)).rg, roofward()) * 2. - 1.;
  normal = normalize(normal + (normalize(vAlong) * s.x + normalize(vUpward) * s.y) * .035);
}`;
const GLOW = `#include <emissivemap_fragment>
if (knd > 9.5) { totalEmissiveRadiance += diffuseColor.rgb * vState.x; }
if (knd == 2.) totalEmissiveRadiance += diffuseColor.rgb * vec3(1., .97, .88) * (uNight * (.42 + .3 * vCarN.y) + .03);`;
/** shade under and inside the car, and the dark ground in the lower half of every reflection */
const SHADE = `{
  float ao = vSurf.z;
  reflectedLight.indirectDiffuse *= ao;
  vec3 back = inverseTransformDirection(reflect(-geometryViewDir, normal), viewMatrix);
  reflectedLight.indirectSpecular *= ao * ao * mix(vec3(.26, .235, .2), vec3(1.), smoothstep(-.16, .1, back.y));
  if (knd == 2. || knd == ${KIND.tube}.) { reflectedLight.directDiffuse *= .8; reflectedLight.directSpecular *= .4; }
}`;

const shared = () => {
  const { grunge, waves } = wearMaps();
  return { uNight: U.uNight, uWet: U.uWet, uTime: U.uTime, uGrunge: { value: grunge }, uWaves: { value: waves } };
};
const patch = (s, vertex, fragment) => {
  for (const [a, b] of vertex) s.vertexShader = s.vertexShader.replace(a, b);
  for (const [a, b] of fragment) s.fragmentShader = s.fragmentShader.replace(a, b);
};

function body() {
  const m = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.5, metalness: 0 });
  m.shadowSide = THREE.BackSide; // the far faces throw the shadow: the lit skin then never shades itself
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, shared());
    patch(
      s,
      [
        ['#include <common>', `${HEAD}\nattribute float skinAt;`],
        ['#include <begin_vertex>', `${BODY}\nvRound = skinAt;`],
        ['#include <color_vertex>', COLOUR],
      ],
      [
        ['#include <common>', FRAG],
        ['#include <color_fragment>', WEAR],
        ['#include <roughnessmap_fragment>', ROUGH],
        ['#include <metalnessmap_fragment>', 'float metalnessFactor = vSurf.y * (1. - soil * .7);'],
        ['#include <normal_fragment_begin>', WAVES],
        ['#include <emissivemap_fragment>', GLOW],
        ['#include <aomap_fragment>', SHADE],
      ],
    );
  };
  return m;
}

/** Glass: surf.z is how much it hides, kind 1 a windscreen whose surf.xy are metres from the wiper's pivot (0.5 = none, 1 = one metre). */
function glass() {
  const m = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.05, metalness: 0, transparent: true, depthWrite: false, premultipliedAlpha: true });
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, shared());
    patch(
      s,
      [
        ['#include <common>', HEAD],
        ['#include <begin_vertex>', BODY],
        ['#include <color_vertex>', COLOUR],
      ],
      [
        ['#include <common>', FRAG],
        [
          '#include <color_fragment>',
          `#include <color_fragment>
float knd = floor(vSurf.w + .5); float wear = vState.y;
vec3 g = texture2D(uGrunge, vec2(vCar.x + vCar.z, vCar.y) * .6).rgb;
float film = .05 + .22 * wear * (.35 + g.g);
if (knd == 1.) {
  vec2 w = (vSurf.xy - .5) * 2.; float r = length(w), a = atan(w.x, -w.y);
  float swept = smoothstep(.13, .16, r) * smoothstep(.66, .63, r) * smoothstep(-.62, -.58, a) * smoothstep(1.02, .98, a);
  film = mix(film + .1 * wear * smoothstep(.2, 1., length(w)), .015 + .05 * wear * g.r, swept);
}
diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.33, .29, .23), film);
diffuseColor.a = clamp(vSurf.z + film * .55, 0., 1.);`,
        ],
        ['#include <roughnessmap_fragment>', 'float roughnessFactor = .045 + film * .5 * (1. - uWet * .5);'],
        [
          '#include <opaque_fragment>',
          `vec3 back = inverseTransformDirection(reflect(-geometryViewDir, normal), viewMatrix);
totalSpecular *= 1.7 * mix(vec3(.3, .27, .23), vec3(1.), smoothstep(-.16, .1, back.y));
gl_FragColor = vec4(totalDiffuse * diffuseColor.a + totalSpecular, clamp(diffuseColor.a + max(totalSpecular.r, max(totalSpecular.g, totalSpecular.b)) * .6, 0., 1.));`,
        ],
        ['#include <premultiplied_alpha_fragment>', ''],
      ],
    );
  };
  return m;
}

/** Markings and wire mesh from the shared sheet; `slot` 1 to 4 is a digit of the unit number, filled in for each train. */
function marks(map, digit) {
  const m = new THREE.MeshStandardMaterial({
    map,
    vertexColors: true,
    transparent: true,
    depthWrite: false,
    roughness: 0.55,
    metalness: 0,
    polygonOffset: true,
    polygonOffsetFactor: -1,
    polygonOffsetUnits: -2,
  });
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, shared(), { uDigit: { value: digit } });
    patch(
      s,
      [
        ['#include <common>', `${HEAD}\nattribute float slot; attribute float unit; uniform float uDigit;`],
        ['#include <begin_vertex>', BODY],
        ['#include <color_vertex>', COLOUR],
        [
          '#include <uv_vertex>',
          `#include <uv_vertex>
if (slot > .5) vMapUv.x += uDigit * mod(floor(unit / pow(10., 4. - slot) + .001), 10.);`,
        ],
      ],
      [
        ['#include <common>', FRAG],
        [
          '#include <color_fragment>',
          `#include <color_fragment>
float knd = floor(vSurf.w + .5); float wear = vState.y;
vec3 g = texture2D(uGrunge, vec2(vCar.x + vCar.z, vCar.y) * 1.1).rgb;
if (knd == 1.) { diffuseColor.a *= 1. - wear * .5 * smoothstep(.45, .8, g.b * .6 + g.g * .4); diffuseColor.rgb *= 1. - .3 * wear * g.g; }
if (knd == ${KIND.frame}.) diffuseColor.a *= smoothstep(.25, 1., wear);`,
        ],
        ['#include <roughnessmap_fragment>', 'float roughnessFactor = vSurf.x;'],
        ['#include <emissivemap_fragment>', GLOW],
        ['#include <aomap_fragment>', SHADE],
      ],
    );
  };
  return m;
}

/**
 * Draws the shadow of a car. The near cars throw the shadow of their simpler version, whose skin lies a centimetre here or there from the
 * one that is lit; pushed this far away from the sun it no longer leaves patches on it.
 */
function depth() {
  const m = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking });
  m.onBeforeCompile = (s) => {
    s.vertexShader = s.vertexShader.replace('#include <project_vertex>', '#include <project_vertex>\ngl_Position.z -= .09 * projectionMatrix[2][2];');
  };
  return m;
}

let set = null;
/** @returns {{body: THREE.Material, glass: THREE.Material, marks: THREE.Material, depth: THREE.Material}} shared by every train of the page */
export function materials(sheet) {
  if (!set) set = { body: body(), glass: glass(), marks: marks(sheet.texture, sheet.digit), depth: depth() };
  return set;
}
