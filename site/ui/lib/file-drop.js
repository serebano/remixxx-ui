// File drop: a place that takes files by a drop, a paste or a press on its button, and hands them to the host.
// It never draws what it received, reads no file and sends nothing. One definition on core.js; the button is
// that of ui.css (r-button). Styles are in file-drop.css.
import { dom } from './core.js'
import { onReset } from './form-reset.js'
import { glyph } from './glyph.js'
import { labelsFor } from './labels.js'
import { cls } from './spinner.js'

/** Whether a file is of a kind in `accept`, written as for a file input: '.pem,image/*,application/json'. */
export function fits(file, accept) {
  const kinds = String(accept ?? '').toLowerCase().split(',').map(kind => kind.trim()).filter(Boolean), name = file.name.toLowerCase(), type = file.type.toLowerCase()
  return !kinds.length || kinds.some(kind => kind[0] === '.' ? name.endsWith(kind) : kind.endsWith('/*') ? type.startsWith(kind.slice(0, -1)) : type === kind)
}
const WORD = { kind: 'fileKind', size: 'fileSize', count: 'fileCount' }
const has = (event, type) => [...event.dataTransfer?.types ?? []].includes(type)
// A file always; a text only for a host that takes one.
const carries = (event, p) => has(event, 'Files') || !!p.onText && has(event, 'text/plain')

function make(self) {
  // `kept` are the files taken last: with a name the input holds them and nothing else, whatever came after.
  let input = null, inside = 0, kept = []
  function hold(files) {
    if (!input) return
    if (!self.props.name) return void (input.value = '')
    try {
      const data = new DataTransfer
      for (const file of files) data.items.add(file)
      input.files = data.files
    } catch { input.value = '' }
  }
  const show = () => { self.render() }
  function take(list, chosen, folders) {
    const p = self.props, files = [...list ?? []], taken = [], refused = []
    // Nothing is taken, also from a chooser that was open while the part became disabled or was closed without a file.
    if (p.disabled || !files.length) return void (chosen && hold(kept))
    files.forEach((file, i) => {
      const reason = !p.multiple && files.length > 1 ? 'count' : folders?.[i] || !fits(file, p.accept) ? 'kind' : file.size > p.maxSize ? 'size' : ''
      reason ? refused.push({ file, reason }) : taken.push(file)
    })
    const words = labelsFor(p.labels), problem = [...new Set(refused.map(item => words[WORD[item.reason]]))].join(' ')
    // The same error again is told again: a character without width changes the text of the alert.
    e.problem = problem && problem === e.problem ? problem + '\u200b' : problem
    if (taken.length) kept = taken
    // A chooser whose files all pass holds them already.
    if (!chosen || refused.length || !p.name) hold(kept)
    show()
    if (refused.length) p.onRefuse?.(refused)
    if (taken.length) p.onFiles?.(taken)
  }
  // A text goes to the host and nowhere else: it is not drawn, not kept and not named in any message.
  function read(data) {
    const p = self.props, text = !p.disabled && data.getData('text/plain')
    if (text) p.onText(text)
  }
  const e = {
    problem: '', over: false,
    hold(el) { input = el },
    open() { input?.click() },
    chosen(event) { take(event.target.files, true) },
    // Inside the part a file is never opened by the browser, also while the part is disabled.
    enter(event) { if (carries(event, self.props)) { event.preventDefault(); inside++; if (!e.over && !self.props.disabled) { e.over = true; show() } } },
    hover(event) { if (carries(event, self.props)) { event.preventDefault(); event.dataTransfer.dropEffect = self.props.disabled ? 'none' : 'copy' } },
    leave(event) { if (carries(event, self.props) && --inside <= 0) e.end() },
    end() { inside = 0; if (e.over) { e.over = false; show() } },
    drop(event) {
      if (!carries(event, self.props)) return
      event.preventDefault()
      e.end()
      if (!has(event, 'Files')) return read(event.dataTransfer)
      // A folder looks like a file without a kind: the entry says what it is.
      take(event.dataTransfer.files, false, [...event.dataTransfer.items ?? []].filter(item => item.kind === 'file').map(item => item.webkitGetAsEntry?.()?.isDirectory))
    },
    paste(event) {
      const data = event.clipboardData
      if (data?.files.length) { event.preventDefault(); take(data.files) }
      else if (self.props.onText && data?.types.includes?.('text/plain')) { event.preventDefault(); read(data) }
    },
    attach: el => onReset(el, () => input, () => { kept = []; if (e.problem) { e.problem = ''; show() } }),
  }
  return e
}

function view(p, h, self) {
  const e = self.e, id = self.id, error = p.error || e.problem
  return h('div', {
    ref: self.root, id: p.id, className: cls('ui-file-drop', p), role: 'group', 'aria-label': p.label, 'data-over': e.over ? '' : undefined, 'data-invalid': error ? '' : undefined,
    'data-disabled': p.disabled ? '' : undefined, onDragEnter: e.enter, onDragOver: e.hover, onDragLeave: e.leave, onDrop: e.drop, onPaste: e.paste,
  },
    p.text != null ? h('span', { key: 't', id: id + '-t', className: 'ui-file-drop-text' }, p.text) : null,
    h('button', { key: 'b', type: 'button', className: 'r-button', 'data-tone': 'neutral', disabled: p.disabled || undefined, 'aria-describedby': id + '-t ' + id + '-h ' + id + '-e', onClick: e.open },
      glyph(h, p.glyph || 'upload', 16), p.action),
    h('input', { key: 'i', ref: e.hold, type: 'file', hidden: true, tabIndex: -1, name: p.name, accept: p.accept, multiple: p.multiple || undefined, disabled: p.disabled || undefined, onChange: e.chosen }),
    p.hint != null ? h('span', { key: 'h', id: id + '-h', className: 'ui-file-drop-hint' }, p.hint) : null,
    // What the host says about what it took, and what was refused and why. Both are read when they change.
    h('span', { key: 's', className: 'ui-file-drop-status', role: 'status' }, p.status),
    h('span', { key: 'e', id: id + '-e', className: 'ui-file-drop-error', role: 'alert' }, error))
}

export const definition = { view, make, defaults: { maxSize: Infinity } }
export const fileDrop = /* @__PURE__ */ dom(definition)
