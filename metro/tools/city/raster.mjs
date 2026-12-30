// What is taken: a map of 2 m squares over the whole city. 0 is free, any other number says by what.
/** squares are kept in pages, made when first written to */
export class Raster {
  constructor() {
    this.m = new Map();
  }
  page(i, j, make) {
    const k = i * 100003 + j;
    let p = this.m.get(k);
    if (!p && make) this.m.set(k, (p = new Uint8Array(65536)));
    return p;
  }
  get(x, y) {
    const u = Math.floor(x / 2),
      v = Math.floor(y / 2),
      p = this.page(u >> 8, v >> 8);
    return p ? p[(v & 255) * 256 + (u & 255)] : 0;
  }
  set(x, y, k = 1) {
    const u = Math.floor(x / 2),
      v = Math.floor(y / 2);
    if (this.keep && this.get(x, y)) return;
    this.page(u >> 8, v >> 8, true)[(v & 255) * 256 + (u & 255)] = k;
  }
  disc(x, y, r, k = 1) {
    for (let a = -r; a <= r; a += 1.6) for (let b = -r; b <= r; b += 1.6) if (a * a + b * b <= r * r) this.set(x + a, y + b, k);
  }
  path(P, r, k = 1) {
    for (let i = 1; i < P.length; i++) {
      const [a, b] = [P[i - 1], P[i]],
        L = Math.hypot(b[0] - a[0], b[1] - a[1]),
        n = Math.max(1, Math.ceil(L / 2.5));
      for (let q = 0; q <= n; q++) this.disc(a[0] + ((b[0] - a[0]) * q) / n, a[1] + ((b[1] - a[1]) * q) / n, r, k);
    }
  }
  poly(P, k = 1) {
    let a = 1e9,
      b = 1e9,
      c = -1e9,
      d = -1e9;
    for (const p of P) {
      a = Math.min(a, p[0]);
      b = Math.min(b, p[1]);
      c = Math.max(c, p[0]);
      d = Math.max(d, p[1]);
    }
    if (c - a > 3000 || d - b > 3000) {
      for (let i = 0; i < P.length; i++) this.path([P[i], P[(i + 1) % P.length]], 3, k);
    }
    for (let y = Math.floor(b / 2) * 2 + 1; y <= d; y += 2) {
      const X = [];
      for (let i = 0, j = P.length - 1; i < P.length; j = i++)
        if (P[i][1] > y !== P[j][1] > y) X.push(((P[j][0] - P[i][0]) * (y - P[i][1])) / (P[j][1] - P[i][1]) + P[i][0]);
      X.sort((p, q) => p - q);
      for (let i = 0; i + 1 < X.length; i += 2) for (let x = X[i]; x <= X[i + 1]; x += 1.9) this.set(x, y, k);
    }
    for (let i = 0; i < P.length; i++) this.path([P[i], P[(i + 1) % P.length]], 1, k);
  }
  /** the same, but leaves alone what is taken already */
  under(P, k = 1) {
    this.keep = true;
    this.poly(P, k);
    this.keep = false;
  }
  /** is an oriented rectangle clear? */
  rect(x, y, w, d, c, s, pad = 0.4) {
    const W = w / 2 + pad,
      D = d / 2 + pad,
      nx = Math.max(1, Math.ceil((2 * W) / 2)),
      ny = Math.max(1, Math.ceil((2 * D) / 2));
    for (let i = 0; i <= nx; i++)
      for (let j = 0; j <= ny; j++) {
        const a = -W + (2 * W * i) / nx,
          b = -D + (2 * D * j) / ny;
        if (this.get(x + a * c - b * s, y + a * s + b * c)) return false;
      }
    return true;
  }
  fill(x, y, w, d, c, s) {
    for (let a = -w / 2; a <= w / 2; a += 1.4) for (let b = -d / 2; b <= d / 2; b += 1.4) this.set(x + a * c - b * s, y + a * s + b * c, 2);
  }
}
