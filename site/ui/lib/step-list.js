// Step list: rows in their order, each with a mark, a colour and a state word. One definition on core.js.
import { dom } from './core.js'
import { glyph } from './glyph.js'
import { labelsFor } from './labels.js'
import { cls, rootRef, spin } from './spinner.js'

// One shape per state. Waiting and skipped are an empty ring, which their words tell apart. A planned step
// has its number: a ring would look like something to choose.
const MARK = { done: 'circleCheck', ok: 'circleCheck', failed: 'stopSign', missing: 'alert', stopped: 'stop' }

function view(p, h, self) {
  const all = labelsFor().stepStates, words = p.labels?.stepStates ? { ...all, ...p.labels.stepStates } : all
  return h('ol', { ref: rootRef(p, self), id: p.id, className: cls('ui-steps', p), 'data-marks': p.showMark === false ? 'none' : undefined, role: 'list', 'aria-label': p.label }, p.steps.map((step, index) => {
    const mark = MARK[step.state], planned = step.state === 'planned'
    return h('li', { key: step.id, className: 'ui-step', 'data-state': step.state, 'aria-current': step.state === 'running' ? 'step' : undefined },
      p.showMark === false ? null : h('span', { className: 'ui-step-mark', 'aria-hidden': 'true', 'data-mark': mark },
        step.state === 'running' ? spin(h, 16) : mark ? glyph(h, mark, 16)
          : planned ? h('span', { key: ' number', className: 'ui-step-number' }, index + 1 + '.') : h('span', { key: ' ring', className: 'ui-step-ring' })),
      h('span', { className: 'ui-step-text' },
        h('span', { className: 'ui-step-label' }, step.label),
        step.detail ? h('span', { className: 'ui-step-detail' }, step.detail) : null),
      h('span', { className: 'ui-step-end' },
        // The number says enough to the eye, so the word of a planned step is only read. A host that replaced
        // all state words before there was this one gets the English word.
        h('span', { key: 'w', className: step.reason || planned ? 'ui-step-word ui-spoken' : 'ui-step-word' }, (words[step.state] ?? 'Planned') + (step.reason ? ', ' : '')),
        step.reason ? h('span', { key: 'r', className: 'ui-step-reason' }, step.reason) : null),
      step.content != null && typeof step.content !== 'boolean' && step.content !== '' ? h('div', { key: 'm', className: 'ui-step-more' }, step.content) : null)
  }))
}

export const definition = { view }
export const stepList = /* @__PURE__ */ dom(definition)
