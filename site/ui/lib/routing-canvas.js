import { dom } from './core.js'
import { canvasEngine } from './canvas-engine.js'
import { icon, stage, toolButton, viewTools, wire } from './canvas-base.js'
import { geometry, overlay, widths } from './routing-geometry.js'
import { segments } from './routing-path.js'
import { inspector } from './routing-inspector.js'
import { dragRows } from './routing-drag.js'

const defaults = {
  preset: 'Preset', more: 'More for this preset', counts: 'Counts', changed: 'Changed',
  save: 'Save', saveAs: 'Save as…', revert: 'Revert', rename: 'Rename', duplicate: 'Duplicate',
  delete: 'Delete', usedIn: 'Used in', export: 'Export', import: 'Import', ready: 'Ready sets',
  own: 'Yours', name: 'Name', preview: 'What changes on the canvas', open: 'Only open',
  use: 'Use', everywhere: 'Everywhere', inherit: 'Same as everywhere', cancel: 'Cancel',
  close: 'Close', undo: 'Undo', redo: 'Redo', reset: 'Reset', help: 'Keys and lines',
  keys: 'Drag the ground or scroll to pan. Use +, − and 0 to zoom and fit. F toggles full screen. Arrows navigate, Alt with arrows moves cards or orders rows. Choose a destination beside a row or drag its dot. Escape closes. Control or Command Z undoes, Shift redoes.',
  tools: 'Canvas', canvas: 'Canvas view', list: 'List view', arrange: 'Tidy', fit: 'Fit',
  in: 'Zoom in', out: 'Zoom out', zoom: 'Zoom', noLine: 'No line', first: 'Asked first',
  answers: 'answers', cannot: 'cannot', next: 'next can', none: 'No one can answer',
  allow: 'Allow in Auto', off: 'Off', always: 'always', keep: 'Keep on this Mac',
  add: 'Add', remove: 'Remove', moveUp: 'Move up', moveDown: 'Move down',
  addRule: 'Add a rule', any: 'Any difficulty', destination: 'Destination',
  custom: 'Use a separate order', phrases: 'Own phrases', project: 'Project', noProject: 'No project',
  picture: 'Picture attached', whatIf: 'What if', try: 'Try', input: 'Try a message',
  waiting: 'Try a message to see who answers.', trial: 'A test only. Nothing is sent.',
  nextMessage: 'Changes count from the next message.',
}
const signs = { message: 'message', reading: 'route', kinds: 'grid', difficulty: 'activity',
  rules: 'pencil', criteria: 'sliders', destinations: 'monitor', answer: 'circleCheck', fallback: 'arrowRight' }
const nodes = Object.keys(widths).map(id => ({ id }))
const flag = yes => yes ? '' : undefined
const name = (...parts) => parts.filter(Boolean).join(' · ')

// Preserve the host's localized sentence verbatim, including any unrecognized text.
function statusText(h, trial) {
  const parts = []
  let rest = trial.status
  for (const { answer } of trial.steps) {
    const at = rest.indexOf(answer)
    if (!answer || at < 0) continue
    parts.push(rest.slice(0, at), h('b', null, answer))
    rest = rest.slice(at + answer.length)
  }
  return h('span', null, parts, rest)
}

function view(p, h, self) {
  const { e } = self, live = p.state, w = { ...defaults, ...p.labels }
  const selected = p.selected === undefined ? e.selected : p.selected
  const presets = live.presets, preset = presets.find(x => x.id === live.preset)
  const preview = presets.find(x => 'preview/' + x.id === selected)
  const s = { ...live }
  const proposed = preview?.preview?.routes
  if (proposed) {
    for (const key of ['kinds', 'difficulty', 'rules', 'fallback', 'criteria', 'thresholds']) {
      if (proposed[key]) s[key] = proposed[key]
    }
  }
  const wanted = preview && new Set([...s.kinds, ...s.difficulty, ...s.rules].map(r => r.to).concat(s.fallback))
  const project = s.projects.find(x => x.id === s.project)
  const pending = selected === 'allowLine' && s.pendingLine
  const trial = preview ? null : s.trial
  const marks = new Map(trial?.marks?.map(m => [m.id, m]))
  // Hosts may supply only a step list. Keep its reasons visible on the graph as well.
  trial?.steps.forEach(step => step.attempts.forEach((attempt, i) => {
    const mark = { text: attempt.reason, tone: attempt.outcome === 'answered' ? 'ok' : 'skip' }
    const key = 'fallback/' + attempt.destination
    if (!marks.has(attempt.destination)) marks.set(attempt.destination, mark)
    if (i && !marks.has(key)) marks.set(key, mark)
  }))
  const destinations = s.groups.flatMap(g => g.destinations)
  const dest = id => destinations.find(x => x.id === id)
  const label = d => d ? name(d.label, d.permission?.allowed === false && w.off) : w.noLine
  const emit = change => { if (e.live && self.props.visible !== false) self.props.onChange(change) }
  const choose = id => event => e.choose(selected === id ? null : id, event)
  const popup = id => ({ 'data-part': id, 'aria-haspopup': 'dialog', 'aria-expanded': selected === id,
    'aria-controls': selected === id ? self.id + '-panel' : undefined })
  const ic = (glyph, size) => icon(h, glyph, size)
  const button = (text, press, attrs, ...kids) => h('button', { type: 'button', className: 'btn',
    'aria-label': text, title: text, onClick: press, ...attrs }, ...(kids.length ? kids : [text]))
  const toggle = (text, value, press, small = false, part) => button(text, () => press(!value),
    { role: 'switch', 'data-part': part, 'aria-checked': value, className: small ? 'sw s' : 'sw' }, null)
  const change = (target, id) => value => emit({ type: 'toggle', target, id, value })
  const facts = item => item.facts && h('dl', { className: 'facts' }, item.facts.map(([k, v]) =>
    [h('dt', null, k), h('dd', { title: v }, v)]))
  const fallback = (kind, order) => emit({ type: 'fallback', kind, order })
  function move(group, from, index) {
    const list = group === 'criteria' ? s.criteria : s.fallback
    if (from === index || index < 0 || index >= list.length) return
    if (group === 'criteria') emit({ type: 'move-criterion', id: list[from].id, index })
    else {
      const order = [...list]
      order.splice(index, 0, ...order.splice(from, 1))
      fallback(null, order)
    }
  }
  function ring(usage) {
    const length = Math.min(100, Math.max(0, usage.percent)) * .377
    return h('svg', { className: 'ring ' + (usage.tone || ''), width: 14, height: 14, viewBox: '0 0 16 16',
      fill: 'none', stroke: 'currentColor', 'aria-hidden': 'true' },
      h('circle', { className: 'tr', cx: 8, cy: 8, r: 6 }),
      h('circle', { className: 'ar', cx: 8, cy: 8, r: 6, style: { strokeDasharray: length + ' 37.7' }, transform: 'rotate(-90 8 8)' }),
      usage.tone && h('path', { d: 'M8 5v4M8 10v1' }))
  }
  const markAttrs = (id, m) => ({ 'data-t': m?.tone || (m && 'on'), 'data-on': flag(selected === id),
    'data-plan': flag(preview?.preview?.highlight?.includes(id)), style: { '--o': String(m?.order ?? 0) } })
  function row(group, item, i) {
    const { id, label: text } = item, m = marks.get(id)
    const criterion = group === 'criteria', ordered = criterion || group === 'fallback'
    const line = ['kinds', 'difficulty', 'rules'].includes(group)
    const off = item.permission?.allowed === false
    const aside = off ? (wanted?.has(id) ? 'Not allowed yet' : w.off) : item.usage?.label || item.summary
    const grip = ordered && h('span', { className: 'grip', 'data-grip': '', 'aria-hidden': 'true' }, '⠿')
    const target = dest(item.to), title = name(text, w.first, label(target))
    return h('div', { key: id, className: 'r', 'data-row': id, 'data-group': group, 'data-index': i,
      'data-target': flag(pending && pending.to === id), 'data-off': flag(off), 'data-offc': flag(criterion && !item.enabled), ...markAttrs(id, m),
      onKeyDown(event) {
        if (!ordered || !event.altKey || !['ArrowUp', 'ArrowDown'].includes(event.key)) return
        event.preventDefault()
        event.stopPropagation()
        // A row that changes place is taken out and put back, which drops the focus: it is handed back after the next drawing.
        e.refocus = event.target?.dataset?.part
        move(group, i, i + (event.key === 'ArrowUp' ? -1 : 1))
      } },
      criterion && grip,
      button(name(ordered && (i + 1) + '.', text, m?.text, aside), choose(id), { className: 'pick', ...popup(id) },
        ordered ? h('i', { className: 'no' }, String(i + 1)) : ic(item.icon || signs[group], 14),
        h('span', { className: 'nm' }, text), m && h('span', { className: 'v' }, m.text)),
      line && [button(title, choose('line/' + id), { className: 'to', ...popup('line/' + id) },
        item.keep && ic('lock', 12), h('span', null, target ? label(target) : '—')),
        !e.list && h('span', { className: 'port', 'data-port': id, 'data-lined': flag(item.to), 'aria-hidden': 'true' })],
      criterion && (item.fixed ? h('span', { className: 'as' }, w.always) :
        toggle(text, item.enabled, change('criterion', id), true, 'toggle/' + id)),
      group === 'destinations' && h('span', { className: 'as' }, aside, !off && item.usage && ring(item.usage)),
      group === 'fallback' && grip)
  }
  const rows = content => h('div', { className: 'rows' }, content)
  const failed = trial?.steps.some(step => step.winner == null)
  function body(id, card) {
    if (id === 'message') return [h('p', { className: s.message ? 'quote' : 'quote none' }, s.message || w.input), facts(card)]
    if (id === 'reading') return facts(card)
    if (id === 'destinations') return rows(s.groups.map(g => [
      h('div', { className: 'gl' }, g.label, g.warning && h('span', null, ic('external', 12), g.warning)),
      g.destinations.map(d => row(id, d))]))
    if (id === 'answer') return [h('ul', { className: 'who' }, trial ? trial.steps.map((step, i) =>
      h('li', { key: i, 'data-t': step.winner == null ? 'none' : undefined }, ic(dest(step.winner)?.icon || 'alert'),
        h('span', null, step.answer), step.detail && h('small', null, step.detail),
        step.warning && h('small', { className: 'w' }, step.warning))) : h('li', { className: 'wait' }, w.waiting)),
      h('p', { className: 'foot' }, w.trial)]
    if (id === 'fallback') return rows([s.fallback.map((key, i) => row(id,
      { id: 'fallback/' + key, label: dest(key)?.label || key, permission: dest(key)?.permission }, i)),
      row('stop', { id: 'none', label: w.none, icon: 'stopSign' })])
    const cuts = [0, ...s.thresholds.map(t => t.value), 100]
    return [id === 'difficulty' && h('div', { className: 'scale', 'aria-hidden': 'true' },
      s.difficulty.map((d, i) => h('i', { key: d.id, style: { flex: String(Math.max(0, cuts[i + 1] - cuts[i])) },
        'data-on': flag(marks.has(d.id)) })), trial?.score != null && h('b', { style: { left: trial.score + '%' } })),
      rows([s[id].map((item, i) => row(id, item, i)), id === 'rules' && button(w.addRule, choose('addRule'),
        { className: 'add', ...popup('addRule') }, ic('plus', 14), w.addRule)])]
  }
  function node({ id }) {
    const card = s.cards[id], m = marks.get(id)
    const summary = proposed?.rules && id === 'rules' && !!live.rules.length !== !!s.rules.length
      ? (s.rules.length ? 'Come before the lines' : 'None yet') : m?.text || card.summary
    const attrs = markAttrs(id, m)
    if (e.list && trial && (m || id === 'answer' || links.some(l => l.moving && (l.from === id || l.to === id)))) {
      attrs['data-path'] = ''
    }
    if (proposed) attrs.inert = true
    if (id === 'answer' && trial) attrs['data-t'] = failed ? 'none' : 'ok'
    return h('div', { key: id, className: 'hc-node n', 'data-box': id, role: e.list ? 'listitem' : undefined,
      ...attrs, style: { ...attrs.style, '--w': widths[id] + 'px' } },
      button(name(card.label, summary), choose(id), { className: 'nh hc-pick', ...popup(id) },
        ic(card.icon || signs[id], 18), h('b', null, card.label), h('span', { className: 'st' }, summary)), body(id, card))
  }
  const links = segments({ ...s, trial }, w, preview?.preview?.highlight, pending)
  const tool = toolButton(h)
  const action = (action, id = s.preset) => emit({ type: 'preset', action, id })
  const top = h('div', { key: 'top', className: 'hc-top' },
    h('div', { className: 'hc-tools bar' },
      button(name(w.preset, preset?.label), choose('preset'), popup('preset'), ic('route'),
        h('span', { className: 'lab' }, w.preset), h('span', null, preset?.label), ic('chevronDown')),
      button(w.more, choose('more'), { ...popup('more'), className: 'ib' }, ic('more')),
      h('span', { className: 'hc-sep' }),
      button(name(w.counts, s.counts), choose('counts'), popup('counts'), ic('folder'),
        h('span', { className: 'lab' }, w.counts), h('span', null, s.counts), ic('chevronDown')),
      preset?.changed && [h('span', { className: 'chg' }, h('i'), w.changed),
        preset.ready ? button(w.saveAs, choose('saveAs'), { ...popup('saveAs'), className: 'btn primary' })
          : button(w.save, () => action('save'), { className: 'btn primary' }),
        button(w.revert, () => action('revert'))]),
    h('div', { className: 'hc-tools', role: 'group', 'aria-label': w.tools },
      viewTools(h, e, tool, ['undo', 'redo'].map(type => button(w[type], () => emit({ type }),
        { key: type, className: 'hc-only', disabled: type === 'undo' ? !s.canUndo : !s.canRedo }, ic(type))), w),
      h('span', { className: 'hc-sep' }), button(w.help, choose('help'), { ...popup('help'), className: 'hc-only' }, ic('question'))))
  const chips = (items, what) => h('div', { className: 'chips' }, items.map(item =>
    button(item.label, () => what ? change('what-if', item.id)(!item.enabled) : emit({ type: 'try', sample: item.id, text: item.text }),
      { key: item.id, className: what ? 'chip warnable' : 'chip', 'aria-pressed': what ? item.enabled : s.sample === item.id })))
  const attempt = () => emit({ type: 'try', text: s.draft })
  const dock = h('div', { className: 'dock' }, h('div', { className: 'play' }, chips(s.samples, false),
    h('div', { className: 'field' },
      button(name(w.project, project?.label || w.noProject), choose('project'), { className: 'btn proj quiet', ...popup('project') }, ic('folder'), h('span', null, project?.label || w.noProject)),
      button(w.picture, () => emit({ type: 'picture', value: !s.picture }), { className: 'ib', 'aria-pressed': s.picture }, ic('image')),
      h('input', { value: s.draft, placeholder: w.input, 'aria-label': w.input,
        onChange: ev => emit({ type: 'draft', text: ev.target.value }),
        onKeyDown: ev => { if (ev.key === 'Enter' && !ev.isComposing) { ev.preventDefault(); attempt() } } }),
      button(w.try, attempt, { className: 'btn primary' }, ic('play'), w.try)),
    h('div', { className: 'said', role: 'status', 'data-t': failed ? 'none' : undefined },
      s.trial && h('i', { className: 'dot' }), s.trial ? statusText(h, s.trial) : w.trial, s.status && h('span', { className: 'note' }, s.status))),
    h('div', { className: 'whatif' }, h('h2', null, w.whatIf), chips(s.whatIf, true)))
  const world = h('div', { key: 'world', className: 'hc-world', role: 'group', 'aria-label': p.label },
    e.list && dock, !e.list && links.map(l => {
      const attrs = { 'data-t': l.tone, 'data-dim': flag(l.dim), style: { '--o': String(l.order ?? 0) } }
      return h('div', { key: JSON.stringify([trial?.id, l.id]), className: 'trace', ...attrs },
        wire(h, l, attrs), (l.label || l.lock) && h('span', { className: 'word', 'data-word': l.id, ...attrs },
          l.label || ic('lock', 12)))
    }), e.list ? h('div', { role: 'list', className: 'column' }, nodes.map(node)) : nodes.map(node))
  const nested = ['saveAs', 'rename', 'duplicate', 'delete', 'usedIn'].includes(selected)
  const anchor = !nested ? selected : ['preset', 'more'].includes(e.scene?.returnTo) ? e.scene.returnTo :
    selected === 'saveAs' && preset?.ready && preset.changed ? 'saveAs' : 'more'
  const panel = selected && inspector({ h, self, s, w, selected, anchor, emit, move, change, button, toggle, ic, name,
    destinations, dest, label, facts, fallback, preset, preview, project, choose, action })
  const active = panel ? { id: selected } : null
  e.scene = { nodes, links, active, list: e.list }
  if (preview) e.scene.returnTo = 'preset'
  if (active && !preview) Object.assign(e.scene, { overlay, returnTo: pending ? 'line/' + pending.id : anchor })
  return stage(h, self, w.keys, top, world, panel, !e.list && dock, { 'data-routing': '', onKeyDown(ev) {
    if ((ev.ctrlKey || ev.metaKey) && ev.key.toLowerCase() === 'z' && !ev.target.closest('input, select')) {
      ev.preventDefault()
      if (ev.shiftKey ? s.canRedo : s.canUndo) emit({ type: ev.shiftKey ? 'redo' : 'undo' })
    } else e.key(ev)
  } })
}

export const definition = { view, make(self) { return dragRows(self, canvasEngine(self, geometry)) } }
export const routingCanvas = /* @__PURE__ */ dom(definition)
