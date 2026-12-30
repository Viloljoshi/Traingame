// Shader text for the trains. What a spot is comes with its corners (shape.js), what a car is doing comes with two numbers sets per car:
// `runA` = doors left, doors right, lamps (1 white, -1 red, 0 off), saloon light; `runB` = wheel angle, night, cab at +x, stretch of the pantograph.
import { KIND } from './shape.js';
import { WHEEL_R } from './layout.js';

const is = (k) => `(knd == ${k.toFixed(1)})`;
export const BANDS = 8;
/** the painted front: metres across from the middle and heights that its picture covers */
export const FRONT = { across: 3.6, low: 0.4, high: 3.9 };
const DOOR_TRAVEL = 0.67;

const VARY = `varying vec4 vSurf; varying vec3 vCar; varying vec3 vCarN; varying vec3 vUpward; varying vec3 vAlong; varying vec2 vTag; varying vec4 vRun;`;

export const VERT_HEAD = `#include <common>
attribute vec4 surf; attribute vec2 tag; attribute vec4 runA; attribute vec4 runB;
uniform float uPlug, uPan; ${VARY}
float knd;
/** what moves on the car: door leaves, wheels, pantograph */
vec3 moved(vec3 p) {
  if (${is(KIND.door)} || ${is(KIND.doorIn)} || ${is(KIND.doorGlass)}) {
    float open = tag.y > 0. ? runA.y : runA.x;
    p.z += tag.y * smoothstep(0., .16, open) * uPlug;
    p.x += tag.x * smoothstep(.1, 1., open) * ${DOOR_TRAVEL};
  } else if (${is(KIND.wheel)}) {
    vec2 q = p.xy - vec2(tag.x, ${WHEEL_R}); float c = cos(runB.x), s = sin(runB.x);
    p.xy = vec2(c * q.x + s * q.y, c * q.y - s * q.x) + vec2(tag.x, ${WHEEL_R});
  } else if (${is(KIND.panto)}) p.y = uPan + (p.y - uPan) * runB.w;
  return p;
}`;
export const VERT_NORMAL = `#include <beginnormal_vertex>
knd = floor(surf.w * 255. + .5);
if (${is(KIND.wheel)}) { float c = cos(runB.x), s = sin(runB.x); objectNormal.xy = vec2(c * objectNormal.x + s * objectNormal.y, c * objectNormal.y - s * objectNormal.x); }`;
export const VERT_BODY = `#include <begin_vertex>
vSurf = vec4(surf.xyz, knd); vCar = position; vCarN = objectNormal; vTag = tag;
transformed = moved(position);
float lit = runA.w;
if (${is(KIND.doorLamp)}) lit = tag.y > 0. ? runA.y : runA.x;
vRun = vec4(runA.z, runB.y, runB.z, lit);
vUpward = normalize(mat3(modelViewMatrix) * vec3(0., 1., 0.)); vAlong = normalize(mat3(modelViewMatrix) * vec3(1., 0., 0.));`;
export const VERT_DEPTH = `#include <begin_vertex>
knd = floor(surf.w * 255. + .5);
transformed = moved(position);`;
export const VERT_COLOUR = `#include <color_vertex>
vColor.rgb = pow(color.rgb, vec3(2.2));`;

export const FRAG_HEAD = `#include <common>
uniform float uWet; uniform sampler2D uNoise; ${VARY}
float soil = 0.;
/** the two lines of ceiling lights as a shiny spot inside the car mirrors them; n and v (towards the eye) in view space */
vec3 lines(vec3 n, vec3 v, float dull) {
  vec3 r = reflect(-v, n); float up = dot(r, vUpward);
  if (up < .02) return vec3(0.);
  float far = (3.28 - vCar.y) / up;
  float z = abs(vCar.z + dot(r, cross(vAlong, vUpward)) * far);
  float soft = .03 + dull * dull * far * .9;
  float hit = (1. - smoothstep(max(.05 - soft, 0.), .05 + soft, abs(z - .79))) * .05 / (.05 + soft * .5);
  float f = 1. - max(dot(n, v), 0.);
  return vec3(1., .985, .95) * hit * (.3 + .7 * f * f * f);
}
vec3 geometryView() { return normalize(vViewPosition); }`;

export const BODY_HEAD = `${FRAG_HEAD}
uniform vec4 uBandA[${BANDS}], uBandB[${BANDS}], uBandC[${BANDS}]; uniform vec3 uBandD[${BANDS}];
uniform vec4 uFinish; uniform vec3 uRibs; uniform float uDoors; uniform sampler2D uFront, uFrontData;
vec3 bump = vec3(0.), glow = vec3(0.);
float step1(float a, float w) { return clamp(a / w + .5, 0., 1.); }
/** bands of paint over the metal: colour in rgb, roughness in a; metal goes where there is paint */
void livery(vec2 p, float cab, vec2 w, inout vec3 c, inout float rough, inout float metal) {
  for (int i = 0; i < ${BANDS}; i++) {
    vec4 a = uBandA[i], b = uBandB[i]; vec3 d = uBandD[i];
    if (d.y == 9.) break;
    if (d.y != 0. && (d.y > 0.) != (cab > .5)) continue;
    float k = cab * smoothstep(b.x, b.y, p.x);
    float x = (d.z > .5 ? abs(p.x) : p.x) - d.x * (p.y - 1.9);
    float m = step1(p.y - mix(a.x, a.z, k), w.y) * step1(mix(a.y, a.w, k) - p.y, w.y) * step1(x - b.z, w.x + w.y * abs(d.x)) * step1(b.w - x, w.x + w.y * abs(d.x));
    c = mix(c, uBandC[i].rgb, m); rough = mix(rough, uBandC[i].a, m); metal = mix(metal, uBandC[i].a < .2 ? 0. : .08, m);
  }
}`;

/** colour, roughness, metal and small relief of every kind of surface */
export const BODY_COLOUR = `#include <color_fragment>
float knd = floor(vSurf.w + .5);
float rough = vSurf.x, metal = vSurf.y;
vec2 wide = max(fwidth(vCar.xy), vec2(1e-4));
vec2 fuv = vec2(abs(vTag.x) / ${FRONT.across.toFixed(2)}, (vCar.y - ${FRONT.low.toFixed(2)}) / ${(FRONT.high - FRONT.low).toFixed(2)});
vec2 fdx = dFdx(fuv), fdy = dFdy(fuv);
if (${is(KIND.skin)} || ${is(KIND.nose)}) {
  float cab = vRun.z; vec3 c = diffuseColor.rgb;
  rough = uFinish.y; metal = uFinish.x;
  vec2 cw = vec2(max(length(vec2(dFdx(vCar.x), dFdy(vCar.x))), 1e-4), wide.y);
  if (${is(KIND.nose)}) { metal *= .25; rough = min(rough, .3); }
  float bare = 1.;
  { vec3 c0 = c; livery(vCar.xy, cab, cw, c, rough, metal); bare = 1. - clamp(distance(c0, c) * 9., 0., 1.); }
  if (${is(KIND.skin)}) {
    // the sheets: fine rolled ribs low down, brushed grain, joints every few metres
    float seen = smoothstep(.42, .2, wide.y / uRibs.z);
    float r = step(uRibs.x, vCar.y) * step(vCar.y, uRibs.y) * uFinish.w;
    float phase = (vCar.y - uRibs.x) / uRibs.z * 6.2832;
    bump += vUpward * sin(phase) * .34 * r * seen;
    c *= 1. - r * .1 * (1. - seen) - r * seen * .16 * smoothstep(.55, 1., cos(phase));
    vec3 g = texture2D(uNoise, vec2(vCar.x * .09, vCar.y * 3.1)).rgb;
    rough += (g.r - .5) * .16 * uFinish.z * bare;
    vec2 s = texture2D(uNoise, vCar.xy * vec2(.21, .27)).gb - .5;
    bump += (vAlong * s.x + vUpward * s.y) * .03;
    float seam = abs(fract(vCar.x / 2.68 + .25) - .5) * 2.68;
    float line = 1. - step1(seam - .0035, cw.x);
    line = max(line, 1. - step1(abs(vCar.y - 1.11) - .0035, wide.y));
    c *= 1. - .55 * line * clamp(.007 / max(cw.x, wide.y), .15, 1.);
  } else {
    vec4 q = textureGrad(uFront, fuv, fdx, fdy); vec4 e = textureGrad(uFrontData, fuv, fdx, fdy);
    if (q.a > .001) { c = c * (1. - q.a) + q.rgb; rough = mix(rough, e.b < .15 ? .85 : mix(.32, .07, e.b), q.a); metal = mix(metal, 0., q.a); }
    float on = vRun.x;
    glow = vec3(1., .97, .92) * e.r * (max(on, 0.) * (7. + 5. * vRun.y)) + vec3(1., .03, .015) * e.g * max(-on, 0.) * (2.6 + 2. * vRun.y);
  }
  // road dust low down, streaks from the gutter
  vec3 n1 = texture2D(uNoise, vec2(vCar.x * .31, vCar.y * .13)).rgb;
  vec3 n2 = texture2D(uNoise, vec2(vCar.x * 1.7, vCar.y * .11)).rgb;
  soil = .3 * smoothstep(1.35, .72, vCar.y) * (.35 + n1.g) + .1 * n2.r * n1.b * smoothstep(1.4, 3.1, vCar.y) + .05 * n1.g;
  c = mix(c, vec3(.17, .14, .11), soil);
  diffuseColor.rgb = c;
} else if (${is(KIND.roof)}) {
  vec3 g = texture2D(uNoise, vCar.xz * vec2(.05, .8)).rgb, f = texture2D(uNoise, vCar.xz * vec2(.6, .33)).rgb;
  soil = clamp(.1 + .34 * g.g * f.g + .1 * g.b, 0., .6);
  diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.075, .066, .056), soil);
} else if (${is(KIND.frame)} || ${is(KIND.wheel)}) {
  vec3 g = texture2D(uNoise, vec2(vCar.x + vCar.z * .7, vCar.y) * .9).rgb;
  float d = ${is(KIND.wheel)} ? .25 : .55;
  soil = d * (.3 + g.g);
  diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.125, .108, .092), soil) * (.8 + .4 * g.b);
} else if (${is(KIND.saloon)}) {
  // speckled flooring
  if (vCarN.y > .9 && vCar.y < 1.14) { vec3 g = texture2D(uNoise, vCar.xz * 6.).rgb; diffuseColor.rgb *= .8 + .4 * g.r; rough += g.g * .08; }
} else if (${is(KIND.door)}) {
  // the bands run on over the metal of the leaves, not over their rubber and glass edges
  if (uDoors > .5 && rough < .5 && metal > .05) livery(vCar.xy, vRun.z, vec2(max(length(vec2(dFdx(vCar.x), dFdy(vCar.x))), 1e-4), wide.y), diffuseColor.rgb, rough, metal);
  float d = .18 * smoothstep(1.35, 1.05, vCar.y);
  diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.17, .14, .11), d); soil = d;
} else if (${is(KIND.farGlass)}) {
  vec3 inside = vec3(.93, .95, .9) * vRun.w * (.1 + .38 * vRun.y) * (.9 + .1 * sin(vCar.x * 2.1) * sin(vCar.x * 5.3)) * smoothstep(1.7, 2.5, vCar.y);
  glow = inside * step(abs(vCarN.x), .3); // the cab behind the windscreen stays dark
}`;

export const BODY_ROUGH = `float roughnessFactor = clamp(rough + soil * .5, .04, 1.);
if (uWet > .5 && !${is(KIND.saloon)}) roughnessFactor *= .6;`;
export const BODY_METAL = 'float metalnessFactor = metal * (1. - soil * .8);';
export const BODY_BUMP = `#include <normal_fragment_begin>
normal = normalize(normal + bump);`;

/** ceiling lights on what is inside, lamps, and the glow of everything that shines by itself */
export const BODY_GLOW = `#include <emissivemap_fragment>
totalEmissiveRadiance += glow;
if (${is(KIND.saloon)} || ${is(KIND.doorIn)}) {
  float up = vCarN.y > 0. ? 1. : mix(1., .86, -vCarN.y);
  float height = mix(.62, 1.05, smoothstep(1.1, 3., vCar.y));
  // benches, corners and the foot of the walls get less of it
  float side = smoothstep(0., .5, 1.5 - abs(vCar.z)) * .25 + .75;
  totalEmissiveRadiance += diffuseColor.rgb * (1. - metal * .7) * vec3(1., .985, .95) * vRun.w * vSurf.z * up * height * side * mix(.6, 1.1, vRun.y);
  totalEmissiveRadiance += lines(normal, geometryView(), rough) * mix(diffuseColor.rgb, vec3(1.), .5) * vRun.w * (metal > .5 ? 1. : 1.7);
}
if (${is(KIND.cab)}) totalEmissiveRadiance += diffuseColor.rgb * vRun.w * .08;
if (${is(KIND.tube)}) totalEmissiveRadiance += vec3(1., .985, .95) * vRun.w * mix(1.5, 2.4, vRun.y);
if (${is(KIND.doorLamp)}) totalEmissiveRadiance += diffuseColor.rgb * step(.01, vRun.w) * 4.;`;

/** shade under and inside the car; the ground, which the sky picture does not have, darkens the lower half of every reflection */
export const BODY_SHADE = `{
  float ao = vSurf.z;
  if (${is(KIND.saloon)} || ${is(KIND.doorIn)}) ao *= .55;
  reflectedLight.indirectDiffuse *= ao;
  vec3 back = inverseTransformDirection(reflect(-geometryViewDir, normal), viewMatrix);
  reflectedLight.indirectSpecular *= ao * ao * mix(vec3(.3, .285, .26), vec3(1.), smoothstep(-.2, .12, back.y));
}`;

export const GLASS_COLOUR = `#include <color_fragment>
float knd = floor(vSurf.w + .5);
vec3 g = texture2D(uNoise, vCar.xy * vec2(.5, .3) + vCar.z).rgb;
float film = .02 + .05 * g.g * g.r;
float veil = vSurf.z * (gl_FrontFacing ? mix(1., .55, vRun.y * step(.01, vRun.w)) : .25);
diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.3, .28, .24), film);
diffuseColor.a = clamp(veil + film, 0., 1.);`;
export const GLASS_OUT = `vec3 back = inverseTransformDirection(reflect(-geometryViewDir, normal), viewMatrix);
totalSpecular *= (gl_FrontFacing ? 1.25 : .35) * mix(vec3(.3, .28, .25), vec3(1.), smoothstep(-.18, .1, back.y));
if (!gl_FrontFacing) totalSpecular += lines(normal, normalize(vViewPosition), .05) * 2. * vRun.w * (.15 + .85 * vRun.y);
gl_FragColor = vec4(totalDiffuse * diffuseColor.a + totalSpecular, clamp(diffuseColor.a + max(totalSpecular.r, max(totalSpecular.g, totalSpecular.b)) * .5, 0., 1.));`;

/** markings from the sheet of the rake (kinds 0, 6 on a door leaf, 40 inside) and displays from the sheet of the train (kind 1: orange signs, 2: screens) */
export const MARK_COLOUR = `
float knd = floor(vSurf.w + .5);
vec4 fromSheet = texture2D(map, vMapUv), fromSign = texture2D(uSign, vMapUv);
bool sign = knd == 1. || knd == 2.;
vec4 q = sign ? fromSign : fromSheet;
if (q.a < .02) discard;
diffuseColor = vec4(q.rgb * vColor.rgb, q.a);`;
export const MARK_GLOW = `#include <emissivemap_fragment>
if (sign) totalEmissiveRadiance += q.rgb * step(.001, vRun.w) * (knd > 1.5 ? .7 : 2.3);
else if (knd == 40.) totalEmissiveRadiance += q.rgb * vRun.w * .6;`;

export const GLOW_VERT = `attribute vec2 corner; attribute vec4 runA; attribute vec4 runB; varying vec2 vAt; varying vec3 vCol;
void main() {
  vec4 m = modelViewMatrix * vec4(position, 1.); vec3 n = normalize(mat3(modelViewMatrix) * normal);
  float facing = max(dot(n, normalize(-m.xyz)), 0.);
  float head = step(.7, length(normal)); // white lamps carry a long normal, tail lamps a short one
  float white = max(runA.z, 0.) * head, red = max(-runA.z, 0.) * (1. - head), night = runB.y;
  vCol = vec3(1., .95, .86) * white * (.1 + .9 * night) * facing * facing + vec3(1., .05, .02) * red * (.05 + .3 * night) * facing;
  float size = (white * (.35 + .75 * night) + red * .4) * (.5 + .5 * facing) * (1. + min(1.5, -m.z * .012));
  m.xyz *= 1. - min(.4, .5 / length(m.xyz)); // a step nearer, so the raked front does not cut the glow in half
  m.xy += corner * size; vAt = corner; gl_Position = projectionMatrix * m;
}`;
export const GLOW_FRAG = `varying vec2 vAt; varying vec3 vCol;
void main() { float k = max(0., 1. - length(vAt)); gl_FragColor = vec4(vCol * (k * k * k * .4 + pow(k, 10.) * .7), 1.); }`;
