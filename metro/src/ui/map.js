// The network drawn where it really lies: every line from its own centre line, with its stops.
const NS = 'http://www.w3.org/2000/svg';
const el = (tag, props = {}, ...kids) => {
  const e = document.createElementNS(NS, tag);
  for (const [k, v] of Object.entries(props)) e.setAttribute(k, v);
  e.append(...kids);
  return e;
};
const W = 1000;
/** where lines run side by side they are drawn a little apart */
const STEP = 120; // metres between points

/** @param {Record<string, object>} lines, @param {{line: (id: string) => void, stop: (id: string, stop: object) => void}} cb */
export class NetMap {
  constructor(lines, cb) {
    this.lines = lines;
    const all = Object.values(lines).flatMap((l) => l.stops.map((q) => l.at(q.s, 1, 0)));
    const [x0, x1] = [Math.min(...all.map((p) => p.x)) - 2200, Math.max(...all.map((p) => p.x)) + 2600];
    const [y0, y1] = [Math.min(...all.map((p) => p.y)) - 1600, Math.max(...all.map((p) => p.y)) + 1800];
    this.k = W / (x1 - x0);
    this.at = (p) => [(p.x - x0) * this.k, (y1 - p.y) * this.k];
    this.el = el('svg', { viewBox: `0 0 ${W} ${((y1 - y0) * this.k).toFixed(0)}`, role: 'group', 'aria-label': 'Map of the metro lines' });
    this.groups = new Map(Object.values(lines).map((l) => [l.id, this.draw(l, cb)]));
    this.el.append(...this.groups.values(), (this.names = el('g', { class: 'names' })));
  }
  draw(line, cb) {
    const n = Math.round(line.length / STEP);
    const pts = Array.from({ length: n + 1 }, (_, i) => this.at(line.at((i / n) * line.length, 1, 0)).map((v) => v.toFixed(1)).join(' ')); // prettier-ignore
    const d = `M${pts.join('L')}`;
    const g = el(
      'g',
      { class: line.estimate ? 'line guess' : 'line', style: `--c:${line.colour}` },
      el('path', { d, class: 'hit' }),
      el('path', { d, class: 'case' }),
      el('path', { d, class: 'way' }),
    );
    for (const q of line.stops) {
      const [cx, cy] = this.at(line.at(q.s, 1, 0));
      const c = el('circle', { cx, cy, r: 4.2 }, el('title', {}, `${q.en}, ${line.name}`));
      c.addEventListener('click', (e) => {
        e.stopPropagation();
        cb.stop(line.id, q);
      });
      g.append(c);
    }
    g.addEventListener('click', () => cb.line(line.id));
    return g;
  }
  /** brings a line to the front and names its ends, the start and the changes */
  choose(id, start, dir) {
    for (const [k, g] of this.groups) g.classList.toggle('on', k === id);
    this.el.insertBefore(this.groups.get(id), this.names);
    this.el.classList.add('picked');
    const line = this.lines[id];
    const end = dir > 0 ? line.stops.at(-1) : line.stops[0];
    this.names.replaceChildren(...[start, end].filter((q, i, a) => a.indexOf(q) === i).flatMap((q) => this.label(line, q, q === start)));
  }
  label(line, q, start) {
    const [x, y] = this.at(line.at(q.s, 1, 0));
    const right = x < W * 0.7;
    const t = el('text', { x: x + (right ? 13 : -13), y: y + 6, 'text-anchor': right ? 'start' : 'end' }, q.en);
    return [el('circle', { cx: x, cy: y, r: start ? 9 : 6, class: start ? 'from' : 'to', style: `--c:${line.colour}` }), t];
  }
}
