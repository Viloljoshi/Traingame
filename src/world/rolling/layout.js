// Where the doors and windows of every coach are. The same list places the people riding in it.

/** door width of the open suburban stock, and the distance from one door to the next */
const DOOR = 1.22;
const PITCH = 4.5;
const WIN = { w: 0.62, z0: 1.93, z1: 3.0 };

/** windows of the stretch between two doors, by rake: offsets from its middle, width, bottom and top */
const BAY = {
  jessop: { off: [-0.72, 0, 0.72], w: 0.44, z0: 1.74, z1: 2.5 },
  retro: { off: [-0.72, 0, 0.72], w: 0.46, z0: 1.74, z1: 2.5 },
  bhelac: { off: [0], w: 1.45, z0: 1.95, z1: 2.86 },
  medhaac: { off: [0], w: 2.1, z0: 1.92, z1: 2.92 },
};
const PLAIN = { off: [-0.37, 0.37], ...WIN };

const hauled = (L) => {
  const out = [
    { t: 'd', a: -L / 2 + 0.75, b: -L / 2 + 1.5, z1: 3.02 },
    { t: 'd', a: L / 2 - 1.5, b: L / 2 - 0.75, z1: 3.02 },
  ];
  for (let i = 0; i < 9; i++) {
    const c = -L / 2 + 3.7 + i * ((L - 7.4) / 8);
    out.push({ t: 'w', a: c - 0.68, b: c + 0.68, z0: 1.98, z1: 2.74 });
  }
  return out;
};
const vande = (L, cab) => {
  const x1 = L / 2 - (cab ? 5.4 : 2.2);
  const out = [
    { t: 'd', a: -L / 2 + 1.2, b: -L / 2 + 2.2 },
    { t: 'd', a: x1, b: x1 + 1 },
  ];
  const n = cab ? 7 : 8;
  const from = -L / 2 + 3.6;
  const step = (x1 - 1.4 - from) / (n - 1);
  for (let i = 0; i < n; i++) out.push({ t: 'w', a: from + i * step - 0.85, b: from + i * step + 0.85, z0: 1.98, z1: 2.84 });
  if (cab) out.push({ t: 'c', a: L / 2 - 4.15, b: L / 2 - 3.5 });
  return out;
};
/** middles of the passenger doors; the driving coach has them all moved back behind the cab */
export function doorMiddles(cab, id) {
  if (!cab) return [1.5, 0.5, -0.5, -1.5].map((k) => k * PITCH);
  return (id === 'bhelac' ? [1.75, -2.75, -7.25] : [6.05, 1.55, -2.95, -7.45]).map((x) => x);
}
/**
 * @param {object} r rake, @param {number} L length of the body, @param {boolean} cab, @param {string} id key of the rake
 * @returns {{t: 'd'|'w'|'c', a: number, b: number, z0?: number, z1?: number}[]} doors, windows and the cab door from the back to the front
 */
export function layoutFor(r, L, cab, id) {
  const sort = (list) => list.sort((p, q) => p.a - q.a);
  if (r.kind === 'loco') return sort(hauled(L));
  if (id === 'vande') return sort(vande(L, cab));
  const bay = BAY[id] || PLAIN;
  const mid = doorMiddles(cab, id);
  const out = mid.map((c, k) => ({ t: 'd', a: c - DOOR / 2, b: c + DOOR / 2, k }));
  const win = (c, w = bay.w) => out.push({ t: 'w', a: c - w / 2, b: c + w / 2, z0: bay.z0, z1: bay.z1 });
  for (let i = 0; i + 1 < mid.length; i++) for (const o of bay.off) win((mid[i] + mid[i + 1]) / 2 + o);
  // the ends beyond the last doors
  const rear = (mid.at(-1) - DOOR / 2 - L / 2) / 2;
  const wide = bay.w > 1;
  if (wide) win(rear, 0.95);
  else for (const o of [-0.37, 0.37]) win(rear + o);
  if (!cab) {
    if (wide) win(-rear, 0.95);
    else for (const o of [-0.37, 0.37]) win(-rear + o);
  } else {
    out.push({ t: 'c', a: L / 2 - 2.16, b: L / 2 - 1.5 });
    if (id === 'bhelac') win(mid[0] + DOOR / 2 + 1.0, 1.1);
    else if (wide) win(7.42, 0.7);
    else win(7.42);
  }
  return sort(out);
}
