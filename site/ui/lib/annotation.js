// Annotation: the floating controls for marking a page that is shown beside them. A round button, a grip that moves a
// control by keys or by dragging, an inspector of six style values, an editor for the note of one element, the bar of
// the whole session, and the review of what is about to happen. Six definitions on core.js. The host owns every value and every effect. Styles are in annotation.css.
import { dom } from './core.js'
import { held } from './held-key.js'
import { glyph } from './glyph.js'
import { actionData, cls, rootRef, spin, typedOf } from './spinner.js'

const list = content => content == null || content === false || content === '' ? [] : Array.isArray(content) ? content : [content]

/** A round button of 28 with a sign: `selected` has a fill, `primary` the action colour and a white sign, `destructive` a red sign. */
function roundButton(h, a, more) {
  const typed = typedOf(a), locked = a.disabled === true
  return h('button', {
    key: more?.key ?? a.id, ref: more?.ref, id: more?.id, type: 'button', className: more?.className || 'ui-annotate-button', 'data-kind': a.primary ? 'primary' : a.destructive ? 'destructive' : undefined, tabIndex: 0,
    'aria-label': a.label, title: a.label, 'aria-pressed': a.selected == null ? undefined : a.selected ? 'true' : 'false', disabled: locked, ...(typed ? actionData(typed.action, typed.args) : null),
    onClick: event => { if (!locked && !(event?.detail > 1)) typed ? a.onPress?.(typed) : a.onPress?.() },
  }, glyph(h, a.glyph, 14))
}
function buttonView(p, h, self) {
  return roundButton(h, p, { ref: rootRef(p, self), id: p.id, className: cls('ui-annotate-button', p) })
}

// The grip: six dots. The arrow keys move by 12, with Shift by 1; Home, Enter and a double press put the control back.
function gripMake(self) {
  let from = null
  const P = () => self.props
  const move = (x, y) => P().onMove?.(x, y)
  return {
    key(event) {
      const step = event.shiftKey ? 1 : 12, by = { ArrowLeft: [-step, 0], ArrowRight: [step, 0], ArrowUp: [0, -step], ArrowDown: [0, step] }[event.key]
      if (by) { event.preventDefault(); move(by[0], by[1]) }
      else if (event.key === 'Home' || event.key === 'Enter') { event.preventDefault(); P().onReset?.() }
    },
    down(event) {
      if (event.button) return
      from = { x: event.clientX, y: event.clientY, id: event.pointerId, moved: false }
      event.currentTarget.setPointerCapture?.(event.pointerId)
    },
    drag(event) {
      if (!from || event.pointerId !== from.id) return
      const x = event.clientX - from.x, y = event.clientY - from.y
      // A press that moves less than 2 is no drag.
      if (!from.moved && Math.hypot(x, y) < 2) return
      from.moved = true
      from.x = event.clientX
      from.y = event.clientY
      move(x, y)
    },
    up(event) { if (from && event.pointerId === from.id) from = null },
    twice() { P().onReset?.() },
  }
}
function gripView(p, h, self) {
  const e = self.e, name = (p.labels?.move || 'Move') + ' ' + p.title
  return h('button', {
    ref: self.root, id: p.id, type: 'button', className: cls('ui-annotate-grip', p), 'data-horizontal': p.horizontal ? '' : undefined, tabIndex: 0, 'aria-label': name,
    'aria-description': p.labels?.hint || 'Arrow keys move it, Home puts it back.', title: name + '. ' + (p.labels?.help || 'Use arrow keys or drag. Double-click to reset.'),
    onKeyDown: e.key, onPointerDown: e.down, onPointerMove: e.drag, onPointerUp: e.up, onPointerCancel: e.up, onDoubleClick: e.twice,
  }, Array.from({ length: 6 }, (_, n) => h('span', { key: n, className: 'ui-annotate-dot', 'aria-hidden': 'true' })))
}

const WEIGHTS = ['100', '200', '300', '400', '500', '600', '700', '800', '900']
const FIELDS = [
  ['color', 'Text colour', 'color'], ['backgroundColor', 'Background', 'color'], ['opacity', 'Opacity', 'number', 0.01, 0, 1],
  ['fontFamily', 'Font', 'choice'], ['fontSize', 'Size', 'number', 0.5, 8, 72, 'px'], ['fontWeight', 'Weight', 'choice'],
]
const tidy = value => String(Math.round(value * 100) / 100)

function inspectorView(p, h, self) {
  const values = p.values || {}, invalid = p.invalid || {}, words = p.labels || {}, set = (name, value) => p.onChange?.(name, value)
  // The arrow keys step a number, inside its range; other keys are the field's.
  const step = (event, name, by, low, high) => {
    const way = { ArrowUp: 1, ArrowDown: -1 }[event.key], now = Number(values[name])
    if (!way || event.shiftKey || event.altKey || event.metaKey || event.ctrlKey || values[name] === '' || !Number.isFinite(now)) return
    event.preventDefault()
    set(name, tidy(Math.min(high, Math.max(low, (Math.round(now / by) + way) * by))))
  }
  const input = (name, title, more) => h('input', { key: 'i', type: 'text', className: 'ui-annotate-input', value: values[name] ?? '', placeholder: words.default || 'Default', 'aria-label': title, 'aria-invalid': invalid[name] ? 'true' : undefined,
    spellCheck: 'false', autoComplete: 'off', onChange: event => set(name, event.target.value), ...more })
  return h('div', { ref: rootRef(p, self), id: p.id, className: cls('ui-annotate-inspector', p), role: 'group', 'aria-label': p.label || p.title },
    h('div', { key: 'h', className: 'ui-annotate-inspector-head' },
      h('span', { key: 't', className: 'ui-annotate-inspector-title' }, p.title),
      p.onReset ? roundButton(h, { id: 'reset', glyph: 'reset', label: words.reset || 'Reset style', onPress: p.onReset }, { key: 'r' }) : null,
      list(p.grip)),
    h('div', { key: 'b', className: 'ui-annotate-fields' }, FIELDS.map(([name, word, kind, by, low, high, unit]) => {
      const title = words[name] || word, hex = /^#[0-9a-f]{6}$/i.test(values[name] || '') ? values[name] : '#000000'
      const choices = name === 'fontFamily' ? p.fonts || [] : WEIGHTS
      return h('div', { key: name, className: 'ui-annotate-field', 'data-field': name, 'data-rule': name === 'fontFamily' ? '' : undefined },
        h('div', { key: 'r', className: 'ui-annotate-field-row' },
          h('span', { key: 'l', className: 'ui-annotate-field-label', 'aria-hidden': 'true' }, title),
          h('span', { key: 'c', className: 'ui-annotate-field-box', 'data-narrow': kind === 'number' ? '' : undefined, 'data-invalid': invalid[name] ? '' : undefined },
            kind === 'color' ? h('input', { key: 's', type: 'color', className: 'ui-annotate-swatch', value: hex, 'aria-label': title + ' ' + (words.swatch || 'swatch'), onChange: event => set(name, event.target.value.toUpperCase()) }) : null,
            kind === 'choice'
              ? h('select', { key: 'i', className: 'ui-annotate-select', value: values[name] ?? '', 'aria-label': title, onChange: event => set(name, event.target.value) },
                h('option', { key: '', value: '' }, words.choose || 'Choose…'), choices.map(choice => h('option', { key: choice, value: choice }, choice)))
              : input(name, title, kind === 'number' ? { inputMode: 'decimal', onKeyDown: event => step(event, name, by, low, high) } : null),
            unit ? h('span', { key: 'u', className: 'ui-annotate-unit', 'aria-hidden': 'true' }, unit) : null)),
        invalid[name] ? h('p', { key: 'e', className: 'ui-annotate-field-error', role: 'alert' }, invalid[name]) : null)
    })))
}

function editorView(p, h, self) {
  const words = p.labels || {}, text = p.text ?? '', limit = p.limit ?? 2000, over = text.length > limit, voice = p.voice, phase = voice?.phase || 'idle'
  const act = (id, glyphName, label, more) => roundButton(h, { id, glyph: glyphName, label, onPress: () => p.onAction?.(id), ...more }, { key: id })
  const submit = event => {
    if (event.key !== 'Enter' || event.shiftKey || event.altKey || event.isComposing) return
    event.preventDefault()
    if (p.ready !== false && !over) p.onAction?.('commit')
  }
  const dictating = phase !== 'idle'
  return h('div', { ref: rootRef(p, self), id: p.id, className: cls('ui-annotate-editor', p), role: 'group', 'aria-label': p.label || words.editor || 'Annotation', 'aria-busy': p.busy ? 'true' : undefined, 'data-busy': p.busy ? '' : undefined,
    onKeyDown: event => { held(event); if (event.key === 'Escape') { event.stopPropagation(); p.onAction?.(dictating ? 'voiceCancel' : 'cancel') } } },
  dictating
    ? h('div', { key: 'v', className: 'ui-annotate-voice', 'data-phase': phase },
      act('voiceCancel', 'close', words.voiceCancel || 'Cancel dictation'),
      phase === 'recording'
        ? [h('span', { key: 'w', className: 'ui-annotate-wave', role: 'img', 'aria-label': (words.recording || 'Recording') + (voice.duration ? ', ' + voice.duration : '') },
          (voice.levels || []).map((level, n) => h('span', { key: n, style: { '--ui-annotate-level': String(Math.min(1, Math.max(0.08, Number(level) || 0))) } }))),
        act('voiceFinish', 'check', words.voiceFinish || 'Finish dictation', { primary: true })]
        : phase === 'review'
          ? [h('p', { key: 't', className: 'ui-annotate-transcript', tabIndex: 0 }, voice.transcript || ''), act('voiceInsert', 'check', words.voiceInsert || 'Insert transcript', { primary: true })]
          : [h('span', { key: 's', className: 'ui-annotate-working', role: 'status' }, spin(h, 14), voice.message || words.transcribing || 'Transcribing…')])
    : [h('div', { key: 'w', className: 'ui-annotate-writing' },
      p.canStyle === false ? null : act('style', 'sliders', words.style || 'Edit style', { selected: p.expanded === true }),
      h('textarea', { key: 't', className: 'ui-annotate-text', rows: 1, value: text, placeholder: words.placeholder || 'Describe these changes…', 'aria-label': words.note || 'Describe these changes', 'aria-invalid': over ? 'true' : undefined,
        disabled: p.busy === true, onChange: event => p.onText?.(event.target.value), onKeyDown: submit })),
    p.expanded && p.canStyle !== false ? h('div', { key: 'i', className: 'ui-annotate-editor-inspector' }, list(p.inspector)) : null,
    over ? h('p', { key: 'o', className: 'ui-annotate-editor-error', role: 'alert' }, words.tooLong || 'Shorten your note to ' + limit.toLocaleString('en-US') + ' characters.')
      : !p.expanded && p.incomplete && p.canStyle !== false ? h('button', { key: 'c', type: 'button', className: 'ui-annotate-editor-check', tabIndex: 0, onClick: () => p.onAction?.('style') }, words.check || 'Check style values') : null,
    h('div', { key: 'f', className: 'ui-annotate-editor-foot' },
      h('button', { key: 'cancel', type: 'button', className: 'ui-annotate-cancel', tabIndex: 0, 'aria-label': words.cancelName || 'Cancel annotation', onClick: () => p.onAction?.('cancel') }, words.cancel || 'Cancel'),
      p.saved ? act('delete', 'trash', words.delete || 'Delete annotation', { destructive: true }) : null,
      h('span', { key: ' room', className: 'ui-annotate-room' }),
      p.canPicture || p.picture ? act('picture', p.picture ? 'circleCheck' : 'image', words.picture || 'Include screenshot', { selected: p.picture === true, disabled: !p.canPicture && !p.picture }) : null,
      p.canDictate ? act('voice', 'mic', words.voice || 'Dictate this note') : null,
      act('commit', 'arrowUp', p.review ? words.review || 'Review annotation' : words.save || 'Save annotation', { primary: true, disabled: p.ready === false || over }))])
}

function barView(p, h, self) {
  const words = p.labels || {}, act = (id, glyphName, label, more) => roundButton(h, { id, glyph: glyphName, label, onPress: () => p.onAction?.(id), ...more }, { key: id })
  return h('div', { ref: rootRef(p, self), id: p.id, className: cls('ui-annotate-bar', p), 'data-compact': p.compact ? '' : undefined, role: 'toolbar', 'aria-label': p.label || words.bar || 'Annotate', onKeyDown: held },
    list(p.grip),
    p.title ? h('span', { key: 't', className: 'ui-annotate-bar-title' }, p.title) : null,
    act('select', 'target', p.selecting ? words.pause || 'Pause selection' : words.select || 'Select element', { selected: p.selecting === true }),
    act('hide', p.hidden ? 'eye' : 'eyeOff', p.hidden ? words.show || 'Show annotations' : words.hide || 'Hide annotations', { selected: p.hidden === true }),
    act('compare', 'diff', p.comparing ? words.changes || 'Show changes' : words.compare || 'Compare original', { selected: p.comparing === true }),
    p.canUndo ? act('undo', 'undo', words.undo || 'Undo local style') : null,
    act('clear', 'trash', words.clear || 'Delete all annotations', { destructive: true, disabled: p.canClear === false }),
    h('button', { key: 'send', type: 'button', className: 'ui-annotate-send', tabIndex: 0, disabled: p.canSend === false, 'aria-keyshortcuts': p.sendKeys, title: p.sendShortcut ? (words.send || 'Send') + ' (' + p.sendShortcut + ')' : undefined,
      onClick: event => { if (!(event?.detail > 1)) p.onAction?.('send') } }, p.count ? (words.send || 'Send') + ' ' + p.count : words.send || 'Send'),
    act('close', 'close', words.close || 'Close Annotate'))
}

// The review: what is about to happen, in words, with what it concerns, before anything is written, sent or removed. The host shows it in
// a dialog and owns the kind, the texts of the notes, the lines of the change and every effect.
const REVIEW = {
  discard: ['Discard unsaved changes?', 'Discard', 'The open draft will be discarded. Saved annotations stay with the project.', true],
  clear: ['Delete all annotations?', 'Delete all', 'All saved annotations and their temporary styles will be removed.', true],
  remove: ['Delete annotation?', 'Delete', 'This note and its temporary style will be removed.', true],
  retarget: ['Use the new element?', 'Use element', 'The original element is no longer available. Move the draft to this selection? Any previous screenshot will be removed.'],
  styles: ['Keep this style change', 'Review CSS…', 'Save a note for Chat or review a local CSS change. Nothing has been written or sent.'],
  apply: ['Apply local style?', 'Apply', 'Only the stylesheet below will change. You can undo the edit from Preview.'],
  send: ['Send annotations to Chat?', 'Send', 'Review the notes and any screenshots for this project before sending.'],
}
/** The lines of a change between two texts that differ in one place: the lines around it, the old ones marked '-' and the new ones '+'. */
export function changeLines(before, after, context = 3) {
  const a = String(before ?? '').split('\n'), b = String(after ?? '').split('\n')
  let start = 0, end = 0
  while (start < a.length && start < b.length && a[start] === b[start]) start++
  while (end < a.length - start && end < b.length - start && a[a.length - 1 - end] === b[b.length - 1 - end]) end++
  if (start === a.length && start === b.length) return []
  const plain = text => ({ text })
  return [...a.slice(Math.max(0, start - context), start).map(plain), ...a.slice(start, a.length - end).map(text => ({ mark: '-', text })),
    ...b.slice(start, b.length - end).map(text => ({ mark: '+', text })), ...a.slice(a.length - end, a.length - end + context).map(plain)]
}
function reviewView(p, h, self) {
  const words = p.labels || {}, kind = REVIEW[p.kind] ? p.kind : 'discard', [title, action, detail, destructive] = REVIEW[kind], busy = p.busy === true
  const id = (p.id || 'ui-annotate-review') + '-title'
  const press = name => event => { if (!busy && !(event?.detail > 1)) p.onAction?.(name) }
  const summary = (note, key) => h('div', { key, className: 'ui-annotate-note' },
    h('code', { key: 's', className: 'ui-annotate-target' }, note.short),
    note.change ? h('span', { key: 'c', className: 'ui-annotate-change' }, note.change) : null,
    FIELDS.map(([name, field]) => note.edits?.[name] == null || note.edits[name] === '' ? null
      : h('span', { key: name, className: 'ui-annotate-edit' }, (words[name] || field) + ' → ' + note.edits[name] + (name === 'fontSize' ? ' px' : ''))),
    note.picture ? h('img', { key: 'p', className: 'ui-annotate-shot', src: note.picture, alt: words.screenshot || 'Attached screenshot' }) : null)
  const plan = p.plan
  return h('div', { ref: rootRef(p, self), id: p.id, className: cls('ui-annotate-review', p), 'data-kind': kind, role: 'group', 'aria-labelledby': id, 'aria-busy': busy ? 'true' : undefined },
    h('h2', { key: 't', id, className: 'ui-annotate-review-title' }, words[kind + 'Title'] || title),
    p.project ? h('span', { key: 'p', className: 'ui-annotate-review-project', title: p.project }, p.project) : null,
    h('p', { key: 'd', className: 'ui-annotate-review-detail' }, words[kind + 'Detail'] || detail),
    kind === 'retarget' && p.target ? h('code', { key: 'g', className: 'ui-annotate-target', 'data-lines': '3' }, p.target) : null,
    kind === 'styles' && p.note ? summary(p.note, 'n') : null,
    kind === 'apply' && plan ? h('figure', { key: 'f', className: 'ui-annotate-plan' },
      h('figcaption', { key: 'c' }, plan.path),
      h('pre', { key: 'l', tabIndex: 0, 'aria-label': (words.changeIn || 'Change in') + ' ' + plan.path },
        (plan.lines || changeLines(plan.before, plan.after)).map((line, i) => h('span', { key: i, 'data-mark': line.mark === '+' ? 'add' : line.mark === '-' ? 'remove' : undefined },
          (line.mark === '+' || line.mark === '-' ? line.mark : ' ') + ' ' + line.text + '\n')))) : null,
    kind === 'send' && p.notes?.length ? h('ol', { key: 'o', className: 'ui-annotate-notes', tabIndex: 0, 'aria-label': words.notes || 'Notes to send' },
      p.notes.map((note, i) => h('li', { key: note.id ?? i }, h('span', { key: 'n', className: 'ui-annotate-pin', 'aria-hidden': 'true' }, String(i + 1)), summary(note, 's')))) : null,
    p.message ? h('p', { key: 'm', className: 'ui-annotate-review-message', role: 'alert' }, p.message) : null,
    h('div', { key: 'a', className: 'ui-annotate-review-actions' },
      busy ? h('span', { key: 'w', className: 'ui-annotate-working', role: 'status', 'aria-label': words.working || 'Working' }, spin(h, 14)) : null,
      h('span', { key: 's', className: 'ui-annotate-review-space' }),
      h('button', { key: 'cancel', type: 'button', className: 'r-button', tabIndex: 0, disabled: busy, onClick: press('cancel') }, words.cancel || 'Cancel'),
      kind === 'styles' ? h('button', { key: 'save', type: 'button', className: 'r-button', tabIndex: 0, disabled: busy, onClick: press('save') }, words.save || 'Save note') : null,
      h('button', { key: 'confirm', type: 'button', className: 'r-button', 'data-tone': destructive ? 'danger' : 'primary', 'data-kind': destructive ? 'destructive' : undefined, tabIndex: 0, disabled: busy, onClick: press('confirm') },
        words[kind + 'Action'] || action)))
}

export const buttonDefinition = { view: buttonView }
export const gripDefinition = { view: gripView, make: gripMake }
export const inspectorDefinition = { view: inspectorView }
export const editorDefinition = { view: editorView }
export const barDefinition = { view: barView }
export const reviewDefinition = { view: reviewView }
export const definition = barDefinition
export const annotationButton = /* @__PURE__ */ dom(buttonDefinition)
export const annotationGrip = /* @__PURE__ */ dom(gripDefinition)
export const annotationInspector = /* @__PURE__ */ dom(inspectorDefinition)
export const annotationEditor = /* @__PURE__ */ dom(editorDefinition)
export const annotationBar = /* @__PURE__ */ dom(barDefinition)
export const annotationReview = /* @__PURE__ */ dom(reviewDefinition)
