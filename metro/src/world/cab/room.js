// What stands and hangs in the room: seat, ceiling with lamp and air outlets, sunblind, rails and small fittings.
import { add, cross, frame, lerp, moved, rounded } from './build.js';
import { facing, flat, under } from './kit.js';
import { rail } from './shell.js';

/** everything but the desk */
export function buildRoom(kit, plan, desk) {
  ceiling(kit, plan);
  blind(kit, plan);
  if (plan.look.driver) {
    seat(kit, plan);
    fittings(kit, plan);
  } else openFront(kit, plan, desk);
}
/** a cushion with a rounded, slightly domed face, n out of it */
function cushion(kit, f, w, h, deep, s, dome = 0.014) {
  const half = [w / 2, h / 2];
  const power = 5;
  kit.body.in(f, (b) => {
    const at = (a, c) => {
      const [u, v] = [a * 2 - 1, c * 2 - 1].map((q) => Math.sin((q * Math.PI) / 2)); // closer together at the edges
      const far = Math.max(Math.abs(u), Math.abs(v), 1e-6);
      const round = far / Math.max(1e-6, (Math.abs(u) ** power + Math.abs(v) ** power) ** (1 / power)); // draws the corners of the square in
      const edge = Math.max(0, 1 - Math.min(1, far) ** power) ** (1 / power);
      return [u * round * half[0], v * round * half[1], edge * (deep - dome) + dome * (1 - u * u) * (1 - v * v)];
    };
    const normal = (a, c) => {
      const e = 0.012;
      const [p, q, r, t] = [at(Math.min(1, a + e), c), at(Math.max(0, a - e), c), at(a, Math.min(1, c + e)), at(a, Math.max(0, c - e))];
      const [x, y] = [p.map((v, i) => v - q[i]), r.map((v, i) => v - t[i])];
      const n = [x[1] * y[2] - x[2] * y[1], x[2] * y[0] - x[0] * y[2], x[0] * y[1] - x[1] * y[0]];
      return Math.hypot(...n) < 1e-9 ? [0, 0, 1] : n;
    };
    b.grid((a, c) => ({ p: at(a, c), n: normal(a, c) }), 22, 18, s);
  });
}
/** the driver's seat: pillar, pan, cushion, back, head rest and two folding armrests */
function seat(kit, plan) {
  const { body, mat, boxes } = kit;
  const [ex, , ez] = plan.eye;
  const y = plan.floor;
  const x = ex + 0.02;
  body.in(flat([x - 0.02, y, ez]), (b) => {
    b.turn(0, 0, [[0.2, 0], [0.2, 0.012], [0.17, 0.02], [0.075, 0.03], [0.07, 0.05], [0.07, 0.24], [0.055, 0.24], [0.055, 0.38]], mat.dull, 24); // prettier-ignore
  });
  body.box([x - 0.02, y + 0.385, ez], [0.4, 0.05, 0.42], mat.black, { r: 0.018, seg: 2 });
  cushion(kit, frame([x, y + 0.41, ez], [0, 0, 1], [1, 0.05, 0]), 0.48, 0.48, 0.1, kit.mat.seat);
  const back = facing([x - 0.3, y + 0.79, ez], -0.16); // looks back; turned over below so that its cushion faces ahead
  const ahead = { o: back.o, u: back.u.map((v) => -v), v: back.v, n: back.n.map((v) => -v) };
  kit.at(ahead, () => body.box([0, 0, -0.02], [0.42, 0.62, 0.05], mat.black, { r: 0.022, seg: 3 }));
  cushion(kit, ahead, 0.47, 0.62, 0.085, mat.seat);
  for (const u of [-0.07, 0.07]) kit.at(ahead, () => body.tube([[u, 0.28, -0.02], [u, 0.36, -0.02]], 0.007, mat.steel)); // prettier-ignore
  kit.at(moved(ahead, 0, 0.395, -0.015), () => body.box([0, 0, -0.012], [0.25, 0.115, 0.03], mat.black, { r: 0.014, seg: 2 }));
  cushion(kit, moved(ahead, 0, 0.395, -0.015), 0.27, 0.13, 0.06, mat.seat, 0.008);
  for (const way of [1, -1]) {
    const z = ez + way * 0.285;
    body.tube([[x - 0.26, y + 0.62, z], [x - 0.2, y + 0.655, z], [x - 0.1, y + 0.66, z]], 0.014, mat.dull, 8); // prettier-ignore
    body.box([x - 0.05, y + 0.682, z], [0.33, 0.042, 0.066], mat.pad, { r: 0.018, seg: 3 });
    body.box([x - 0.24, y + 0.6, ez + way * 0.255], [0.07, 0.09, 0.09], mat.black, { r: 0.015, seg: 2 });
  }
  boxes.push([x - 0.2, y + 0.37, ez - 0.2, x + 0.2, y + 0.44, ez + 0.2]);
}
/** lamp, air outlets, loudspeaker, camera and hatches on the ceiling */
function ceiling(kit, plan) {
  const { body, mat } = kit;
  const [ex] = plan.eye;
  const y = plan.ceiling;
  const x = ex - 0.15;
  kit.lamps = [-0.32, 0.32].map((z) => [x, y - 0.05, z]);
  const lampAt = plan.look.driver ? [0] : [-0.5, 0.5];
  for (const z of lampAt)
    kit.at(under([x, y, z]), () => {
      body.plate(rounded(-0.075, 0.075, -0.46, 0.46, 0.03), 0, 0.012, mat.pillar);
      body.plate(rounded(-0.055, 0.055, -0.44, 0.44, 0.025), 0.011, 0.016, mat.tube);
    });
  const outlets = plan.look.driver ? [-0.62, 0.62] : [0];
  for (const z of outlets)
    kit.at(under([x + 0.45, y, z]), () => {
      body.plate(rounded(-0.1, 0.1, -0.36, 0.36, 0.012), 0, 0.008, mat.wall);
      for (let i = 0; i < 9; i++) body.box([0, -0.29 + i * 0.0725, 0.009], [0.16, 0.036, 0.004], mat.seam, { r: 0.0015 });
    });
  kit.at(under([x + 0.62, y, plan.look.driver ? 0 : 0.34]), () => {
    body.turn(0, 0, [[0.055, 0], [0.055, 0.012], [0.046, 0.02]], mat.white, 24); // prettier-ignore
    body.turn(0, 0, [[0.046, 0.019], [0.042, 0.036], [0.03, 0.05], [0.014, 0.058], [0, 0.06]], mat.gloss, 20); // prettier-ignore
  });
  kit.at(under([x - 0.62, y, 0]), () => {
    body.box([0, 0, 0.003], [0.62, 0.42, 0.01], mat.ceiling, { r: 0.004 });
    for (const [u, v] of [[-0.28, -0.18], [0.28, -0.18], [-0.28, 0.18], [0.28, 0.18]]) body.turn(u, v, [[0.011, 0.007], [0.011, 0.0105], [0, 0.0105]], mat.dull, 10); // prettier-ignore
    for (let i = 0; i < 7; i++) for (let j = 0; j < 7 - (i % 2); j++) body.turn(-0.06 + j * 0.02 + (i % 2) * 0.01, -0.052 + i * 0.0174, [[0.0048, 0.0082], [0, 0.0083]], mat.seam, 6); // prettier-ignore
  });
}
/** the sunblind rolled up along the top of the windscreen */
function blind(kit, plan) {
  const { body, mat } = kit;
  const y = plan.head + 0.055;
  const far = plan.windows[0].b() - 0.1;
  const line = (dy, off) => Array.from({ length: 25 }, (_, i) => plan.at(lerp(-far, far, i / 24), y + dy, off));
  body.tube(line(0, 0.045), 0.024, mat.pillar, 12);
  body.tube(line(-0.032, 0.043), 0.006, mat.steel, 8);
  for (const s of [-far, 0, far]) {
    const o = plan.at(s, y, 0);
    const n = plan.inward(s, y);
    body.box(add(o, n, 0.034), [0.075, 0.066, 0.02], mat.black, { r: 0.006 });
  }
}
/** small things on the walls of a driver's cab */
function fittings(kit, plan) {
  const { body, mat } = kit;
  const x = plan.back;
  // extinguisher by the way through
  const o = [x + 0.085, plan.floor + 0.12, 0.78];
  body.in(flat(o), (b) => {
    b.turn(0, 0, [[0.058, 0], [0.062, 0.01], [0.062, 0.33], [0.05, 0.37], [0.022, 0.39], [0.02, 0.42]], mat.red, 20); // prettier-ignore
    b.turn(0, 0, [[0.024, 0.42], [0.024, 0.45], [0, 0.45]], mat.black, 14); // prettier-ignore
    b.box([0, 0.03, 0.465], [0.02, 0.11, 0.012], mat.black, { r: 0.004 });
  });
  body.tube([[o[0] + 0.02, o[1] + 0.435, o[2]], [o[0] + 0.07, o[1] + 0.4, o[2] + 0.03], [o[0] + 0.075, o[1] + 0.25, o[2] + 0.04], [o[0] + 0.07, o[1] + 0.12, o[2] + 0.035]], 0.008, mat.rubber, 7); // prettier-ignore
  body.box([x + 0.012, o[1] + 0.2, o[2]], [0.03, 0.05, 0.13], mat.dull, { r: 0.004 });
  const wall = frame([x, 2.36, 0.86], [0, 0, -1], [0, 1, 0]);
  kit.at(wall, () => {
    body.box([0, 0, 0.004], [0.26, 0.36, 0.008], mat.white, { r: 0.002 });
    kit.text('मुंबई मेट्रो\nMUMBAI METRO', 0, 0.13, 0.024, '#173a5e', { z: 0.008 });
    kit.text('आपत्कालीन सूचना\nEMERGENCY INSTRUCTIONS', 0, 0.055, 0.0135, '#a3161a', { z: 0.008 });
    kit.text('1  APPLY EMERGENCY BRAKE\n2  CALL TRAFFIC CONTROL\n3  LOWER PANTOGRAPH\n4  SECURE THE TRAIN\n5  GUIDE PASSENGERS', 0, -0.07, 0.0125, '#1c2226', {
      z: 0.008,
      weight: 500,
    });
  });
}
/** what a passenger finds at the open front: a rail each side and the panel for calling the control room; seats and poles belong to the saloon */
function openFront(kit, plan, desk) {
  const { body, mat } = kit;
  const place = (way, x, y) => {
    const s = way * plan.alongTo(x)(y);
    return { p: plan.at(s, y), n: plan.inward(s, y) };
  };
  const free = desk.spot(desk.right, desk.section(desk.right).out, 0)[0] - plan.back; // bare wall between the saloon and the desk
  const x = plan.back + 0.3;
  if (free < 0.45) return; // a short nose has no room for them, the desk is already within reach
  for (const way of [1, -1]) rail(kit, place(way, x, 1.3).p, place(way, x, 1.68).p, place(way, x, 1.5).n);
  const { p, n } = place(1, plan.back + Math.min(0.55, free - 0.12), 1.45);
  kit.at(frame(p, cross([0, 1, 0], n), [0, 1, 0]), () => {
    body.box([0, 0, 0.006], [0.13, 0.2, 0.012], mat.black, { r: 0.005, seg: 2 });
    for (let i = 0; i < 5; i++) body.box([0, 0.03 + i * 0.011, 0.0125], [0.07, 0.004, 0.002], mat.seam, { r: 0 });
    body.turn(0, -0.03, [[0.017, 0.012], [0.017, 0.016], [0.013, 0.0185], [0, 0.0185]], mat.red, 20); // prettier-ignore
    kit.text('संपर्क  TALKBACK', 0, 0.087, 0.0095, '#f0f2f1', { z: 0.012 });
    kit.text('आपत्कालीन स्थितीत दाबा\nPRESS IN EMERGENCY', 0, -0.073, 0.0078, '#f0f2f1', { z: 0.012 });
  });
}
