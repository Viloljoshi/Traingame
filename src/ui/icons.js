// Line icons for the driving bar, drawn on a 24 by 24 grid.
const NS = 'http://www.w3.org/2000/svg';
const PATHS = {
  horn: 'M3 10v4h3l9 4V6l-9 4zM18 9.5a4 4 0 0 1 0 5M20.5 7a8 8 0 0 1 0 10',
  emergency: 'M12 3 2.5 20h19zM12 9.5v5M12 17.2v.3',
  doors: 'M4 3h16v18H4zM12 3v18M9 10v4M15 10v4',
  lights: 'M10 6a6 6 0 0 0 0 12h1V6zM14 8l7-2M14 12h7M14 16l7 2',
  wipers: 'M3 17a11 11 0 0 1 18 0M12 18 7.5 8.5M12 18.5v.5',
  bell: 'M6 17V11a6 6 0 0 1 12 0v6l1.5 1.5h-15zM10.5 21h3',
  camera: 'M3 7h4l2-3h6l2 3h4v13H3zM12 16.8a3.8 3.8 0 1 0 0-7.6 3.8 3.8 0 0 0 0 7.6',
  autopilot: 'M12 20.5a8.5 8.5 0 1 0 0-17 8.5 8.5 0 0 0 0 17M10 8.5v7l5.5-3.5z',
  stops: 'M6 4v16M6 6h.1M6 12h.1M6 18h.1M10 6h10M10 12h8M10 18h10',
  map: 'M3 7h18M3 12h18M3 17h18M6 7h4M12 12h5M7 17h4',
  pause: 'M8 5v14M16 5v14',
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
