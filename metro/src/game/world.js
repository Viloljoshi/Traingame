// What stands around the line: city, streets, viaducts and tunnels, stations, depots, sky. Built and taken away as the camera moves.
import * as THREE from 'three';
import { City, skyC } from '../world/city.js';
import { Greenery } from '../world/greenery.js';
import { Skyline } from '../world/skyline/index.js';
import { Guideway } from '../world/guideway.js';
import { HEAD } from '../world/guidemats.js';
import { Streetlife } from '../world/traffic.js';
import { Pavements } from '../world/street/index.js';
import { Stations } from '../world/stations/index.js';
import { Depots } from '../world/depots.js';
import { Env } from '../kit/env.js';
import { U } from '../kit/uniforms.js';
import { interchanges } from '../sim/line.js';
import { rakeOf } from '../sim/rakes.js';

const PORTAL = 420; // metres from a tunnel mouth from which the city must be there again
const HALL = 2.4; // light of the lamps in a station below ground
const TUNNEL = 0.5;
const LAMPLIGHT = new THREE.Color('#fff6ea');
const BEAM = 420;
const CITY_GLOW = 0.75; // light a city at night throws back from its haze
const CITY_TINT = new THREE.Color('#b9a58c');
const STOP = 1500; // metres from a stop at which its line's stations are looked after

/** everything read from files once and used by every game */
export async function loadData(json, base = '') {
  const [net, piers, ways, roads, depots, old, skyline] = await Promise.all([
    json(`${base}metro/net.json`),
    json(`${base}metro/piers.json`),
    json(`${base}metro/ways.json`),
    json(`${base}metro/roads.json`),
    json(`${base}metro/depots.json`),
    json(`${base}metro/dem.json`),
    json(`${base}metro/skyline.json`),
  ]);
  return { net, piers, ways, roads, depots, dem: old, skyline, base };
}
export class World {
  /** @param {{renderer: THREE.WebGLRenderer, lines: Record<string, object>, data: object, day: number, wet: boolean, quality: string, tell?: (text: string) => void}} o */
  constructor({ renderer, lines, data, day, wet, quality, tell }) {
    Object.assign(this, { renderer, lines, data, day, wet, quality, under: 0, frame: 0 });
    this.scene = new THREE.Scene();
    this.env = new Env(this.scene, { renderer, wet, shadows: quality !== 'low' });
    this.beam = new THREE.SpotLight('#fff1d8', 0, 190, 0.3, 0.7, 1.2);
    this.scene.add(this.beam, this.beam.target);
    this.city = new City(this.scene, Object.values(lines), { base: data.base, dem: data.dem, quality, tell });
    this.greens = new Greenery(this.scene, this.city, { quality });
    this.skyline = new Skyline(this.scene, { quality });
    this.ground = (x, y) => this.city.height(x, y);
    this.groups = interchanges(lines);
    this.stations = new Map();
  }
  async init() {
    await this.city.init();
    const { scene, lines, data, ground } = this;
    this.skyline.fill(data.skyline);
    this.city.towers = (x, y, r) => this.skyline.at(x, y, r);
    this.way = new Guideway(scene, lines, { piers: data.piers, ground });
    this.life = new Streetlife(scene, data.roads, { day: this.day, quality: this.quality, ground });
    this.pavements = new Pavements(scene, data.roads, {
      ...{ day: this.day, wet: this.wet, quality: this.quality, ground, piers: data.piers, ways: data.ways, lines, groups: this.groups },
      ...{ base: data.base, ready: () => this.city.ready, outlines: (x, y) => this.skyline.outlines(x, y, 1000) },
    });
    this.depots = new Depots(scene, data.depots, { ground, rakeNear: (x, y) => rakeOf(this.nearest(x, y).l) });
  }
  /** the stop closest to a place, for the trains that rest nearby */
  nearest(x, y) {
    let best = null;
    for (const line of Object.values(this.lines))
      for (const stop of line.stops) {
        const p = line.at(stop.s, 1, 0, (this.o ??= {}));
        const d = Math.hypot(p.x - x, p.y - y);
        if (!best || d < best.d) best = { d, stop };
      }
    return best.stop;
  }
  /** ids of the stops at which one can change lines */
  get joined() {
    return new Set(this.groups.flatMap((g) => g.map((q) => q.stop.id)));
  }
  /** the other lines one can change to at a stop */
  changes(stop) {
    const g = this.groups.find((list) => list.some((q) => q.stop.id === stop.id));
    return g ? g.filter((q) => q.stop.id !== stop.id) : [];
  }
  stationsOf(line) {
    if (!this.stations.has(line))
      this.stations.set(
        line,
        new Stations(this.scene, line, { groundAt: this.ground, groups: this.groups, piers: this.data.piers[line.id], ways: this.data.ways, quality: this.quality }),
      );
    return this.stations.get(line);
  }
  /** lines with a stop near the camera */
  closeLines(x, y) {
    return Object.values(this.lines).filter((line) => line.stops.some((q) => {
      const p = line.at(q.s, 1, 0, (this.o ??= {}));
      return Math.hypot(p.x - x, p.y - y) < STOP;
    })); // prettier-ignore
  }
  /** is the camera in a tunnel or hall of this line? */
  below(line, s, x, y, z) {
    return line.kindAt(s) === 'bore' && z < this.ground(x, y) - 1;
  }
  /**
   * @param {number} dt, @param {{t: number, cam: THREE.Camera, vel: THREE.Vector3, line: object, s: number, gates: Map<string, number>, boards: (id: string, dir: number) => object[]}} o
   *   s: where along the line the camera is
   */
  update(dt, { t, cam, vel, line, s, gates, boards }) {
    const [x, y, z] = [cam.position.x, -cam.position.z, cam.position.y];
    this.at = cam.position;
    const below = this.below(line, s, x, y, z);
    this.under += Math.sign(below - this.under) * Math.min(Math.abs(below - this.under), dt * 1.6);
    if (this.fresh !== false) this.under = +below;
    this.fresh = false;
    const open = !below || [-PORTAL, PORTAL].some((d) => line.kindAt(s + d) !== 'bore');
    this.city.show(open);
    this.skyline.show(open);
    this.greens.show(open);
    this.life.show(open);
    this.pavements.show(open);
    this.depots.show(open);
    this.city.update(x, y);
    this.way.update(x, y);
    if (open) {
      this.greens.update(x, y);
      this.skyline.update(x, y, this.env.open.night);
      this.life.update(dt, t, x, y, { night: this.env.open.night });
      this.pavements.update(dt, t, x, y, { z, look: cam.getWorldDirection((this.look ??= new THREE.Vector3())), night: this.env.open.night });
      if (this.frame % 15 === 0) this.depots.update(x, y, { day: this.day, t });
    }
    if (this.frame % 60 === 0) this.close = this.closeLines(x, y);
    for (const l of this.close) this.stationsOf(l).update(x, y, z, { night: this.env.open.night, clock: t, gates, boards });
    this.sky(dt, t, cam, vel, line, s);
    this.frame++;
  }
  sky(dt, t, cam, vel, line, s) {
    U.uTime.value += dt;
    const shade = this.frame % 2 === 0 && this.under < 0.99;
    this.renderer.shadowMap.needsUpdate = shade;
    cam.getWorldDirection((this.look ??= new THREE.Vector3()));
    this.env.update(t, cam.position, vel, this.under, this.look, shade);
    skyC.value.copy(this.env.open.sky);
    this.indoors(dt, line, s);
  }
  /** below ground lamps take the place of the sky: bright in a hall, faint between stations */
  indoors(dt, line, s) {
    const hall = line.stops.some((q) => Math.abs(q.s - s) < line.platform + 12);
    const want = hall ? HALL : TUNNEL;
    this.lit = this.lit === undefined || !dt ? want : this.lit + (want - this.lit) * Math.min(1, dt * 2);
    const { hemi, open } = this.env;
    const glow = open.night * (1 - this.under);
    hemi.intensity += glow * CITY_GLOW;
    hemi.color.lerp(CITY_TINT, glow * 0.45);
    hemi.intensity += this.under * this.lit;
    hemi.color.lerp(LAMPLIGHT, this.under);
    this.scene.environmentIntensity += this.under * this.lit * 0.16;
  }
  /** the head lamps of the train the camera is with light the tunnel, and by night the track above ground */
  lamps(car, on) {
    HEAD.uBeam.value = on ? 1 : 0;
    this.beam.intensity = on ? BEAM * this.env.open.night * (1 - this.under) : 0;
    const e = car.matrixWorld.elements;
    HEAD.uHead.value.set(e[12] + e[0] * 11 + e[4] * 1.4, e[13] + e[1] * 11 + e[5] * 1.4, e[14] + e[2] * 11 + e[6] * 1.4);
    HEAD.uAim.value.set(e[0], e[1], e[2]);
    this.beam.position.copy(HEAD.uHead.value);
    this.beam.target.position.copy(HEAD.uHead.value).addScaledVector(HEAD.uAim.value, 40).y -= 1.6;
    this.beam.target.updateMatrixWorld();
  }
  /** is what is near the camera built? */
  get ready() {
    const { x, z } = this.at || { x: 0, z: 0 };
    return this.city.ready && (this.skyline.ready || this.under > 0) && this.way.ready(x, -z) && [...(this.close || [])].every((l) => this.stationsOf(l).idle);
  }
  dispose() {
    for (const s of this.stations.values()) s.dispose();
    this.depots?.dispose();
    this.life?.dispose();
    this.pavements?.dispose();
    this.way?.dispose();
    this.city.dispose();
    this.skyline.dispose();
    this.greens.dispose();
    this.env.dispose();
  }
}
