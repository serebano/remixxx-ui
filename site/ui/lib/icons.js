// Remixxx UI · line icons, 24 units for 16 pt, 0.75 lattice. Paths are private to this module.
const box = (x, y, w, h, r = 3) => `M${x + r} ${y}h${w - 2 * r}q${r} 0 ${r} ${r}v${h - 2 * r}q0 ${r}-${r} ${r}h${2 * r - w}q-${r} 0-${r}-${r}v${2 * r - h}q0-${r} ${r}-${r}Z`;
const ring = (x, y, r) => `M${x - r} ${y}a${r} ${r} 0 1 0 ${2 * r} 0a${r} ${r} 0 1 0 ${-2 * r} 0Z`;
const dots = (...points) => points.map(([x, y]) => ring(x, y, .75)).join('');
const frame = box(3, 3.75, 18, 16.5, 3.75);
const circle = ring(12, 12, 8.25);
// The panels of a title bar are lower than the frame: 26 x 22 device pixels, as captured on both sides.
const low = box(3, 4.5, 18, 15, 3.75);
const sheet = 'M14.2 3H7.35q-3 0-3 3v12q0 3 3 3h9.3q3 0 3-3V8.25L14.2 3Zm0 .75v2.5q0 2 2 2h2.7';
const shield = 'M12 2.25q3.75 2.25 8.25 2.7v6.3c0 4.95-3.75 8.25-8.25 10.5-4.5-2.25-8.25-5.55-8.25-10.5v-6.3Q8.25 4.5 12 2.25Z';
const hooks = 'M10.5 7.5 12 6a4.24 4.24 0 0 1 6 6l-1.5 1.5m-3 3L12 18a4.24 4.24 0 0 1-6-6l1.5-1.5';

const paths = {
  panelLeft: low + 'M9 5.25v13.5',
  panelRight: low + 'M15 5.25v13.5',
  search: ring(10.5, 10.5, 6.75) + 'M15.3 15.3l4.95 4.95',
  plus: 'M12 3.75v16.5M3.75 12h16.5',
  minus: 'M6.75 12h10.5',
  check: 'M4.65 13.1l4.4 5.8L19.35 4.9',
  chevronDown: 'M6.75 9.75 12 15l5.25-5.25',
  chevronUp: 'M6.75 14.25 12 9l5.25 5.25',
  chevronRight: 'M9 6l6 6-6 6',
  chevronLeft: 'M15 6l-6 6 6 6',
  close: 'M5.25 5.25l13.5 13.5m0-13.5-13.5 13.5',
  more: dots([5.25,12], [12,12], [18.75,12]),
  sun: ring(12, 12, 4.5) + 'M12 2.25v1.5m0 16.5v1.5M2.25 12h1.5m16.5 0h1.5M5.1 5.1l1.05 1.05m11.7 11.7 1.05 1.05m-13.8 0 1.05-1.05m11.7-11.7 1.05-1.05',
  moon: 'M19.5 14.25A8.25 8.25 0 1 1 9.75 4.5a7.5 7.5 0 0 0 9.75 9.75Z',
  monitor: box(3.75, 4.5, 16.5, 12, 2.25) + 'M12 16.5v3m-3.75 0h7.5',
  laptop: 'M3.75 15.75v-9q0-2.25 2.25-2.25h12q2.25 0 2.25 2.25v9m-18.75 0h21V18q0 2.25-2.25 2.25H3.75Q1.5 20.25 1.5 18Z',
  cloud: 'M6.75 18a4.5 4.5 0 0 1-.55-8.97 6 6 0 0 1 11.7.9 4.1 4.1 0 0 1-.65 8.07Z',
  copy: box(3.75, 8.25, 12.75, 12.75) + 'M8.25 8.25v-1.5q0-3 3-3H18q3 0 3 3v6.75q0 3-3 3h-1.5',
  download: 'M12 3.75v10.5m-4.5-4.5 4.5 4.5 4.5-4.5M3.75 14.25v3q0 3 3 3h10.5q3 0 3-3v-3',
  code: 'M8.25 7.5 3 12l5.25 4.5m7.5-9L21 12l-5.25 4.5M13.5 5.25l-3 13.5',
  sliders: 'M4.5 7h6.75m6 0h2.25M4.5 17h2.25m6 0h6.75' + ring(14.25, 7, 3) + ring(9.75, 17, 3),
  ruler: 'M3.75 15 15 3.75q.75-.75 2.25 0l3 3q.75 1.5 0 2.25L9 20.25q-.75 .75-2.25 0l-3-3q-.75-1.5 0-2.25Zm3-3 1.5 1.5m1.5-3.75L12 12m0-5.25 1.5 1.5',
  type: 'M4.5 18.75l5.25-13.5 6 13.5M6 13.5h7.5m0-8.25h6.75m-3 .75v6.75',
  palette: 'M12 3.75c4.5 0 8.25 3 8.25 7.5 0 3-.75 3.75-3.75 3.75H15c-1.5 0-2.25 1.5-1.5 2.25 .75 2.25 0 3-1.5 3-4.5 0-8.25-3.75-8.25-8.25S7.5 3.75 12 3.75Z' + dots([7.5,12.75], [9,9], [12.75,7.5], [16.5,10.5]),
  grid: box(3.75, 3.75, 6, 6, 1.5) + box(14.25, 3.75, 6, 6, 1.5) + box(3.75, 14.25, 6, 6, 1.5) + box(14.25, 14.25, 6, 6, 1.5),
  layers: 'M3.75 8.25 12 3.75l8.25 4.5L12 12 3.75 8.25Zm0 3.75L12 16.5l8.25-4.5M3.75 15.75l8.25 4.5 8.25-4.5',
  layout: frame + 'M3 9.75h18m-11.25 0v10.5',
  sidebar: frame + 'M10.5 4.5v15M6 8.25h1.5M6 12h1.5M6 15.75h1.5',
  message: 'M7.5 4.5h9q3.75 0 3.75 3.75v5.25q0 3.75-3.75 3.75H9.75L4.5 20.25l.6-3.6q-1.35-1.05-1.35-3.15V8.25q0-3.75 3.75-3.75Z',
  pencil: 'M5.25 14.7 15.9 4.05a2.33 2.33 0 0 1 3.3 0l.75.75a2.33 2.33 0 0 1 0 3.3L9.3 18.75l-5.55 1.5ZM13.9 6.05l4.05 4.05',
  edit: 'M10.5 5.25h-3q-3.75 0-3.75 3.75v7.5q0 3.75 3.75 3.75H15q3.75 0 3.75-3.75v-3m-9 .75.75-3 6.9-6.9a1.6 1.6 0 0 1 2.25 2.25l-6.9 6.9Z',
  folder: 'M3 8.25v-1.5q0-3 3-3h2.6q1.2 0 2 .9l1 1.2q.8.9 2 .9H18q3 0 3 3v7.5q0 3-3 3H6q-3 0-3-3Zm0 2.25h18',
  folderOpen: 'M3 16.5v-9q0-2.25 3-2.25h3.75l1.5 2.25h5.25q1.5 0 1.5 .75M3 16.5 5.25 12Q6 10.5 7.5 10.5h12q2.25 0 1.5 2.25l-2.25 4.5q-.75 1.5-2.25 1.5H5.25Q3 18.75 3 16.5Z',
  folders: 'M2.25 9.75q0-2.25 2.25-2.25h2.1q.9 0 1.5.7l.5.6q.6.7 1.5.7h4.4q2.25 0 2.25 2.25v6q0 2.25-2.25 2.25h-10q-2.25 0-2.25-2.25ZM6.75 7.5v-.75Q6.75 4.5 9 4.5h1.6q.9 0 1.5.7l.5.6q.6.7 1.5.7h4.65Q21 6.5 21 8.75V14q0 2.25-2.25 2.25h-2',
  fileSearch: 'M11.25 20.25h-4.5q-3 0-3-3V6q0-3 3-3h6.75l5.25 5.25v3M13.5 3v3q0 2.25 2.25 2.25h3' + ring(15.75, 16.5, 3) + 'M18 18.75l2.25 2.25',
  paperclip: 'M18 7.5V15a6 6 0 0 1-12 0V6.75a4.125 4.125 0 0 1 8.25 0V15a2.25 2.25 0 0 1-4.5 0V8.25',
  mic: 'M9 5.25a3 3 0 0 1 6 0v6a3 3 0 0 1-6 0Zm-4.5 6a7.5 7.5 0 0 0 15 0m-7.5 7.5v3',
  arrowUp: 'M12 20.25V3.75M5.25 10.5 12 3.75l6.75 6.75',
  arrowRight: 'M3.75 12h16.5M13.5 5.25 20.25 12l-6.75 6.75',
  arrowDown: 'M12 3.75v16.5M5.25 13.5 12 20.25l6.75-6.75',
  undo: 'M9 5.25l-4.5 4.5L9 15M4.5 9.75h11.25a4.5 4.5 0 0 1 0 9H12',
  reset: 'M4.5 5.25V9.75H9M5.1 9.75A7.5 7.5 0 1 1 4.6 13.5',
  redo: 'M15 5.25l5.25 4.5L15 15m5.25-5.25h-12a4.5 4.5 0 0 0 0 9H12',
  file: sheet + 'M9 12.75h6m-6 3.75h3.75',
  braces: 'M9.25 4.5H8.5A2.75 2.75 0 0 0 5.75 7.25V9.5A2.5 2.5 0 0 1 3.25 12a2.5 2.5 0 0 1 2.5 2.5v2.25A2.75 2.75 0 0 0 8.5 19.5h.75m5.5-15h.75a2.75 2.75 0 0 1 2.75 2.75V9.5a2.5 2.5 0 0 0 2.5 2.5 2.5 2.5 0 0 0-2.5 2.5v2.25a2.75 2.75 0 0 1-2.75 2.75h-.75',
  filePlain: 'M14.2 3.75H7.9Q4.5 3.75 4.5 7.15V17.6Q4.5 21 7.9 21h8.2q3.4 0 3.4-3.4V9q0-.6-.45-1.05l-3.8-3.75Q14.8 3.75 14.2 3.75Zm.2.2v3.3q0 2 2 2h2.9',
  fileTile: 'M6.25 3h10q4 0 4 4v10.75q0 4-4 4h-10q-4 0-4-4V7q0-4 4-4ZM9.6 8.6 5.9 12.4l3.7 3.8 1.1-1.1-2.6-2.7 2.6-2.7Zm3.3 0-1.1 1.1 2.6 2.7-2.6 2.7 1.1 1.1 3.7-3.8Z',
  dollar: 'M12 3.5v2.4m0 12.7V21m4.4-12.6C15.9 6.8 14.3 5.9 12.1 5.9 9.6 5.9 7.8 7.1 7.8 9c0 4.2 8.8 2.2 8.8 6.6 0 2-1.9 3.2-4.5 3.2-2.4 0-4.1-1-4.6-2.8',
  fileCode: sheet + 'M10.5 12l-2.25 2.25 2.25 2.25m3-4.5 2.25 2.25-2.25 2.25',
  target: 'M12.5 3.02A9 9 0 1 0 20.98 11.5M12 7.5a4.5 4.5 0 1 0 4.5 4.5M12 12l5-5m0 0V4.2L19.6 1.9V4.6H22.2L19.9 7H17',
  terminal: frame + 'M6.75 9l3 3-3 3m5.25 0h4.5',
  gitBranch: ring(6.75, 18, 2.25) + ring(17.25, 6, 2.25) + 'M6.75 15.75v-12m10.5 4.5c0 3.75-1.5 4.5-4.5 4.5q-6 0-6 3',
  changes: box(3.85, 3.85, 16.3, 16.3) + 'M12 7.4v5.2M9.4 10h5.2M9.4 15.9h5.2',
  diff: 'M4.5 8.25H12M8.25 4.5V12M12 16.5h8.25M4.5 20.25 20.25 4.5',
  settings: 'M9.7 4.1a2.5 2.5 0 0 1 4.6 0a3.2 3.2 0 0 0 3.4 2a2.5 2.5 0 0 1 2.3 3.9a3.2 3.2 0 0 0 0 4a2.5 2.5 0 0 1-2.3 3.9a3.2 3.2 0 0 0-3.4 2a2.5 2.5 0 0 1-4.6 0a3.2 3.2 0 0 0-3.4-2a2.5 2.5 0 0 1-2.3-3.9a3.2 3.2 0 0 0 0-4a2.5 2.5 0 0 1 2.3-3.9a3.2 3.2 0 0 0 3.4-2Z' + ring(12, 12, 3),
  moreVertical: dots([12,5.25], [12,12], [12,18.75]),
  external: 'M10.5 5.25h-3q-3 0-3 3v8.25q0 3 3 3h8.25q3 0 3-3v-3m-5.25-9h6v6m0-6-9 9',
  eye: 'M3 12c4.5-8.25 13.5-8.25 18 0-4.5 8.25-13.5 8.25-18 0Z' + ring(12.375, 12, 2.625),
  keyboard: frame + 'M7.5 15.75h9m-9.75-7.5h0m3.5 0h0m3.5 0h0m3.5 0h0M6.75 12h0m3.5 0h0m3.5 0h0m3.5 0h0',
  pointer: 'M5.25 5.25l13.5 4.5-6 3-3 6Z',
  toggle: 'M8.25 6.75h7.5a5.25 5.25 0 0 1 0 10.5h-7.5a5.25 5.25 0 0 1 0-10.5Z' + ring(15.75, 12, 2.25),
  bell: 'M6 9a6 6 0 0 1 12 0v1.5q0 4 1.8 5.6 1 1.9-.9 1.9H5.1q-1.9 0-.9-1.9Q6 14.5 6 10.5Zm3.75 9q2.25 4.5 4.5 0',
  info: circle + 'M10.5 11.25H12v5.25m-1.5 0h3m-1.5-9h0',
  circleAlert: circle + 'M12 7.5v5.25m0 3v.75',
  alert: 'M10.5 6q1.5-3.75 3 0l6.75 11.25q1.5 2.25-1.5 2.25H5.25q-3 0-1.5-2.25ZM12 9.75v3m0 3v.75',
  circleCheck: circle + 'M8.25 12.375l2.625 2.625L15.75 9.75',
  loader: 'M20.25 12A8.25 8.25 0 1 1 12 3.75',
  send: 'M3.75 10.5l16.5-6.75-6.75 16.5-2.25-7.5-7.5-2.25Zm7.5 2.25 9-8.25',
  trash: 'M3.75 6.75h16.5m-15 0L6 19.5q.75 2.25 3 2.25h6q2.25 0 3-2.25l.75-12.75m-10.5 0V4.5Q8.25 3 9.75 3h4.5q1.5 0 1.5 1.5v2.25M10.5 10.5V18m3-7.5V18',
  lock: 'M7.5 10.5h9q3 0 3 3V18q0 3-3 3h-9q-3 0-3-3v-4.5q0-3 3-3Zm.75 0v-3a3.75 3.75 0 0 1 7.5 0v3M12 14.25v3',
  shield,
  shieldAlert: shield + 'M12 7.5v5.25m0 3.75h0',
  globe: circle + 'M3.75 12h16.5M12 3.75c-4.5 3.75-4.5 12.75 0 16.5 4.5-3.75 4.5-12.75 0-16.5Z',
  expand: 'M4.5 9.75V4.5h5.25M15 4.5h5.25v5.25m0 5.25v5.25H15m-5.25 0H4.5V15',
  shrink: 'M4.5 9.75h5.25V4.5M15 4.5v5.25h5.25m0 5.25H15v5.25m-5.25 0V15H4.5',
  hexagonDot: 'M12 2.7 20.1 7.35v9.3L12 21.3 3.9 16.65v-9.3Z' + ring(12, 12, 1.95),
  diamondDot: 'M12 2.7 21.3 12 12 21.3 2.7 12Z' + ring(12, 12, 1.95),
  box: 'M4.5 7.5 12 3.75l7.5 3.75v9L12 20.25 4.5 16.5Zm.75 0L12 12l6.75-4.5M12 12v8.25',
  components: 'm12 3 3 3-3 3-3-3ZM3 12l3-3 3 3-3 3Zm12 0 3-3 3 3-3 3Zm-3 3 3 3-3 3-3-3Z',
  clock: circle + 'M12 7.5V12l-2.25 3',
  command: 'M9 9H6.75A2.25 2.25 0 1 1 9 6.75v10.5A2.25 2.25 0 1 1 6.75 15h10.5A2.25 2.25 0 1 1 15 17.25V6.75A2.25 2.25 0 1 1 17.25 9Z',
  link: hooks + 'M9.75 14.25l4.5-4.5',
  refresh: 'M3.13 10.5a9 9 0 0 1 16.66-3m.46-4.5v4.9h-4.9m5.52 5.6a9 9 0 0 1-16.66 3m-.46 4.5v-4.9h4.9',
  filter: 'M3 6h18M6 12h12m-9 6h6',
  wrench: 'M13.5 4.5A5.625 5.625 0 0 0 9.75 12L4.5 16.5a1.875 1.875 0 1 0 3 3L12 15a5.625 5.625 0 0 0 7.5-4.5L15 12l-3-3Z',
  sparkles: 'M10.5 6c.75 5.25 2.25 6.75 7.5 7.5-5.25.75-6.75 2.25-7.5 7.5-.75-5.25-2.25-6.75-7.5-7.5 5.25-.75 6.75-2.25 7.5-7.5ZM18 3.75v4.5M15.75 6h4.5',
  play: 'M7.5 6q0-2.25 1.5-1.5l10.5 6.75q1.5 .75 0 1.5L9 19.5q-1.5 .75-1.5-1.5Z',
  image: frame + 'M3.75 17.25l4.5-4.5 3 3 4.5-4.5 4.5 4.5' + ring(8.25, 8.25, 1.5),
  images: 'M3 12.1q-.3-3 2.7-3.3l6.6-.7q3-.3 3.3 2.7l.6 6.6q.3 3-2.7 3.3l-6.6.7q-3 .3-3.3-2.7ZM9 8.45l.3-3q.3-3 3.3-2.75l6.6.7q3 .3 2.7 3.3l-.7 6.6q-.3 3-3.3 2.8h-1.8M3.6 18.2l1.7-2q1.6-1.9 3.6-.4l5.7 4.4' + dots([11.4, 12]),
  condense: 'M3.75 5.25V16.5q0 3.75 3.75 3.75h3.75M20.25 18.75V7.5q0-3.75-3.75-3.75h-3.75M8.25 9.75h7.5m-7.5 4.5h5.25' + dots([3.75, 4.5], [20.25, 19.5]),
  checklist: ring(6, 7, 3) + ring(6, 17, 3) + 'M12.75 7H21m-8.25 10H21',
  route: ring(5.5, 17.75, 3.375) + ring(18.5, 6.25, 3.375) + 'M8.9 17.75h3.4c3 0 4-2.4 2-4.2l-4.6-3.8c-2-1.7-1-3.5 1.6-3.5h3.8',
  corners: 'M12.25 7H17v4.75M7 12.25V17h4.75',
  list: 'M8.25 6H21M8.25 12H21M8.25 18H21' + dots([3.75,6], [3.75,12], [3.75,18]),
  text: 'M3 6h18M3 12h18M3 18h12',
  wrap: 'M20.25 5.25v13.5M3.75 9h9a3.375 3.375 0 0 1 0 6.75H6M8.625 13.125 6 15.75l2.625 2.625',
  cursor: 'M8.25 4.5q3.75 0 3.75 3v9q0 3.75-3.75 3.75M15.75 4.5Q12 4.5 12 7.5m0 9q0 3.75 3.75 3.75M9.75 12h4.5',
  history: 'M3.75 5.25v4.5h4.5m-3.75 0a8.25 8.25 0 1 1 .75 6.75M12 7.5v5.25l3 1.5',
  stop: box(4.5, 4.5, 15, 15),
  activity: 'M3 12h4.5l3-8.25 3.75 16.5L16.5 12H21',
  cpu: box(6, 6, 12, 12, .75) + 'M9.75 9.75H15V15H9.75Zm0-6.75v3M15 3v3M9.75 18v3M15 18v3M3 9.75h3M3 15h3M18 9.75h3M18 15h3',
  database: 'M4.5 6.75a7.5 3 0 1 0 15 0 7.5 3 0 1 0-15 0Zm0 0v10.5a7.5 3 0 0 0 15 0V6.75M4.5 12a7.5 3 0 0 0 15 0',
  server: 'M6 4.5h12q2.25 0 2.25 1.5v2.25q0 2.25-2.25 2.25H6q-1.5 0-1.5-2.25V6q0-1.5 1.5-1.5Zm0 9h12q2.25 0 2.25 2.25V18q0 2.25-2.25 2.25H6q-1.5 0-1.5-2.25v-2.25q0-2.25 1.5-2.25Zm1.5-6h.75m-.75 9h.75',
  table: 'M6 5.25h12q2.25 0 2.25 1.5v10.5q0 1.5-2.25 1.5H6q-1.5 0-1.5-1.5V6.75q0-1.5 1.5-1.5ZM4.5 9.75h15.75M4.5 14.25h15.75M10.5 9.75v9',
  chart: 'M4.5 5.25v13.5h15.75M7.5 15l3.75-5.25L15 12l5.25-6.75',
  user: ring(12, 7.5, 3.75) + 'M4.5 20.25a7.5 6.75 0 0 1 15 0',
  users: 'M3 18.75a6 5.25 0 0 1 12.75 0' + ring(9.375, 7.5, 3.375) + 'M15.75 5.25a2.625 2.625 0 0 1 0 5.25m.75 3Q21 15 21 18.75',
  inbox: 'M3.75 13.5 6 6h12l2.25 7.5v5.25H3.75Zm.75 0h3.75l1.5 2.25h4.5l1.5-2.25h4.5',
  archive: box(3, 3.75, 18, 4.5, 1.5) + 'M4.5 8.25v9q0 3 3 3h9q3 0 3-3v-9m-9.75 4.5h4.5',
  upload: 'M12 14.25V3.75m-4.5 4.5 4.5-4.5 4.5 4.5m-12.75 6v3q0 3 3 3h10.5q3 0 3-3v-3',
  pause: 'M6.75 5.25h3.75v13.5H6.75Zm6.75 0h3.75v13.5H13.5Z',
  pin: 'M13.5 3.75l6.75 6.75-1.5 1.5-1.5-.75-3 3q.75 3-.75 4.5L6 11.25q1.5-1.5 4.5-.75l3-3-.75-1.5ZM9.75 15 3 21.75',
  package: 'M4.5 7.5 12 3l8.25 4.5v9L12 21l-7.5-4.5Zm0 0L12 12l8.25-4.5M12 12v9M8.25 5.25l7.5 4.5v3',
  branchMerge: ring(6.75, 6, 2.25) + ring(6.75, 18, 2.25) + 'M6.75 8.25v7.5m10.5-10.5V7.5q0 5.25-6 5.25h-4.5m6.75-4.5 3.75-3 3.75 3',
  calendar: 'M6 6h12q2.25 0 2.25 1.5V18q0 2.25-2.25 2.25H6q-1.5 0-1.5-2.25V7.5Q4.5 6 6 6ZM8.25 4.5v3m7.5-3v3M4.5 10.5h15.75M7.5 13.5h2.25m2.25 0h1.5m-6 3h2.25',
  bookmark: 'M7.5 3.75h9q3 0 3 3v13.5q-3.75-3.75-7.5-3.75t-7.5 3.75V6.75q0-3 3-3Z',
  tag: 'M4.5 4.5h6.75l9 8.25-7.5 7.5-8.25-9Zm3 3h0',
  eyeOff: 'M4.5 4.5l15.75 15.75M9.75 6C14.25 5.25 18 7.5 21 12q-1.5 2.25-3 3.75M7.5 7.5Q4.5 9 3 12c3 5.25 8.25 7.5 12.75 5.25M10.5 10.5a2.625 2.625 0 0 0 3 3',
  star: 'M12 3.75 15 9l6 .75-4.5 4.5 .75 6-5.25-3-5.25 3 .75-6L3 9.75 9 9Z',
  unlink: hooks + 'M3.75 3.75l16.5 16.5',
  heart: 'M12 20.25C9.75 18 3 13.5 3 9c0-4.5 6-6 9-2.25C15 3 21 4.5 21 9c0 4.5-6 9-9 11.25Z',
  thumbUp: 'M7.5 10.5h-3v9.75h3V10.5L11.25 6 12 3q3.75 0 1.5 6.75H18q3 0 2.25 3L18 18q0 2.25-2.25 2.25H7.5',
  thumbDown: 'M7.5 13.5h-3v-9h3v9l3.75 4.5 .75 3q3.75 0 1.5-6H18q3 0 2.25-3.75L18 6q0-1.5-2.25-1.5H7.5',
  signOut: 'M10.5 4.5H6A1.875 1.875 0 0 0 4.5 6v12A1.875 1.875 0 0 0 6 20.25h4.5m0-8.25h9.75m-4.5-4.5 4.5 4.5-4.5 4.5',
  robot: 'M12 3v3M7.5 6h9a3 3 0 0 1 3 3v7.5a3 3 0 0 1-3 3h-9a3 3 0 0 1-3-3V9a3 3 0 0 1 3-3ZM9 11.25v2.25m6-2.25v2.25m-12.75-2.25v3m19.5-3v3',
  share: ring(7.125, 12, 2.625) + ring(17.625, 6, 2.625) + ring(17.625, 18, 2.625) + 'M9 10.5l6-3m-6 6 6 3',
  smartphone: box(6.75, 3.75, 10.5, 16.5, 1.5) + 'M11.25 17.25h1.5',
  tablet: box(5.25, 3.75, 13.5, 16.5, 1.5) + 'M11.25 17.25h1.5',
  chevronsUpDown: 'M7.5 9.75l4.5-4.5 4.5 4.5M7.5 15l4.5 3.75L16.5 15',
  menu: 'M3 6h18M3 12h18M3 18h18',
  network: 'M9.75 4.5H15v3.75H9.75ZM4.5 15.75h5.25v4.5H4.5Zm10.5 0h5.25v4.5H15Zm-3-7.5V12M6.75 15.75V12h10.5v3.75',
  repeat: 'M15.75 4.5 18 6.75l-2.25 3m-10.5 3V10.5a3.375 3.375 0 0 1 3-3.75H18M8.25 20.25l-2.25-3L8.25 15m10.5-3.75v2.25a3.375 3.375 0 0 1-3 3.75H6',
  lightning: 'M13.5 3 5.25 13.5h6L10.5 21l8.25-10.5h-6Z',
  pieChart: 'M10.5 4.5a7.875 7.875 0 1 0 9.75 9H10.5Zm3-1.5v7.5H21A7.875 7.875 0 0 0 13.5 3Z',
  filterOff: 'M4.5 4.5l15.75 15.75m-12-15h12l-5.25 6M4.5 6l6 6.75v6l3-1.5V15',
  doubleCheck: 'M3 12l3.75 3.75 9-9M9.75 15 12 17.25l9-9',
  playCircle: circle + 'M10.5 8.625l5.25 3.375-5.25 3.375Z',
  arrowLeft: 'M20.25 12H3.75M10.5 5.25 3.75 12l6.75 6.75',
  arrowUpRight: 'M6 18 18 6M8.25 6H18v9.75',
  panelRightClosed: low + 'M16.5 8.25v7.5',
  spark: 'M12 3.75c.9 6 2.25 7.35 8.25 8.25-6 .9-7.35 2.25-8.25 8.25-.9-6-2.25-7.35-8.25-8.25 6-.9 7.35-2.25 8.25-8.25Z',
  chat: 'M12 3a9 9 0 1 1-4.6 16.74L3 21l1.3-4.26A9 9 0 0 1 12 3Z',
  pullRequest: ring(6, 6, 2.25) + ring(6, 18, 2.25) + ring(18, 18, 2.25) + 'M6 8.25v7.5m12 0v-6q0-3-3-3h-3.75m2.25-3-3 3 3 3',
  apps: ring(7.125, 7.125, 3.375) + ring(16.875, 7.125, 3.375) + ring(7.125, 16.875, 3.375) + ring(16.875, 16.875, 3.375),
  plug: 'M9 3v4.5M15 3v4.5m-8.25 0h10.5v3.75a5.25 5.25 0 0 1-10.5 0ZM12 16.5V21',
  userCircle: ring(12, 12, 9) + ring(12, 9.75, 3) + 'M6 18.7a6.75 6.75 0 0 1 12 0',
  gauge: 'M5.1 19.65a9.75 9.75 0 1 1 13.8 0m-5.8-8 3.4-3.4' + ring(12, 12.75, 1.5),
  shieldCode: shield + 'M8.25 9l2.25 2.25-2.25 2.25m4.5 0h3',
  face: ring(12, 12, 9) + 'M8.25 13.5q3.75 3.75 7.5 0M9 9h0m6 0h0',
  paw: dots([6.75,10.5], [9.75,6], [14.25,6], [17.25,10.5]) + 'M12 12c2.25 0 5.25 3 5.25 5.25 0 1.5-1.2 2.25-2.25 2.25-1.2 0-1.8-.75-3-.75s-1.8.75-3 .75c-1.05 0-2.25-.75-2.25-2.25C6.75 15 9.75 12 12 12Z',
  shortcut: box(3.75, 3.75, 16.5, 16.5, 3.75) + 'M13.5 7.5 9 12.75h6l-4.5 3.75',
  key: ring(8.25, 15.75, 3.75) + 'M11 13l8.5-8.5m-3.75 3.75 2.25 2.25m-5.25.75 1.5 1.5',
  // The tools of a drawing: a free stroke with a loop, a square in front of a circle, a tilted rubber over its line.
  penStroke: 'M2.75 16.5C6 13.5 12.5 3 16.25 4.25c3.5 1.5-7.75 12.5-5 14.25 2.25 1.25 5-5 7-4.25 1.75.75-2 4.75.25 5.25 1 .25 2-.5 2.75-1.5',
  shapes: 'M9.75 15.75H3.5q-2.25 0-2.25-2.25V3.75q0-2.25 2.25-2.25h9.75q2.25 0 2.25 2.25V9.5M8.25 15.75a7.25 7.25 0 1 0 14.5 0 7.25 7.25 0 1 0-14.5 0Z',
  eraser: 'M8.75 19.25 3 13.5q-1-1.25 0-2.5l8-8q1.25-1 2.5 0l7.25 7.25q1 1.25 0 2.5l-6.5 6.5q-2.75 1.75-5.5 0ZM7 7l9.75 9.75M13 21.25h8.75',
  // An octagon with its bar and dot as closed shapes, so a mark can fill it (fill-rule: evenodd) and keep them open.
  stopSign: 'M8.25 2.25h7.5l6 6v7.5l-6 6h-7.5l-6-6v-7.5ZM11.25 6.75h1.5v6.75h-1.5ZM11.25 15.75h1.5v1.5h-1.5Z',  // A mast with its waves on both sides: what a hub sends and hears.
  antenna: ring(12, 9, 1.5) + 'M12 10.5V21M8.8 12.2a4.5 4.5 0 0 1 0-6.4m6.4 0a4.5 4.5 0 0 1 0 6.4M6.15 14.85a8.25 8.25 0 0 1 0-11.7m11.7 0a8.25 8.25 0 0 1 0 11.7',
  // A wrench and a screwdriver, crossed: the tools of an agent.
  wrenchScrewdriver: 'M6.75 3A3.75 3.75 0 1 1 3 6.75h3.75ZM9.4 9.4l10.5 10.5M20.25 3.75l-9 9M10.5 12l1.5 1.5-6 6a1.06 1.06 0 0 1-1.5-1.5Z',
  messageText: 'M6.75 3.75h10.5q3 0 3 3v7.5q0 3-3 3H13.5l-1.5 3-1.5-3H6.75q-3 0-3-3v-7.5q0-3 3-3ZM8.25 8.25h7.5M8.25 12h4.5',
};

export const names = Object.freeze(Object.keys(paths));
/** For icons-more.js, which only some pages load: its drawings join the set. */
export const addIcons = make => Object.assign(paths, make(box, ring, dots, circle));

/** The path of a glyph on the 24-unit grid, for views that draw it in markup (glyph.js). Throws for an unknown name. */
export function iconPath(name) {
  if (typeof name !== 'string' || !Object.hasOwn(paths, name)) {
    throw new RangeError('Unknown Remixxx icon');
  }
  return paths[name];
}

/**
 * The attributes of the svg element of a glyph, in the names the DOM and React share. The stroke is in
 * `style`, in the names of the style object, because its attribute names differ between the two.
 */
export function iconAttrs(size = 16) {
  if (!Number.isFinite(size) || size < 1 || size > 4096) {
    throw new RangeError('Icon size must be a number between 1 and 4096');
  }
  // Under 16 pt the box trims the padding instead of reducing the drawing, down to the 19.5 units that hold the ink of
  // most icons. A wide one, such as laptop, reaches up to 1.5 units past the box, so it must not be cut there.
  const view = Math.min(24, Math.max(19.5, size * 1.5)), edge = (24 - view) / 2;
  return {
    viewBox: `${edge} ${edge} ${view} ${view}`, width: String(size), height: String(size),
    'aria-hidden': 'true', focusable: 'false', fill: 'none', stroke: 'currentColor', overflow: 'visible',
    style: { strokeWidth: '1.5', strokeLinecap: 'round', strokeLinejoin: 'round' },
  };
}

/**
 * The line of a glyph in a page: the token of the theme, and 1.5 where no theme is set. icon() and the shared glyph
 * write it as an attribute, which weighs less than any style, so a line that the host sets on an icon wins.
 */
export const iconStroke = 'var(--ui-icon-stroke, 1.5)';

// The check mark stands alone at the end of a row: at 16 its line is 1.2 where that of the other icons is 1.
const CHECK = { strokeWidth: '1.8' };

/**
 * How the path of a glyph is painted when it is a filled shape and not a line: the stop sign, whose bar and dot
 * stay open, and the tile of a code file, whose brackets do. The check mark has its heavier line. In the names of the style object. Undefined for every other glyph.
 */
const FILLED = { fill: 'currentColor', fillRule: 'evenodd', stroke: 'none' };
export function iconFill(name) {
  return name === 'stopSign' || name === 'fileTile' ? FILLED : name === 'check' ? CHECK : undefined;
}

/** Decorative glyph. Supply the accessible name on the enclosing control. */
export function icon(name, size = 16) {
  const d = iconPath(name), { style, ...attrs } = iconAttrs(size);
  style.strokeWidth = iconStroke;
  const ns = 'http://www.w3.org/2000/svg';
  const svg = document.createElementNS(ns, 'svg');
  for (const key in attrs) svg.setAttribute(key, attrs[key]);
  for (const key in style) svg.setAttribute(key.replace(/[A-Z]/g, letter => '-' + letter.toLowerCase()), style[key]);
  const path = document.createElementNS(ns, 'path');
  path.setAttribute('d', d);
  const fill = iconFill(name);
  for (const key in fill) path.setAttribute(key.replace(/[A-Z]/g, letter => '-' + letter.toLowerCase()), fill[key]);
  svg.append(path);
  return svg;
}
