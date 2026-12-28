// Range slider: two numbers on one track, as two native range inputs that lie on each other. One definition
// on core.js, with the engine and the input of slider.js. Styles are in range-slider.css.
import { dom } from './core.js'
import { defaults, engine, range, readout, root, say, share, snap, stops } from './slider.js'

// Every pair the host can word: its own words for a pair are asked for on some stops, the usual ones are a text twice.
const pairs = p => {
  if (!p.formatRange) return stops(p, 200).map(value => say(p)(value)).map(text => text + ' – ' + text)
  const at = stops(p, 40)
  return at.flatMap(from => at.filter(to => to >= from).map(to => p.formatRange(from, to)))
}

export function view(p, h, self) {
  const e = self.e, pair = e.values(p), top = e.top(pair, p), words = pair.map(say(p)), text = p.formatRange ? p.formatRange(...pair) : words.join(' – '), names = Array.isArray(p.name) ? p.name : [p.name, p.name]
  return h('div', root(p, self, 'ui-slider ui-range-slider', {
    id: p.id, role: 'group', 'aria-label': p.label, 'aria-labelledby': p['aria-labelledby'],
    // Both on one value between the ends: each thumb takes its own side, so both can be taken.
    'data-tied': pair[0] === pair[1] && pair[0] > p.min && pair[0] < p.max ? '' : undefined,
    style: { '--ui-range-from': String(share(pair[0], p)), '--ui-range-to': String(share(pair[1], p)) },
  }),
    pair.map((value, i) => range(h, p, e, i, value, { name: names[i], 'aria-label': p.labels[i], 'data-top': i === top ? '' : undefined })),
    readout(h, p, text, () => e.room(p, () => pairs(p), pair.some(value => snap(p, value) !== value) || p.step === 'any' ? String(text) : '')))
}

export const definition = { view, make: /* @__PURE__ */ engine(true), defaults }
export const rangeSlider = /* @__PURE__ */ dom(definition)
