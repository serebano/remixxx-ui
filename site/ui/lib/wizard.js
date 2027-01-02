// Wizard. One definition on core.js: the view is the list of steps, the page of the current step, the
// progress of its work and the buttons. The engine keeps what was shown, moves focus and paces speech.
// The DOM factory is below, the React component is in react-shell.js. Styles are in wizard.css.
// The buttons are the library's buttons (r-button), so they need ui.css like every other part.
import { dom } from './core.js'
import { spin } from './spinner.js'

const NONE = {}, IDLE = { status: 'idle' }
// A changed hint is spoken at most this often, in ms. The visible hint changes at once.
const SPEAK_EVERY = 4000

// What the options say about the current step. The view and the buttons read the same answer.
function read(p) {
  const steps = p.steps, found = steps.findIndex(step => step.id === p.step), at = found < 0 ? 0 : found, step = steps[at] || NONE
  const state = p.state, pending = state.status === 'pending', held = pending && !step.background
  return {
    steps, at, step, state, pending, held, failed: state.status === 'error',
    back: !!p.onBack && at > 0 && step.back !== false,
    skip: !!p.onSkip && !!step.skipLabel,
    cancel: !!p.onCancel && pending,
    locked: held || !!step.invalid,
    fixed: pending && state.cancellable === false,
  }
}

// Steps next to each other with the same section are one entry of the list.
function entries(steps, at) {
  const out = []
  let entry
  steps.forEach((step, i) => {
    const name = step.section ?? step.label
    if (!entry || entry.name !== name) out.push(entry = { name, key: step.id, current: false, all: true, some: false, skipped: false })
    const status = i === at ? undefined : step.status ?? (i < at ? 'done' : undefined)
    if (i === at) entry.current = true
    if (status === 'done') entry.some = true
    else entry.all = false
    if (status === 'skipped') entry.skipped = true
  })
  for (const item of out) item.status = item.current ? undefined : item.all ? 'done' : !item.some && item.skipped ? 'skipped' : undefined
  return out
}

// Where a key takes the scroll area, from its position, its height and the height of the page.
const SCROLL = {
  ArrowDown: top => top + 40, ArrowUp: top => top - 40,
  PageDown: (top, height) => top + height * .875, PageUp: (top, height) => top - height * .875,
  Home: () => 0, End: (top, height, all) => all,
}

// The content of a step as a node of the host, in the DOM form.
const nodeOf = (self, step) => self.dom && step.content && typeof step.content === 'object' ? step.content : undefined

function make(self) {
  // The steps shown so far, by ID. The DOM form also keeps their nodes here: one that moves to another step is still shown.
  const seen = new Set, mounted = step => seen.has(step.id) || !!nodeOf(self, step) && seen.has(step.content)
  let shown = self.props.step, spoken = '', spokenAt = -Infinity, timer = 0, attached = false, waiting = new Set, body, row, list, at = read(self.props).at, focused = null
  const hint = () => { const state = self.props.state; return state.status === 'pending' && state.hint || '' }
  const say = () => {
    timer = 0
    const next = hint()
    if (next === spoken) return
    spoken = next
    if (next) spokenAt = Date.now()
    self.render()
  }
  // A button that had focus and is now hidden would leave the keyboard nowhere: the main button takes it.
  // Only the wizard's own row counts: the content of a step can hold buttons that look the same.
  const gone = node => node.parentNode === row && node.getAttribute('hidden') != null
  const rescue = () => row?.querySelector('[data-action="continue"]')?.focus()
  // The list scrolls until the current entry and the one after it are in view. The page around it stays where it is.
  const reveal = () => {
    const entry = list?.querySelector('[aria-current="step"]')
    if (!entry) return
    const a = list.getBoundingClientRect(), b = entry.getBoundingClientRect(), room = Math.max(0, Math.min(b.height, (a.height - b.height) / 2))
    if (b.bottom + room > a.bottom) list.scrollTop += b.bottom + room - a.bottom
    else if (b.top - room < a.top) list.scrollTop += b.top - room - a.top
  }
  // A press is checked against the options as they are now. A locked button does nothing, and none does after dispose().
  // The second click of a double click is no press either: the main button keeps its place, so it would answer for a page nobody has read.
  const press = (event, allowed) => click => {
    if (click?.detail > 1) return
    const p = self.props, now = read(p)
    if (attached && allowed(now)) p[event]?.(now.step.id)
  }
  return {
    // The steps in the page: the current one and those shown before. A node that several steps share is there once.
    pages(steps, step) {
      const nodes = new Set([nodeOf(self, step)])
      return steps.filter(item => {
        const node = nodeOf(self, item), first = !node || !nodes.has(node)
        if (item !== step && (!first || !mounted(item))) return false
        nodes.add(node)
        return true
      })
    },
    spoken: () => spoken,
    body: el => { body = el },
    row: el => { row = el },
    list: el => { list = el },
    // A key that is held down is one press. Enter held on Cancel would otherwise go on to the main button, which takes the focus.
    held(event) { if (event.repeat && event.key === 'Enter') event.preventDefault() },
    // The heading and the buttons are outside the scroll area, and a page of plain text holds nothing that takes focus.
    scroll(event) {
      if (event.defaultPrevented || event.metaKey || event.ctrlKey || event.altKey || event.shiftKey || !Object.hasOwn(SCROLL, event.key) || body.contains(event.target)) return
      event.preventDefault()
      body.scrollTop = SCROLL[event.key](body.scrollTop, body.clientHeight, body.scrollHeight)
    },
    on: {
      continue: press('onContinue', now => !now.locked),
      back: press('onBack', now => now.back && !now.held),
      skip: press('onSkip', now => now.skip && !now.held),
      cancel: press('onCancel', now => now.cancel && !now.fixed),
      close: press('onClose', now => !now.held),
    },
    attach(el) {
      attached = true
      // Chromium takes focus off a button the moment it is hidden and says so here. WebKit leaves it there, which commit() sees.
      const stop = new AbortController
      el.addEventListener('focusin', event => { focused = event.target.parentNode === row ? event.target : null }, { signal: stop.signal })
      el.addEventListener('focusout', event => {
        if (!event.relatedTarget && gone(event.target)) return rescue()
        // A button that is being removed says this too, so commit() goes first.
        queueMicrotask(() => { if (focused === event.target && focused.isConnected && el.ownerDocument.activeElement !== focused) focused = null })
      }, { signal: stop.signal })
      // The first size arrives when the wizard is on screen, later ones when its window changes.
      const observer = new el.ownerDocument.defaultView.ResizeObserver(reveal)
      observer.observe(list)
      return () => {
        attached = false
        stop.abort()
        observer.disconnect()
        focused = null
        clearTimeout(timer)
        timer = 0
        // DOM form: the factory disposes what is in the element. Here goes the rest: steps never shown, and steps passed in this same task.
        if (self.dom) for (const node of new Set([...waiting, ...self.props.steps.map(step => step.content)])) if (node?.dispose && !el.contains(node)) node.dispose()
      }
    },
    commit() {
      const p = self.props, el = self.el, ids = new Set
      for (const step of p.steps) {
        ids.add(step.id)
        if (nodeOf(self, step)) ids.add(step.content)
      }
      for (const id of seen) if (!ids.has(id)) seen.delete(id)
      const current = ids.has(p.step) ? p.step : p.steps[0]?.id
      if (current !== undefined) seen.add(current)
      for (const step of p.steps) if (nodeOf(self, step) && mounted(step)) seen.add(step.content)
      if (self.dom) {
        // Content that was replaced or removed before its step was shown is disposed here.
        const next = new Set, held = new Set
        for (const step of p.steps) {
          held.add(step.content)
          if (!mounted(step) && step.content?.dispose) next.add(step.content)
        }
        for (const node of waiting) if (!held.has(node)) node.dispose()
        waiting = next
      }
      if (!attached || !el) return
      if (p.step !== shown) {
        shown = p.step
        // The pages share one scroll area: a new page starts at its top.
        body.scrollTop = 0
        el.querySelector(`[id="${self.id}-heading"]`)?.focus()
      } else {
        const active = el.ownerDocument.activeElement
        if (active && gone(active) && el.contains(active)) rescue()
        // An event the host took away took its button along. Where the host put focus itself, it stays.
        else if (focused && !focused.isConnected && (!active || active === focused || active === el.ownerDocument.body)) rescue()
      }
      const place = read(p).at
      if (place !== at) { at = place; reveal() }
      const next = hint()
      if (next === spoken) { clearTimeout(timer); timer = 0 }
      else if (!next) say()
      else if (!timer) {
        const wait = Math.min(SPEAK_EVERY, spokenAt + SPEAK_EVERY - Date.now()) // The clock of a new Mac can be set back.
        if (wait <= 0) say()
        else timer = setTimeout(say, wait)
      }
    },
  }
}

function view(p, h, self) {
  const e = self.e, now = read(p), { step, state, pending, held } = now, labels = p.labels, id = self.id
  const invalid = typeof step.invalid === 'string' ? step.invalid : '', known = pending && Number.isFinite(state.progress)
  const value = known ? Math.min(100, Math.max(0, state.progress)) : 0
  const button = (action, text, show, locked, tone, describedBy) => h('button', {
    key: action, type: 'button', className: 'r-button', 'data-tone': tone, 'data-action': action, tabIndex: 0, hidden: !show,
    'aria-disabled': locked ? 'true' : undefined, 'aria-describedby': describedBy, onClick: e.on[action],
  }, text)
  return h('section', {
    ref: self.root, id: p.id, className: p.className ? 'ui-wizard ' + p.className : 'ui-wizard', role: 'group', 'aria-label': p.label,
    'data-status': state.status, 'data-place': p.place,
  },
    // WebKit takes a list without markers for a plain group, unless the role is written out.
    h('ol', { ref: e.list, className: 'ui-wizard-steps', role: 'list' }, entries(now.steps, now.at).map((entry, i) => h('li', {
      key: entry.key, className: 'ui-wizard-step', 'aria-current': entry.current ? 'step' : undefined, 'data-status': entry.status,
    },
      h('span', { className: 'ui-wizard-mark', 'aria-hidden': 'true' }, entry.status ? null : String(i + 1)),
      h('span', { className: 'ui-wizard-name' }, entry.name),
      entry.status ? h('span', { className: 'ui-wizard-spoken' }, ', ' + labels[entry.status]) : null))),
    h('div', { className: 'ui-wizard-page', onKeyDown: e.scroll },
      h('header', { className: 'ui-wizard-head' },
        h('h2', { id: id + '-heading', className: 'ui-wizard-heading', tabIndex: -1 }, step.label),
        step.hint ? h('p', { className: 'ui-wizard-hint' }, step.hint) : null),
      // A step is mounted when it is first shown and stays, hidden, so fields keep what was typed.
      h('div', { ref: e.body, className: 'ui-wizard-body' },
        // A node of the DOM form is its own key, so it stays where it is when its step gets another ID.
        e.pages(now.steps, step).map(item => h('div', { key: nodeOf(self, item) ?? item.id, className: 'ui-wizard-content', hidden: item !== step }, item.content))),
      h('div', { className: 'ui-wizard-status' },
        now.failed ? h('p', { key: 'error', className: 'ui-wizard-error', role: 'alert' }, state.message) : null,
        h('div', {
          key: 'bar', className: 'ui-wizard-bar', role: 'progressbar', hidden: !pending, 'aria-labelledby': id + '-heading',
          'aria-valuemin': 0, 'aria-valuemax': 100, 'aria-valuenow': known ? Math.round(value) : undefined, 'data-unknown': pending && !known ? '' : undefined,
        // Without a measure no bar is drawn: the one waiting mark of the library stands in its place.
        }, h('span', { key: 'fill', style: { '--ui-wizard-value': value + '%' } }), pending && !known ? spin(h) : null),
        h('p', { key: 'task', className: 'ui-wizard-task', hidden: !pending }, pending && state.hint || null),
        h('p', { key: 'live', className: 'ui-wizard-spoken', role: 'status' }, e.spoken() || null)),
      // Cancel comes and goes with the work, so it stands before the others: none of them moves under the pointer.
      h('footer', { ref: e.row, className: 'ui-wizard-actions', onKeyDown: e.held },
        p.onBack ? button('back', step.backLabel ?? labels.back, now.back, held, 'neutral') : null,
        h('p', { key: 'invalid', id: id + '-invalid', className: 'ui-wizard-invalid', role: 'status' }, invalid || null),
        p.onCancel ? button('cancel', step.cancelLabel ?? labels.cancel, now.cancel, now.fixed, 'neutral') : null,
        p.onClose ? button('close', labels.close, true, held, 'neutral') : null,
        p.onSkip ? button('skip', step.skipLabel, now.skip, held, 'neutral') : null,
        button('continue', now.failed ? labels.retry : step.continueLabel ?? labels.continue, true, now.locked, 'primary', invalid ? id + '-invalid' : undefined))))
}

/** The one definition. react-shell.js turns it into the React component. */
export const definition = { view, make, defaults: { state: IDLE } }
export const wizard = /* @__PURE__ */ dom(definition)
