// OSM bridge/tunnel tags are patchy: one track of four may be tagged and the rest not. Vote across parallel tracks.
// Mutates the freshly built net object before it is written.
export function fixFlags(net) {
  const L = Object.values(net.lines),
    F = L.map((l) => [...l.fl].map(Number));
  const at = (l, i) => [l.pts[i * 3] / 100, l.pts[i * 3 + 1] / 100];
  const near = (l, x, y) => {
    let b = 1e9,
      bi = -1;
    for (let i = 0; i < l.n; i += 4) {
      const [a, c] = at(l, i),
        d = Math.hypot(a - x, c - y);
      if (d < b) {
        b = d;
        bi = i;
      }
    }
    for (let i = Math.max(0, bi - 4); i < Math.min(l.n, bi + 5); i++) {
      const [a, c] = at(l, i),
        d = Math.hypot(a - x, c - y);
      if (d < b) {
        b = d;
        bi = i;
      }
    }
    return b < 26 ? bi : -1;
  };
  const out = F.map((f) => f.slice());
  L.forEach((l, k) => {
    for (let i = 0; i < l.n; i++) {
      const [x, y] = at(l, i),
        votes = [F[k][i]];
      if (!F[k][i] && !(i % 1 === 0 && F.some((f, q) => q !== k && L[q].sys === l.sys))) continue;
      L.forEach((m, q) => {
        if (q !== k && m.sys === l.sys) {
          const j = near(m, x, y);
          if (j >= 0) votes.push(Math.max(F[q][j], F[q][Math.max(0, j - 1)], F[q][Math.min(m.n - 1, j + 1)]));
        }
      });
      const b = votes.filter((v) => v === 1).length,
        t = votes.filter((v) => v === 2).length;
      out[k][i] = t * 2 > votes.length ? 2 : b * 2 > votes.length || (b * 2 === votes.length && votes.length > 1 && F[k][i] === 1) ? 1 : 0;
    }
  });
  L.forEach((l, k) => {
    const f = out[k];
    for (let i = 0; i < l.n;) {
      let j = i;
      while (j < l.n && f[j] === f[i]) j++;
      if (f[i] && j - i < 2) for (let q = i; q < j; q++) f[q] = 0;
      if (f[i] === 1 && (j - i) * 20 > 1700) for (let q = i; q < j; q++) f[q] = 0;
      i = j;
    }
    l.fl = f.join('');
  });
  return net;
}
