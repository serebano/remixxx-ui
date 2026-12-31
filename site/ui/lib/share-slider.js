// Share slider: how much of this Mac other Macs may use. A head with the level in large digits, the name of its zone and
// the recommended level; a track of three zones with a thumb in the colour of its zone and a tick at the recommended level; and a
// line that says what happens to the value. One definition on core.js. The engine holds the value while it is dragged; the host
// owns the level. Styles are in share-slider.css.
import { dom } from './core.js'
import { held } from './held-key.js'
import { cls } from './spinner.js'

const KEYS = new Set(['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'Home', 'End', 'PageUp', 'PageDown'])
const ZONES = { green: 'Comfortable', yellow: 'Busy', red: 'Too much' }
const whole = value => Math.min(100, Math.max(0, Math.round(Number(value) || 0)))

function make(self) {
  let draft = null
  const P = () => self.props
  const commit = () => {
    const value = draft
    draft = null
    self.render()
    if (value != null && value !== whole(P().level)) P().onCommit?.(value)
  }
  // Escape and leaving the slider without a release give the level back.
  const back = () => { if (draft != null) { draft = null; self.render(); P().onChange?.(whole(P().level)) } }
  return {
    read: () => draft,
    input(event) {
      if (P().disabled) return
      draft = whole(event.target.value)
      self.render()
      P().onChange?.(draft)
    },
    released() { if (draft != null) commit() },
    keyUp(event) { if (KEYS.has(event.key) && draft != null) commit() },
    keyDown(event) { if (event.key === 'Escape' && draft != null) { event.stopPropagation(); back() } },
    blur: back,
    recommend(event) {
      const to = whole(P().recommended)
      if (P().disabled || event?.detail > 1 || to === whole(P().level)) return
      P().onChange?.(to)
      P().onCommit?.(to)
    },
  }
}

function view(p, h, self) {
  const e = self.e, words = p.labels || {}, draft = e.read(), level = draft ?? whole(p.level), green = whole(p.greenMax), yellow = Math.max(green, whole(p.yellowMax))
  const zone = level <= green ? 'green' : level <= yellow ? 'yellow' : 'red', zoneName = (p.zones || {})[zone] || ZONES[zone]
  const rec = p.recommended == null ? null : whole(p.recommended), status = typeof p.status === 'string' ? { text: p.status } : p.status
  const said = draft != null && draft !== whole(p.level) ? { text: words.release || 'Release to save' } : status
  return h('div', { ref: self.root, id: p.id, className: cls('ui-share', p), role: 'group', 'aria-label': p.label, 'data-zone': zone, 'data-disabled': p.disabled ? '' : undefined, onKeyDown: held },
    h('div', { key: 'h', className: 'ui-share-head' },
      h('span', { key: 'l', className: 'ui-share-level', 'aria-hidden': 'true' }, level + '%'),
      // The zone is said in a word, never by its colour alone.
      h('span', { key: 'z', className: 'ui-share-zone', 'aria-hidden': 'true' }, zoneName),
      h('span', { key: ' room', className: 'ui-share-room' }),
      rec == null ? null : rec === level
        ? h('span', { key: 'r', className: 'ui-share-recommended' }, words.recommended || 'Recommended')
        : h('button', { key: 'u', type: 'button', className: 'ui-share-use', tabIndex: 0, disabled: p.disabled === true, onClick: e.recommend },
          (words.use || 'Use recommended') + ' (' + rec + '%)')),
    h('div', { key: 't', className: 'ui-share-track', style: { '--ui-share-level': String(level), '--ui-share-green': String(green), '--ui-share-yellow': String(yellow), '--ui-share-recommended': rec == null ? undefined : String(rec) } },
      rec == null ? null : h('span', { key: 'm', className: 'ui-share-tick', 'aria-hidden': 'true' }),
      h('input', { key: 'r', type: 'range', className: 'ui-share-range', min: '0', max: '100', step: '1', value: String(level), disabled: p.disabled === true,
        'aria-label': p.label, 'aria-valuetext': level + ' ' + (words.percent || 'percent') + ', ' + zoneName,
        onChange: e.input, onPointerUp: e.released, onKeyUp: e.keyUp, onKeyDown: e.keyDown, onBlur: e.blur })),
    h('div', { key: 'f', className: 'ui-share-foot' },
      p.detail ? h('span', { key: 'd', className: 'ui-share-detail' }, p.detail) : null,
      h('span', { key: 's', className: 'ui-share-status', role: 'status', 'aria-live': 'polite', 'data-tone': said?.tone }, said?.text || '')))
}

export const definition = { view, make }
export const shareSlider = /* @__PURE__ */ dom(definition)
