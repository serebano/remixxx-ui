// Form field: a control with its label, hint and error. One definition on core.js. The engine only
// tells the platform about the error and, in DOM, keeps a custom control linked.
import { dom } from './core.js'
import { resultLine } from './result-line.js'

const LABELABLE = 'input,select,textarea,button,meter,output,progress'

function make(self) {
  const e = {
    custom: undefined,
    quiet(event) { event.preventDefault() },
    change(event) { self.props.onChange?.(event.target.value) },
    commit() {
      const root = self.el, p = self.props, link = e.link
      if (!root) return
      if (!p.control) return void root.querySelector('.ui-field-input')?.setCustomValidity?.(p.error || '')
      // A group, such as two thumbs on one track, is not named by the <label>: it takes the label's ID.
      const group = root.querySelector(`[id="${link.id}"][role=group]`)
      if (group && !group.hasAttribute('aria-labelledby')) group.setAttribute('aria-labelledby', self.id + '-l')
      if (!self.dom) return
      const frame = root.querySelector('.ui-field-frame'), find = () => frame.querySelector(`[id="${link.id}"]`)
      let target = find()
      if (!target) {
        const given = e.custom?.nodeType === 1 ? e.custom : frame.querySelector(':scope > :not(.ui-field-affix)')
        target = given?.matches(LABELABLE) ? given : given?.querySelector(LABELABLE)
        if (target) target.id = link.id
        else if (given) { given.setAttribute('role', 'group'); given.setAttribute('aria-labelledby', self.id + '-l'); target = given }
      }
      for (const key of ['aria-describedby', 'aria-invalid', 'aria-required']) link[key] == null ? target?.removeAttribute(key) : target?.setAttribute(key, link[key])
    },
  }
  return e
}

function view(p, h, self) {
  const e = self.e, id = self.id, error = p.error || ''
  const link = e.link = { id: id + '-c' }
  // A result stands where the hint under the control is, and is then what describes the control.
  const result = p.result, line = result !== undefined ? resultLine(h, result, id + '-r') : null, over = line && p.hint && p.hintPlace !== 'above'
  const described = [p.hint && !(result && over) && id + '-h', result && id + '-r', error && id + '-e'].filter(Boolean).join(' ')
  if (described) link['aria-describedby'] = described
  if (error) link['aria-invalid'] = true
  if (p.required) link['aria-required'] = true
  // In DOM the control of the host is made once and then kept in step by the engine.
  const control = !p.control ? h(p.rows ? 'textarea' : 'input', {
    key: 'c', id: link.id, className: 'ui-field-input', ...(p.rows ? { rows: p.rows } : { type: p.type || 'text' }), name: p.name, placeholder: p.placeholder, autoComplete: p.autocomplete,
    autoCapitalize: p.autoCapitalize, autoCorrect: p.autoCorrect == null ? undefined : p.autoCorrect ? 'on' : 'off', spellCheck: p.spellCheck == null ? undefined : String(!!p.spellCheck),
    required: p.required || undefined, disabled: p.disabled || undefined, 'data-autofocus': p.autofocus ? '' : undefined,
    'aria-describedby': link['aria-describedby'], 'aria-invalid': error ? 'true' : undefined,
    ...(p.value === undefined ? null : { value: p.value }), onChange: e.change, onInvalid: e.quiet,
  }) : self.dom ? e.custom ??= p.control(link) : p.control(link)
  return h('div', { ref: self.root, id: p.id, className: p.className ? 'ui-field ' + p.className : 'ui-field', 'data-invalid': error ? '' : undefined, 'data-disabled': p.disabled ? '' : undefined, 'data-custom': p.control ? '' : undefined, 'data-label': p.labelHidden ? 'spoken' : undefined, 'data-code': p.code ? '' : undefined, 'data-rows': p.rows, 'data-height': p.height, 'data-hint': p.hint && p.hintPlace === 'above' ? 'above' : undefined, style: p.gap != null || p.height && ![32, 36, 40, 48].includes(p.height) ? { ...(p.gap != null && { '--ui-field-gap': p.gap + 'px' }), ...(p.height && { '--ui-field-h': p.height + 'px' }) } : undefined },
    h('label', { key: 'l', id: id + '-l', className: 'ui-field-label', htmlFor: link.id }, p.label, p.required && h('span', { className: 'ui-field-mark', 'aria-hidden': 'true' }, ' *')),
    h('div', { key: 'f', className: 'ui-field-frame' },
      p.prefix != null && h('span', { key: 'p', className: 'ui-field-affix' }, p.prefix),
      control,
      p.suffix != null && h('span', { key: 's', className: 'ui-field-affix' }, p.suffix)),
    p.hint && (over
      ? h('div', { key: 'h', className: 'ui-field-hint ui-under' }, h('span', { key: 't', id: id + '-h', className: 'ui-under-text', 'data-covered': result ? '' : undefined }, p.hint), line)
      : h('div', { key: 'h', id: id + '-h', className: 'ui-field-hint' }, p.hint)),
    over ? null : line,
    h('div', { key: 'e', id: id + '-e', className: 'ui-field-error', role: 'alert' }, error))
}

export const definition = { view, make }
export const formField = /* @__PURE__ */ dom(definition)
