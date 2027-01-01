import './held-key.js'

export function inspector(c) {
  const { h, self, s, w, selected: id, anchor, emit, move, change, button, toggle, ic, name, destinations,
    dest, label, facts, fallback, preset, preview, project, choose, action } = c
  const e = self.e, close = () => e.choose(null)
  const done = fn => () => { close(); fn() }
  const text = value => value && h('p', null, value)
  const line = (title, control) => h('div', { className: 'line' }, h('span', null, title), control)
  const warning = value => value && h('p', { className: 'leave' }, ic(preview ? 'lock' : 'external', 14), h('span', null, value))
  const item = (title, fn, checked, detail, disabled, changed) => button(name(title, detail, changed), fn,
    { className: 'mi', disabled }, h('span', null, title, detail && h('small', null, detail)),
    (checked || changed) && h('span', { className: 'e' }, checked && ic('check'), changed))
  const list = children => h('ul', { className: 'list' }, children)
  const heading = title => h('h3', null, title)
  function pop(title, ...body) {
    return h('dialog', { key: id, open: true, id: self.id + '-panel', 'aria-label': title,
      className: 'hc-panel panel pop', tabIndex: -1, 'data-pop': id, 'data-anchor': anchor,
      onKeyDown(event) {
        if (!['ArrowDown', 'ArrowUp'].includes(event.key)) return
        const items = [...event.currentTarget.querySelectorAll('.mi')].filter(el => !el.disabled)
        if (!items.length) return
        event.preventDefault()
        const i = items.indexOf(event.target)
        const next = event.key === 'ArrowDown' ? i + 1 : (i <= 0 ? items.length : i) - 1
        items[next % items.length].focus()
      } }, body)
  }
  function panel(title, ...body) {
    const content = [h('header', null, preview && ic('route'), h('h2', null, title),
      button(w.close, close, { className: 'ib sm' }, ic('close', 14))),
      h('div', { key: id, className: 'content' }, body)]
    if (!preview) return pop(title, content)
    return h('div', { key: 'panel', id: self.id + '-panel', role: 'dialog', 'aria-label': title,
      className: 'hc-panel panel', tabIndex: -1, 'data-side': 'end' }, content)
  }
  function select(title, choices, value, onChange) {
    const current = value ?? ''
    return h('span', { className: 'sel' }, h('select', { 'aria-label': title, value: current,
      ref: self.dom ? el => { if (el) el.value = current } : undefined,
      onChange: event => {
        const requested = event.target.value
        if (self.dom) event.target.value = current
        onChange(requested)
      } },
      choices.map(x => h('option', { key: x.id, value: x.id }, x.label))), ic('chevronDown'))
  }
  function entry(title, submit, initial = '', submitLabel = w.add) {
    let input
    const accept = () => {
      const value = input.value.trim()
      if (!value) return input.focus()
      input.value = ''
      submit(value)
    }
    return h('div', { className: 'addrow' }, h('input', { className: 'inp', placeholder: title, 'aria-label': title,
      ...self.dom ? {} : { defaultValue: initial },
      ref: el => { input = el; if (el && self.dom && !el.hasAttribute('data-init')) {
        el.setAttribute('data-init', '')
        el.value = initial
      } },
      onKeyDown: ev => { if (ev.key === 'Enter' && !ev.isComposing) { ev.preventDefault(); accept() } } }),
      button(submitLabel, accept, { className: 'btn primary' }))
  }
  function field(f) {
    const { type, id, value, label: title } = f
    const update = value => emit({ type, id, value })
    if (type === 'threshold') return h('section', { key: id }, line(title, h('output', null, value, f.unit)),
      h('input', { type: 'range', 'aria-label': title, min: f.min, max: f.max, value, onChange: ev => update(Number(ev.target.value)) }))
    if (type === 'toggle') return line(title, toggle(title, value, change('field', id)))
    if (type === 'choice') return line(title, select(title, f.options, value, update))
    return h('section', { key: id }, heading(title),
      h('div', { className: 'tags' }, value.map((v, i) => button(name(w.remove, v),
        () => update(value.filter((_, j) => i !== j)), { className: 'tag', key: i }, v, ic('close', 12)))),
      entry(title, word => update([...value, word])))
  }
  const options = destinations.map(d => ({ id: d.id, label: label(d) }))
  const zero = title => ({ id: '', label: title })
  const assign = (r, to) => emit({ type: 'set-line', id: r.id, to: to || null })
  const target = r => line(r.label, select(name(r.label, w.first), [zero(w.noLine), ...options], r.to, to => assign(r, to)))
  function arrows(title, i, length, fn) {
    return [-1, 1].map(d => button(name(d < 0 ? w.moveUp : w.moveDown, title), () => fn(i + d),
      { key: d, className: 'ib', disabled: i + d < 0 || i + d >= length }, ic(d < 0 ? 'arrowUp' : 'arrowDown')))
  }
  function order(ids, kind = null) {
    const set = next => fallback(kind, next)
    return [list(ids.map((key, i) => {
      const title = label(dest(key))
      return h('li', { key }, h('span', null, (i + 1) + '. ', title), arrows(title, i, ids.length, index => {
        const next = [...ids]
        next.splice(index, 0, ...next.splice(i, 1))
        set(next)
      }), button(name(w.remove, title), () => set(ids.filter(x => x !== key)), { className: 'ib' }, ic('close')))
    })), line(w.add, select(s.cards.fallback.label, [zero(w.add), ...options.filter(x => !ids.includes(x.id))],
      '', key => { if (key) set([...ids, key]) }))]
  }
  const allow = d => d.permission && h('section', { key: d.id }, warning(d.permission.warning),
    line(d.label, toggle(name(w.allow, d.label), d.permission.allowed, change('permission', d.id))))
  function rules() {
    const draft = e.rule || { kind: s.kinds[0]?.id, difficulty: '', to: destinations[0]?.id }
    const pick = (key, title, options) => line(title, select(title, options, draft[key], value => {
      e.rule = { ...draft, [key]: value }
      self.render()
    }))
    return [list(s.rules.map(r => h('li', { key: r.id }, h('span', null, r.label, ' → ', label(dest(r.to))),
      button(name(w.remove, r.label), () => emit({ type: 'rule', action: 'remove', id: r.id }),
        { className: 'ib' }, ic('close'))))),
      pick('kind', s.cards.kinds.label, s.kinds), pick('difficulty', s.cards.difficulty.label, [zero(w.any), ...s.difficulty]),
      pick('to', w.destination, options), button(w.addRule, () => emit({ type: 'rule', action: 'add', ...draft,
        difficulty: draft.difficulty || null }), { className: 'btn primary', disabled: !dest(draft.to) || !s.kinds.some(k => k.id === draft.kind) })]
  }
  if (id === 'allowLine') {
    const pending = s.pendingLine, d = dest(pending?.to)
    if (!pending || !d?.permission || d.permission.allowed) return null
    return pop(pending.title, h('h2', null, pending.title), warning(d.permission.warning), h('div', { className: 'acts' },
      button(pending.cancel, close), button(pending.accept, done(() =>
        emit({ type: 'confirm-line', id: pending.id, to: d.id })), { className: 'btn primary' })))
  }
  if (id === 'help') return panel(w.help, text(w.keys))
  if (id === 'project') return panel(w.project, [zero(w.noProject), ...s.projects].map(x =>
    item(x.label, done(() => emit({ type: 'project', id: x.id || null })), (s.project || '') === x.id,
      s.presets.find(p => p.id === (x.preset || s.defaultPreset))?.label)))
  if (id === 'preset') {
    const count = s.projects.filter(p => (p.preset ?? s.defaultPreset) === s.preset).length
    return pop(w.preset, [false, true].map(ready => h('section', { key: String(ready) },
      heading(ready ? w.ready : w.own), s.presets.filter(p => !!p.ready === ready).map(p =>
        item(p.label, choose('preview/' + p.id), p.id === s.preset, p.description, false,
          p.changed && w.changed.toLocaleLowerCase())))),
      h('div', { className: 'msep' }),
      preset && !preset.ready && item(w.save, done(() => action('save')), false,
        'Takes effect in ' + count + (count === 1 ? ' project' : ' projects'), !preset.changed),
      item(w.saveAs, choose('saveAs'), false, preset?.ready && 'A ready set stays as it is'))
  }
  const use = (project, id) => emit({ type: 'preset', action: 'use', project, id: id || null })
  if (id === 'counts') return panel(w.counts, text(w.nextMessage),
    line(w.everywhere, select(w.everywhere, s.presets, s.defaultPreset, id => use(null, id))),
    s.projects.map(p => line(p.label, select(p.label, [zero(w.inherit), ...s.presets], p.preset, id => use(p.id, id)))))
  if (preview) return panel(preview.label, text(preview.description), heading(w.preview),
    list(preview.preview?.changes.map((v, i) => h('li', { key: i }, v))), warning(preview.preview?.warning),
    heading(w.counts), text('Now: ' + (preview.usedIn?.join(', ') || 'not in use') + '.'),
    h('div', { className: 'acts' }, button(w.cancel, close), button(w.open, done(() => action('open', preview.id))),
      button(name(w.use, project?.label || w.everywhere), done(() => use(s.project, preview.id)), { className: 'btn primary' },
        w.use + (project ? ' in ' + project.label : ' ' + w.everywhere.toLocaleLowerCase()))))
  if (id === 'more') return panel(w.more, ['save', 'saveAs', 'revert', 'rename', 'duplicate', 'delete', 'usedIn', 'export', 'import', 'reset'].map(key =>
    item(w[key], ['saveAs', 'rename', 'duplicate', 'delete', 'usedIn'].includes(key) ? choose(key) :
      done(() => key === 'reset' ? emit({ type: 'reset' }) : action(key)), false, null,
    (preset?.ready && ['save', 'rename', 'delete'].includes(key)) || (!preset?.changed && ['save', 'revert'].includes(key)))))
  if (['rename', 'duplicate', 'saveAs'].includes(id)) return panel(w[id], text(w.nextMessage),
    entry(w.name, value => { close(); emit({ type: 'preset', action: id, id: s.preset, name: value }) }, preset?.label, w.save))
  if (id === 'usedIn' || id === 'delete') return panel(w[id], text(preset?.label), heading(w.usedIn),
    text(preset?.usedIn?.join(', ')), id === 'delete' && button(w.delete, done(() => action('delete')), { className: 'btn danger', disabled: preset?.ready }))

  const lines = [...s.kinds, ...s.difficulty, ...s.rules]
  const source = lines.find(r => 'line/' + r.id === id)
  if (source) return panel(source.label, item(w.noLine, done(() => assign(source, null)), !source.to),
    s.groups.map(g => h('section', { key: g.label }, heading(g.label), text(g.warning),
      g.destinations.map(d => item(label(d), done(() => assign(source, d.id)), source.to === d.id)))))
  const kind = s.kinds.find(x => x.id === id), criterion = s.criteria.find(x => x.id === id)
  const group = id === 'addRule' || s.rules.some(x => x.id === id) ? 'rules'
    : id === 'none' || id.startsWith('fallback/') ? 'fallback'
    : s.difficulty.some(x => x.id === id) ? 'difficulty' : id
  const card = kind || criterion || dest(id) || (Object.hasOwn(s.cards, group) && s.cards[group])
  if (!card) return null
  const index = s.criteria.indexOf(criterion)
  return panel(card.label, text(card.description), facts(card), card.fields?.map(field),
    group === 'message' && [text(s.message), line(w.picture, toggle(w.picture, s.picture, value => emit({ type: 'picture', value }))),
      line(w.project, button(project?.label || w.noProject, choose('project')))],
    group === 'kinds' && s.kinds.map(target),
    kind && [target(kind), line(w.keep, toggle(w.keep, !!kind.keep, change('keep', kind.id))),
      heading(s.cards.fallback.label), line(w.custom, toggle(w.custom, kind.fallback != null,
        value => fallback(kind.id, value ? [...s.fallback] : null))), kind.fallback && order(kind.fallback, kind.id)],
    group === 'difficulty' && [s.thresholds.map(field), s.difficulty.map(target)],
    group === 'rules' && rules(),
    group === 'criteria' && text(w.keys),
    criterion && [criterion.fixed ? text(w.always) : line(card.label, toggle(card.label, card.enabled, change('criterion', id))),
      line(String(index + 1), arrows(card.label, index, s.criteria.length, to => move('criteria', index, to)))],
    group === 'fallback' && order(s.fallback),
    group === 'destinations' && destinations.map(allow),
    dest(id) && [allow(card), text(card.usage?.label), heading(w.first), text(lines.filter(x => x.to === id).map(x => x.label).join(', '))],
    group === 'answer' && [s.trial ? s.trial.steps.map((step, i) => h('section', { key: i },
      heading(step.title), list(step.attempts.map((a, j) => h('li', { key: j, 'data-t': a.outcome === 'answered' ? 'ok' : 'skip' },
        h('span', null, dest(a.destination)?.label || a.destination, h('br'), h('small', null, a.reason))))),
      text(step.answer))) : text(w.waiting), text(w.trial)])
}
