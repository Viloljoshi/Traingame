/** h('div.cls#id', {onclick}, ...children); text children are always inserted as text, never as HTML */
export function h(sel, props = {}, ...kids) {
  const [, tag, rest] = sel.match(/^([a-z0-9]+)(.*)$/),
    e = document.createElement(tag);
  for (const m of rest.matchAll(/([.#])([\w-]+)/g)) m[1] === '.' ? e.classList.add(m[2]) : (e.id = m[2]);
  for (const [k, v] of Object.entries(props))
    k.startsWith('on')
      ? e.addEventListener(k.slice(2), v)
      : k === 'style'
        ? Object.entries(v).forEach(([p, q]) => (p.startsWith('--') ? e.style.setProperty(p, q) : (e.style[p] = q)))
        : v !== null && v !== false && v !== undefined && e.setAttribute(k, v === true ? '' : v);
  for (const c of kids.flat(3)) if (c !== null && c !== undefined && c !== false) e.append(c);
  return e;
}
export const hm = (min) => {
  const m = ((Math.floor(min) % 1440) + 1440) % 1440;
  return `${String((m / 60) | 0).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`;
};
