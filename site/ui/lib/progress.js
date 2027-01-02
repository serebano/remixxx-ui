// Progress of one job with amounts, time left and Stop. One definition on core.js, styles in progress.css.
import { dom } from './core.js'
import { labelsFor, locale } from './labels.js'
import { actionData, cls, rootRef, spin } from './spinner.js'

const number = (value, options) => new Intl.NumberFormat(locale(), options).format(value)
const unit = (value, name) => number(value, { style: 'unit', unit: name, unitDisplay: 'long' })
// Rounded as people say it: seconds up to a minute and a half, minutes up to an hour and a half, then hours.
const duration = seconds => seconds < 90 ? unit(Math.max(1, Math.round(seconds)), 'second') : seconds < 5400 ? unit(Math.round(seconds / 60), 'minute') : unit(Math.round(seconds / 3600), 'hour')

export function view(p, h, self) {
  const words = labelsFor(p.labels), some = Number.isFinite(p.done), amounts = some && Number.isFinite(p.total)
  const amount = value => number(value, { maximumFractionDigits: 1 })
  const given = p.value === undefined && amounts && p.total > 0 ? p.done / p.total * 100 : p.value
  const known = Number.isFinite(given), value = known ? Math.min(100, Math.max(0, given)) : 0
  const text = [
    p.detail,
    amounts ? words.progressOf(amount(p.done), amount(p.total), p.unit || '') : some && words.progressSoFar(amount(p.done), p.unit || ''),
    Number.isFinite(p.secondsLeft) ? words.timeLeft(duration(p.secondsLeft)) : p.secondsLeft === null && words.timeUnknown,
  ].filter(Boolean).join(' · ') || (known ? number(Math.round(value) / 100, { style: 'percent' }) : words.working)
  return h('div', { ref: rootRef(p, self), id: p.id, className: cls('ui-progress', p), 'data-stopping': p.stopping ? '' : undefined },
    h('div', { key: 'm', className: 'ui-progress-main' },
      h('div', { className: 'ui-progress-line' },
        h('span', { className: 'ui-progress-label' }, p.label),
        h('span', { className: 'ui-progress-text' }, text)),
      h('div', {
        className: 'ui-progress-bar', role: 'progressbar', 'aria-label': p.label, 'aria-valuemin': 0, 'aria-valuemax': 100,
        'aria-valuenow': known ? Math.round(value) : undefined, 'aria-valuetext': text || undefined, 'data-unknown': known ? undefined : '',
      // One waiting sign: without a measure the mark of the library stands where the bar would, and no bar is drawn.
      }, h('span', { key: 'fill', style: { '--ui-progress-value': value + '%' } }), known ? null : spin(h))),
    p.onStop ? h('button', {
      key: 's', type: 'button', className: 'r-button ui-action ui-progress-stop', 'data-tone': 'outline', ...actionData(p.stopAction?.action || 'stop', p.stopAction?.args), tabIndex: 0,
      'aria-label': p.stopping ? undefined : p.stopName, 'aria-disabled': p.stopping ? 'true' : undefined, onClick: event => { if (!p.stopping && !(event?.detail > 1)) p.stopAction ? p.onStop(p.stopAction) : p.onStop() },
    }, p.stopping ? words.stopping : words.stop) : null,
    p.onStop ? h('span', { key: 'l', className: 'ui-spoken', role: 'status' }, p.stopping ? words.stopping : null) : null)
}

export const definition = { view }
export const progress = /* @__PURE__ */ dom(definition)
