// Line icons for the console, drawn on a 24 by 24 grid.
const NS = 'http://www.w3.org/2000/svg';
const PATHS = {
  horn: 'M3 10v4h3l9 4V6l-9 4zM18 9.5a4 4 0 0 1 0 5M20.5 7a8 8 0 0 1 0 10',
  emergency: 'M12 3 2.5 20h19zM12 9.5v5M12 17.2v.3',
  doors: 'M4 3h16v18H4zM12 3v18M9 10v4M15 10v4',
  camera: 'M3 7h4l2-3h6l2 3h4v13H3zM12 16.8a3.8 3.8 0 1 0 0-7.6 3.8 3.8 0 0 0 0 7.6',
  auto: 'M12 20.5a8.5 8.5 0 1 0 0-17 8.5 8.5 0 0 0 0 17M10 8.5v7l5.5-3.5z',
  stops: 'M6 4v16M6 6h.1M6 12h.1M6 18h.1M10 6h10M10 12h8M10 18h10',
  time: 'M4 6l7 6-7 6zM13 6l7 6-7 6z',
  help: 'M9 9a3 3 0 1 1 4.2 2.8c-.8.4-1.2 1-1.2 2.2M12 17.5v.3M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18',
  pause: 'M8 5v14M16 5v14',
  turn: 'M5 8h11a4 4 0 0 1 0 8H8M8 5 5 8l3 3M11 13l-3 3 3 3',
};
/** @param {keyof PATHS} name @returns {SVGSVGElement} */
export function icon(name) {
  const svg = document.createElementNS(NS, 'svg');
  svg.setAttribute('viewBox', '0 0 24 24');
  svg.setAttribute('aria-hidden', 'true');
  const path = document.createElementNS(NS, 'path');
  path.setAttribute('d', PATHS[name]);
  svg.append(path);
  return svg;
}
