// Machine footer: this Mac at the foot of the sidebar. A row that opens its meters, and the slider that sets how
// much of the Mac is shared, coloured by zone. One definition on core.js. The engine holds whether it is open
// and the value while it is dragged. Styles are in machine-footer.css.
import { dom } from './core.js'
import { glyph } from './glyph.js'
import { cls } from './spinner.js'

const share = value => Math.min(1, Math.max(0, Number(value) || 0))
const KEYS = new Set(['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'Home', 'End', 'PageUp', 'PageDown'])

export function make(self) {
  // `sent` is the level that was handed to the host: it stays on screen until the host gives another `sharing`.
  let open, draft = null, sent = null, sentFor = null
  const P = () => self.props
  const isOpen = () => P().expanded ?? open ?? P().defaultExpanded === true
  const commit = () => {
    const value = draft, s = P().sharing
    draft = null
    if (value != null && s && !s.locked && value !== s.level) { sent = value; sentFor = s }
    self.render()
    if (sent === value && sentFor === s) P().onShare?.(value)
  }
  return {
    read: () => ({ open: isOpen(), draft, sent: sentFor && sentFor === P().sharing ? sent : (sent = sentFor = null) }),
    toggle() {
      const next = !isOpen()
      if (P().expanded === undefined) { open = next; self.render() }
      P().onExpandedChange?.(next)
    },
    input(event) {
      // A locked slider goes back to its level.
      draft = P().sharing?.locked ? null : Math.round(Number(event.target.value))
      self.render()
    },
    released() { if (draft != null) commit() },
    keyUp(event) { if (KEYS.has(event.key) && draft != null) commit() },
    keyDown(event) { if (event.key === 'Escape' && draft != null) { draft = null; self.render() } },
    // A drag that leaves the slider without a release changes nothing.
    blur() { if (draft != null) { draft = null; self.render() } },
  }
}

function meter(h, m) {
  const total = share(m.fraction), marker = m.marker == null ? null : share(m.marker)
  return h('div', { key: m.id, className: 'ui-machine-meter', 'data-tint': m.tint || 'ram', role: 'img', 'aria-label': m.name || m.label + ', ' + m.reading, title: m.title },
    h('span', { key: 'l', className: 'ui-machine-meter-label', 'aria-hidden': 'true' }, m.label),
    h('span', { key: 'b', className: 'ui-machine-bar', 'aria-hidden': 'true', style: { '--ui-machine-share': String(total) } },
      marker == null ? null : h('span', { className: 'ui-machine-marker', style: { '--ui-machine-at': String(marker) } })),
    h('span', { key: 'r', className: 'ui-machine-reading', 'aria-hidden': 'true' }, m.reading))
}

export function view(p, h, self) {
  const e = self.e, s = e.read(), id = self.id, sharing = p.sharing, words = p.labels || {}
  const level = sharing ? s.draft ?? s.sent ?? sharing.level : 0
  const zone = sharing ? level <= sharing.greenMax ? 'green' : level <= sharing.yellowMax ? 'yellow' : 'red' : undefined
  const zoneName = (words.zones || {})[zone] || zone
  const note = s.draft != null ? s.draft + '%' : p.note
  const summary = p.note || (s.draft != null ? words.release || 'Release to save' : sharing?.summary)
  const meters = p.meters || []
  return h('div', { ref: self.root, id: p.id, className: cls('ui-machine', p), 'data-open': s.open ? '' : undefined },
    h('button', { key: 'h', type: 'button', className: 'ui-machine-head', tabIndex: 0, 'aria-expanded': s.open ? 'true' : 'false', 'aria-controls': id + '-b',
      'aria-label': p.name + ', ' + (words.details || 'machine details'), 'aria-description': p.connection, title: p.connection ? p.name + '\n' + p.connection : p.name, onClick: e.toggle },
    h('span', { key: 'd', className: 'ui-machine-dot', 'data-tone': p.tone || 'neutral', 'aria-hidden': 'true' }),
    h('span', { key: 'n', className: 'ui-machine-name' }, p.name),
    !s.open && note ? h('span', { key: 'v', className: 'ui-machine-note' }, note) : null,
    glyph(h, s.open ? 'chevronDown' : 'chevronUp', 12)),
    h('div', { key: 'b', id: id + '-b', className: 'ui-machine-body' },
      s.open && (p.metadata || meters.length || sharing) ? h('div', { key: 'm', className: 'ui-machine-details' },
        p.metadata ? h('div', { key: ' meta', className: 'ui-machine-meta', title: p.metadata }, p.metadata) : null,
        meters.map(m => meter(h, m)),
        sharing ? h('div', { key: ' share', className: 'ui-machine-sharing' },
          h('span', { key: 'l', className: 'ui-machine-level' }, (words.sharing || 'Sharing') + ' ' + level + '%'),
          h('span', { key: 's', className: 'ui-machine-summary', title: sharing.detail }, summary)) : null) : null,
      sharing
        ? h('input', { key: 'r', type: 'range', className: 'ui-machine-slider', min: '0', max: '100', step: '1', value: String(level), disabled: sharing.locked === true, 'data-zone': zone,
          'aria-label': words.share || 'How much of this Mac to share', 'aria-valuetext': level + ' ' + (words.percent || 'percent') + ', ' + zoneName,
          title: (words.sharing || 'Sharing') + ' ' + level + '% · ' + zoneName + (sharing.detail ? '\n' + sharing.detail : ''),
          style: { '--ui-machine-green': String(sharing.greenMax), '--ui-machine-yellow': String(sharing.yellowMax), '--ui-machine-level': String(level) },
          onChange: e.input, onPointerUp: e.released, onKeyUp: e.keyUp, onKeyDown: e.keyDown, onBlur: e.blur })
        : h('div', { key: 'u', className: 'ui-machine-unavailable' }, p.unavailable || p.connection || '')))
}

export const definition = { view, make }
export const machineFooter = /* @__PURE__ */ dom(definition)
