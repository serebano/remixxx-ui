// The mark of a file by the end of its name: internal to tree.js and diff.js. Drawn on a grid of 16.
// A language has no logo here: code shows brackets, Markdown a hash. The colours are the --ui-file-* tokens of tokens.css.
import { glyph } from './glyph.js'

const KINDS = {
  text: 'txt log text rtf csv tsv ini cfg conf out',
  shell: 'sh bash zsh fish command ps1 bat',
  data: 'json jsonc json5 jsonl yaml yml toml plist lock',
  code: 'js mjs cjs jsx ts mts cts tsx py pyi rb rs go java kt swift c h cc cpp hpp m mm cs php lua dart scala sql r css scss less html htm xml vue svelte astro',
  markdown: 'md mdx markdown',
  image: 'png jpg jpeg gif webp avif heic svg ico bmp tiff',
}
const BY_END = new Map(Object.entries(KINDS).flatMap(([kind, ends]) => ends.split(' ').map(end => [end, kind])))

/** What a file is, by its name: 'text', 'shell', 'data', 'code', 'markdown', 'image' or 'file'. */
export const fileKind = name => {
  const dot = name.lastIndexOf('.')
  return dot < 0 ? 'file' : BY_END.get(name.slice(dot + 1).toLowerCase()) || 'file'
}

const line = { fill: 'none', strokeWidth: 1.25, strokeLinecap: 'round', strokeLinejoin: 'round' }
const fill = (h, d, colour) => h('path', { key: d, d, style: { fill: `var(--ui-file-${colour})` } })
const stroke = (h, d, colour) => h('path', { key: d, d, style: { ...line, stroke: `var(--ui-file-${colour})` } })
const SHEET = 'M4.5 1H9v3.75Q9 6 10.25 6H14v6.5q0 2.5-2.5 2.5h-7Q2 15 2 12.5v-9Q2 1 4.5 1Z', FOLD = 'M10 1l4 4h-3.25Q10 5 10 4.25Z'
const DRAW = {
  file: h => [fill(h, SHEET, 'sheet'), fill(h, FOLD, 'fold')],
  text: h => [fill(h, SHEET, 'sheet'), fill(h, FOLD, 'fold'), stroke(h, 'M5.5 9.5h5M5.5 12h3.25', 'fold')],
  shell: h => [fill(h, 'M5 1h6q4 0 4 4v6q0 4-4 4H5q-4 0-4-4V5q0-4 4-4Z', 'tile'), stroke(h, 'M4.5 5.5 7 8l-2.5 2.5M8.75 11h3', 'shell')],
  data: h => stroke(h, 'M5.5 2.5H5Q3.25 2.5 3.25 4.25v1.5Q3.25 8 1.25 8q2 0 2 2.25v1.5Q3.25 13.5 5 13.5h.5M10.5 2.5h.5q1.75 0 1.75 1.75v1.5Q12.75 8 14.75 8q-2 0-2 2.25v1.5q0 1.75-1.75 1.75h-.5', 'data'),
  code: h => stroke(h, 'M4.75 4.5 1.25 8l3.5 3.5M11.25 4.5 14.75 8l-3.5 3.5M9.25 3l-2.5 10', 'code'),
  markdown: h => stroke(h, 'M6.25 2.5l-1.5 11M11.25 2.5l-1.5 11M2.5 5.75h11.25M2.25 10.25H13.5', 'shell'),
}

/** The mark as an svg element through h. */
export function fileMark(h, name, size = 16) {
  const kind = fileKind(name)
  return kind === 'image' ? glyph(h, 'image', size) : h('svg', { viewBox: '0 0 16 16', width: String(size), height: String(size), 'data-file': kind }, DRAW[kind](h))
}
