// Remixxx UI · the signs that only some pages need. Loading this file adds them to the set of icons.js, so the small
// parts, which load icons.js alone, do not carry them. The main entry and the React entry load it.
import { addIcons, names as first } from './icons.js';

let more;
addIcons((box, ring, dots, circle) => {
const frame = box(3, 3.75, 18, 16.5, 3.75);
const disc = (x, y, r) => { let d = ring(x, y, .75); for (; r > .75; r -= 1.5) d += ring(x, y, r - .75); return d; };
const lock = (x, y) => box(x, y, 7.5, 6, 1.5) + `M${x + 1.9} ${y}v-1.1a1.85 1.85 0 0 1 3.7 0V${y}`;
const plus = 'M18 15v6m-3-3h6';
// Somewhere else: a line of dots under the thing.
const remote = dots([4.5, 20.25], [8.25, 20.25], [12, 20.25], [15.75, 20.25], [19.5, 20.25]);

return more = {
  // A hand up before a hand down: one button for both answers.
  thumbs: 'M1.5 7.5h2.25v6.75H1.5Zm2.25 0 3-6q2.1.2 1.65 2.55l-.6 3H11q1.9 0 1.55 1.9l-.75 3.5q-.35 1.8-1.85 1.8h-6.2M22.5 16.5h-2.25V9.75h2.25ZM14.8 9.75h5.45m0 6.75-3 6q-2.1-.2-1.65-2.55l.6-3H13q-1.9 0-1.55-1.9',
  // An at sign around a plug: mention a plugin.
  atPlugin: 'M10.5 7.5v1.9m3-1.9v1.9M9 9.4h6V11a3 3 0 0 1-6 0Zm3 4.6v1.5m3-4.5v2.5a3 3 0 0 0 6 0V12A9 9 0 1 0 17.4 19.2',
  notebook: box(5.6, 3.1, 13.9, 17.8) + 'M3.4 7.5h3m-3 4.5h3m-3 4.5h3M10.5 9h5.25m-5.25 3.75h3',
  fileZip: box(4.5, 3, 15, 18, 3.75) + 'M12 3.75h0m0 3h0m0 3h0' + box(10.5, 12.75, 3, 4.5, 1.5),
  record: ring(12, 12, 9) + disc(12, 12, 6.75),
  sort: 'M6.75 5v14M3 15.25 6.75 19l3.75-3.75M17.25 19V5M13.5 8.75 17.25 5 21 8.75',
  // The arrow of an answer points to the start of the line: mirror it from right to left.
  reply: 'M18.75 9v2.25q0 3-3 3H5.25M9 10.5l-3.75 3.75L9 18',
  facePlus: 'M12.75 3.03A9 9 0 1 0 20.97 11.25M8.25 13.5q3.75 3.75 7.5 0M9 9.75h0m6 0h0M18.75 2.25v6m-3-3h6',
  filePlus: 'M12 21.75H7.5q-3 0-3-3V5.25q0-3 3-3h5.25L18 7.5V12M12.75 3v2.5q0 2 2 2h2.5' + plus,
  vibrate: box(7.5, 2.75, 9, 18.5, 2.25) + 'M4.3 9v6M.75 10.5v3M19.7 9v6m3.55-4.5v3',
  book: 'M12 4.5Q9 2.25 3.4 3v16.5q5.6-.75 8.6 1.5 3-2.25 8.6-1.5V3Q15 2.25 12 4.5Zm0 0V21',
  shieldLock: 'M10.5 21C6 18.6 2.25 15.3 2.25 10.5V4.2Q6.9 3.75 10.5 1.5q3.6 2.25 8.25 2.7V9' + lock(14.25, 15.75),
  keyLock: ring(10.5, 6.75, 4.5) + 'M7.3 9.95 1.5 15.75m.75-.75 2.25 2.25m.75-5.25 2.25 2.25' + lock(14.25, 15.75),
  clipboard: box(4.5, 4.5, 15, 16.5) + 'M9 3h6v3.75H9Z',
  puzzle: 'M9.25 6v-.75a2 2 0 0 1 4 0V6h4v4.25H19a2.25 2.25 0 0 1 0 4.5h-1.75v4.75h-12V15H6a2.25 2.25 0 0 0 0-4.5h-.75V6Z',
  anchor: ring(12, 5.25, 2.25) + 'M12 7.5v12.75M8.25 11.25h7.5m-12 2.25a8.25 6.75 0 0 0 16.5 0',
  driveRemote: box(3.75, 1.9, 16.5, 13.1, 2.25) + 'M3.75 9.4h16.5m-4.5 2.9h.75M12 15v3' + remote,
  monitorDots: box(3, 2.25, 18, 13.5, 2.25) + dots([7.5, 20], [12, 20], [16.5, 20]),
  windowPlus: 'M12 19.5H5.25q-3 0-3-3V6.75q0-3 3-3h10.5q3 0 3 3V12M6 7.5h0m2.6 0h0m2.6 0h0M19.5 15v6m-3-3h6',
  messageText: 'M6.75 3.75h10.5q3 0 3 3v7.5q0 3-3 3H13.5l-1.5 3-1.5-3H6.75q-3 0-3-3v-7.5q0-3 3-3ZM8.25 8.25h7.5M8.25 12h4.5',
  cubes: 'M4.9 6.4 12 2.25l7.1 4.15v11.2L12 21.75l-7.1-4.15Zm0 0 7.1 4.1 7.1-4.1M12 10.5v11.25M4.9 12l7.1 4.1 7.1-4.1',
  egg: 'M12 2.25c4.1 0 7.5 5.6 7.5 11.25a7.5 7.5 0 0 1-15 0c0-5.65 3.4-11.25 7.5-11.25ZM9.75 13.5v.75m4.5-.75v.75',
  folderPlus: 'M12 19.5H6q-3 0-3-3V6.75q0-3 3-3h2.6q1.2 0 2 .9l1 1.2q.8.9 2 .9H18q3 0 3 3V12M3 10.5h18' + plus,
  // One speech bubble before another: a conversation to try.
  chats: 'M6.25 20.4l-4 .6.5-4.8a6.5 6.5 0 1 1 3.5 4.2ZM9.4 6.85A6.25 6.25 0 1 1 20.65 12.1l.6 3.15-3.65-.45a6.25 6.25 0 0 1-1.05.3',
  // A window by its title, and a window that shows how something runs.
  window: frame + 'M6.75 8.25h0m3 0h4.5',
  pulseWindow: frame + 'M3 12.75h3.75l2.25-3 3 6 2.25-3H21',
  // A computer somewhere else: a laptop on a line of dots.
  laptopRemote: 'M5.25 12.75v-8.6Q5.25 1.9 7.5 1.9h9q2.25 0 2.25 2.25v8.6m-15 3h16.5m-8.25 0V18' + remote,
};
});

/** Every name of the set, with the ones of this file. */
export const names = Object.freeze([...first, ...Object.keys(more)]);
