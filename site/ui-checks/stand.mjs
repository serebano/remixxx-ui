// Same-origin test frames only. No Playwright or host application code.
import { fieldSuite } from './field-suite.mjs'
import { routingSuite } from './routing-suite.mjs'
import { canvasSuite } from './canvas-suite.mjs'

const wait = ms => new Promise(done => setTimeout(done, ms))
async function until(read, what) {
  const end = performance.now() + 5000
  do {
    const value = read()
    if (value) return value
    await wait(16)
  } while (performance.now() < end)
  throw Error('Timed out waiting for ' + what)
}

function equal(a, b, why) {
  if (a !== b) throw Error(why || JSON.stringify({ actual: a, expected: b }))
}
const assert = {
  equal, ok: a => equal(!!a, true), match: (s, re) => equal(re.test(s), true, s + ' does not match ' + re),
  deepEqual: (a, b, why) => equal(JSON.stringify(a), JSON.stringify(b), why),
}

// Synthetic events have no browser defaults or hardware pointer capture.
// Supply these explicitly while retaining the same application event listeners.
function inputs(win) {
  const doc = win.document
  let x = 0, y = 0, held, over
  function pointer(el, type) {
    const down = type === 'pointerdown'
    const capture = el.closest('button') || el.closest('.hc-stage')
    if (down && capture) capture.setPointerCapture = () => { held = capture }
    try {
      el.dispatchEvent(new win.PointerEvent(type, {
        bubbles: !['pointerenter', 'pointerleave'].includes(type), cancelable: true,
        pointerId: 9, pointerType: 'mouse', isPrimary: true, clientX: x, clientY: y,
        buttons: type === 'pointerup' ? 0 : down || held ? 1 : 0,
      }))
    } finally {
      if (down && capture) delete capture.setPointerCapture
    }
  }
  function hover(el) {
    if (over && over !== el) pointer(over, 'pointerleave')
    if (el !== over) pointer(el, 'pointerenter')
    over = el
  }
  const mouse = {
    move(left, top, { steps = 1 } = {}) {
      const dx = (left - x) / steps, dy = (top - y) / steps
      for (let i = 0; i < steps; i++) {
        x += dx
        y += dy
        const el = held || doc.elementFromPoint(x, y)
        if (!held) hover(el)
        pointer(el, 'pointermove')
      }
    },
    down() {
      held = doc.elementFromPoint(x, y)
      pointer(held, 'pointerdown')
    },
    up() {
      pointer(held, 'pointerup')
      held = null
    },
  }
  return {
    mouse, hover,
    click(el) {
      const box = el.getBoundingClientRect()
      x = box.left + box.width / 2
      y = box.top + box.height / 2
      hover(el)
      pointer(el, 'pointerdown')
      pointer(held || el, 'pointerup')
      held = null
      // Menus select on release and ignore pointer-generated clicks.
      if (el.isConnected) el.dispatchEvent(new win.MouseEvent('click', { bubbles: true, cancelable: true, detail: 1 }))
    },
    keyboard: {
      async press(combo) {
        const key = combo === 'Space' ? ' ' : combo.split('+').at(-1)
        const event = type => new win.KeyboardEvent(type, {
          key, code: combo === 'Space' ? 'Space' : key, altKey: combo.startsWith('Alt+'), bubbles: true, cancelable: true,
        })
        const el = doc.activeElement
        if (el.dispatchEvent(event('keydown'))) {
          if (key === 'Tab') {
            const tabs = [...doc.querySelectorAll('textarea,button,input,select,a[href],[tabindex]')]
              .filter(n => n.tabIndex >= 0 && !n.disabled && visible(n))
            tabs[tabs.indexOf(el) + 1]?.focus({ focusVisible: true })
          } else if (key === 'Enter' || key === ' ') el.click()
        }
        doc.activeElement.dispatchEvent(event('keyup'))
        await wait(20)
      },
    },
  }
}
const visible = el => el.getClientRects().length && el.ownerDocument.defaultView.getComputedStyle(el).visibility === 'visible'
function locator(read, name, page) {
  const find = () => read().find(visible)
  const node = () => until(find, name)
  const nested = (selector, filter = () => true) => locator(() =>
    read().flatMap(el => [...el.querySelectorAll(selector)].filter(filter)), selector, page)
  return {
    locator: nested,
    first: () => locator(() => read().slice(0, 1), name, page),
    getByRole: (role, { name } = {}) => nested(role === 'button' ? 'button' : '[role="' + role + '"]',
      el => !name || (el.getAttribute('aria-label') || el.textContent.trim()) === name),
    getByText(value, { exact } = {}) {
      const match = el => value instanceof RegExp ? value.test(el.textContent) :
        exact ? el.textContent.trim() === value : el.textContent.includes(value)
      return nested('*', el => match(el) && ![...el.children].some(match))
    },
    count: () => read().length,
    waitFor: ({ state } = {}) => until(() => state === 'detached' ? !read().length : state === 'hidden' ? !find() : find(), name),
    evaluate: async fn => fn(await node()),
    getAttribute: async key => (await node()).getAttribute(key),
    boundingBox: async () => (await node()).getBoundingClientRect(),
    innerText: async () => (await node()).innerText,
    textContent: async () => (await node()).textContent,
    focus: async () => (await node()).focus(),
    hover: async () => page.hover(await node()),
    async click() {
      const el = await node()
      el.scrollIntoView({ block: 'nearest' })
      page.click(el)
      await wait(24)
    },
  }
}

function makePage(errors) {
  let size = { width: 1800, height: 980 }, motion = 'reduce'
  const page = {
    evaluate: (fn, arg) => fn(arg),
    waitForFunction: (fn, arg) => until(() => fn(arg), String(fn)),
    waitForTimeout: wait,
    setViewportSize(next) { size = next },
    emulateMedia({ reducedMotion }) { motion = reducedMotion },
    async goto(url) {
      const frame = Object.assign(document.createElement('iframe'), size)
      frame.src = url
      const loaded = new Promise(done => { frame.onload = done })
      document.body.replaceChildren(frame)
      await loaded
      const win = page.realm = frame.contentWindow
      const doc = win.document
      const { locator: locate, getByRole } = locator(() => [doc], 'document', page)
      Object.assign(page, inputs(win), { locator: locate, getByRole })
      if (url.includes('examples.html')) {
        const script = doc.createElement('script')
        script.type = 'module'
        script.src = '/stand/fixture.mjs'
        doc.head.append(script)
        await until(() => win.fieldModules, 'field modules')
      } else {
        // Force the existing motion rule in this disposable frame, including when
        // the system preference differs. Never replace the animation itself.
        const css = [...doc.styleSheets].find(sheet => sheet.href?.endsWith(url.includes('routing-canvas.html') ? '/routing-canvas.css' : '/cluster-canvas.css'))
        const rule = [...css.cssRules].find(rule => rule.conditionText === '(prefers-reduced-motion: no-preference)')
        rule.media.mediaText = motion === 'reduce' ? 'not all' : 'all'
      }
      win.addEventListener('error', e => errors.push(e.message))
      win.addEventListener('unhandledrejection', e => errors.push(String(e.reason)))
      const log = win.console.error.bind(win.console)
      win.console.error = (...args) => { errors.push(args.join(' ')); log(...args) }
    },
  }
  return page
}

export const parts = ['field', 'wide', 'narrow', 'panels', 'inputs', 'motion', 'routing']
export async function run(part, page, errors = []) {
  if (!parts.includes(part)) throw Error('Unknown suite ' + part)
  page ||= makePage(errors)
  if (part === 'routing') return routingSuite(page, assert, '/', errors)
  return part === 'field' ? fieldSuite(page, assert, '/ui/', errors) : canvasSuite(page, assert, '/', part, errors)
}
