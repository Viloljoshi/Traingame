/** Lines running alongside a point, with signed offset to the right of the first line's direction */
export function alongside(lines, line, s, reach = 60) {
  const a = line.at(s, {});
  const out = [{ line, off: 0, s, z: a.z }];
  for (const l of lines) {
    if (l === line || l === line.twin || (l.loop && l.dir < 0) || l.yard) continue;
    const q = l.project(a.x, a.y);
    if (q.d > reach || q.s < 5 || q.s > l.len - 5) continue;
    const b = l.at(q.s, {});
    out.push({ line: l, off: (b.x - a.x) * a.ty - (b.y - a.y) * a.tx, s: q.s, z: b.z });
  }
  return out.sort((x, y) => x.off - y.off);
}
