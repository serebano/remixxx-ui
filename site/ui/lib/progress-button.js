// A round button that shows how far a background task is: a disc with a ring that fills clockwise from the top.
// Without a value the ring turns. One definition on core.js: the DOM form is here, the React form in react-shell.js.
import { dom } from './core.js'

const R = 4.75
export const definition = {
  view(p, h) {
    const known = typeof p.value === 'number' && isFinite(p.value)
    const share = known ? Math.min(1, Math.max(0, p.value)) : .25
    const circle = name => h('circle', { key: name, className: name, cx: '12', cy: '12', r: String(R), fill: 'none' })
    return h('button', { id: p.id, type: 'button', className: p.className ? 'r-progress-button ' + p.className : 'r-progress-button', 'data-component': 'ProgressButton',
      'data-state': known ? 'value' : 'busy', 'aria-label': p.label, title: p.label, disabled: p.disabled || undefined, onClick: p.onPress, style: { '--ui-progress': String(share) } },
      h('svg', { viewBox: '0 0 24 24', 'aria-hidden': 'true' }, circle('r-progress-track'), circle('r-progress-arc')))
  },
}
const make = /* @__PURE__ */ dom(definition)
/** `label` names the task and its state, such as "Downloading update, 80%". `value` is 0 to 1; leave it out while unknown. */
export const progressButton = (label, { value, onPress, ...rest } = {}) => make({ ...rest, label, value, onPress })
