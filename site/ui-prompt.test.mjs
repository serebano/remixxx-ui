// The composer in jsdom: the panel that opens while typing, and the lists of the host.
// jsdom comes from UI_DEPS or node_modules next to this file. Without it the test is skipped with a note.
import assert from 'node:assert/strict'
import { existsSync, readFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { test } from 'node:test'

const here = dirname(fileURLToPath(import.meta.url))
const deps = [process.env.UI_DEPS, join(here, 'node_modules'), join(here, '../node_modules')]
  .find(dir => dir && existsSync(join(dir, 'jsdom/package.json')))
const skip = deps ? false : 'jsdom not found: set UI_DEPS'

async function page() {
  const { window } = new (createRequire(join(deps, 'x.js'))('jsdom').JSDOM)('<!doctype html><body class="rx2">')
  const { document, HTMLElement } = window
  // jsdom has no popovers, no layout and no CSS.supports.
  const open = new WeakSet()
  const toggle = (element, newState) => {
    element.onbeforetoggle?.({ newState })
    newState === 'open' ? open.add(element) : open.delete(element)
  }
  HTMLElement.prototype.showPopover = function () { toggle(this, 'open') }
  HTMLElement.prototype.hidePopover = function () { if (open.has(this)) toggle(this, 'closed') }
  HTMLElement.prototype.scrollIntoView = () => {}
  const matches = window.Element.prototype.matches
  window.Element.prototype.matches = function (query) {
    return query === ':popover-open' ? open.has(this) : matches.call(this, query)
  }
  for (const name of ['role', 'ariaLabel', 'ariaSelected', 'ariaPressed', 'ariaExpanded', 'ariaHasPopup', 'ariaValueText']) {
    if (name in window.Element.prototype) continue
    const attribute = name === 'role' ? name : 'aria-' + name.slice(4).toLowerCase()
    Object.defineProperty(window.Element.prototype, name, {
      get() { return this.getAttribute(attribute) },
      set(value) { value == null ? this.removeAttribute(attribute) : this.setAttribute(attribute, value) },
    })
  }
  Object.assign(globalThis, {
    window, document, innerWidth: 1000, innerHeight: 800, getComputedStyle: window.getComputedStyle,
    CSS: { supports: () => true }, ResizeObserver: class { observe() {} disconnect() {} },
  })
  const { promptBox } = await import('./ui/lib/prompt.js')
  return options => {
    const heard = []
    const box = promptBox({ onAction: (...change) => heard.push(change), ...options })
    document.body.replaceChildren(box)
    const text = box.querySelector('textarea')
    const menu = box.querySelector('.rp-popup')
    return {
      box, text, menu, heard,
      type(value) {
        text.value = value
        text.setSelectionRange(value.length, value.length)
        text.oninput()
      },
      press(key, repeat = false) {
        const event = new window.KeyboardEvent('keydown', { key, repeat, bubbles: true, cancelable: true })
        text.dispatchEvent(event)
        return event.defaultPrevented
      },
      // The mouse at a place, over the row with this name.
      mouse(x, y, name) {
        const row = [...menu.querySelectorAll('.rp-item')].find(item => item.querySelector('.rp-name').textContent === name)
        row.dispatchEvent(new window.MouseEvent('pointermove', { clientX: x, clientY: y, bubbles: true }))
      },
      open: () => open.has(menu),
      names: () => [...menu.querySelectorAll('.rp-name')].map(name => name.textContent),
      marked: () => menu.querySelector('[aria-selected=true] .rp-name')?.textContent,
    }
  }
}

const commands = [
  { label: 'Goal', hint: 'Set a goal', insert: '/goal ' },
  { label: 'Plan', hint: 'Steps first', insert: '/plan ' },
  { label: 'New plan', insert: '/new-plan ' },
]

test('composer: a model that cannot change says why, and an empty draft can start a talk', { skip }, async () => {
  const make = await page(), started = [], { box, type } = make({ compact: 'row', model: 'Fast', modelNote: 'Used up until Monday', voice: { label: 'Start a talk', onStart: () => started.push('talk') } })
  const picker = box.querySelector('.rp-picker'), send = box.querySelector('.rp-send')
  assert.deepEqual([picker.hasAttribute('data-locked'), picker.title, !!picker.querySelector('svg')], [true, 'Used up until Monday', true])
  assert.deepEqual([send.getAttribute('aria-label'), send.type, send.disabled], ['Start a talk', 'button', false])
  send.click()
  type('Hello')
  assert.deepEqual([send.getAttribute('aria-label'), send.type], ['Send', 'submit'], 'with a draft it sends')
  assert.deepEqual(started, ['talk'])
  const off = make({ voice: { disabled: true } })
  assert.equal(off.box.querySelector('.rp-send').disabled, true)
  off.type('Hello')
  assert.equal(off.box.querySelector('.rp-send').disabled, false, 'only the talk is off, not the draft')
  // A control of the host stands after the + button.
  const project = document.createElement('button')
  assert.equal(make({ tools: [project] }).box.querySelector('.rp-add').nextElementSibling, project)
  const plain = make({ model: 'Fast' }).box
  assert.deepEqual([plain.querySelector('.rp-picker').hasAttribute('data-locked'), plain.querySelector('.rp-send').getAttribute('aria-label')], [false, 'Send'])
})

test('composer: usage that is used up stands over the slider, which is locked at its step', { skip }, async () => {
  const make = await page(), more = document.createElement('button'), levels = ['Low', 'Medium', 'High'].map(label => ({ label }))
  const { box } = make({ model: 'Fast', effort: 'Medium', levels, levelOnly: true, modelLimit: { text: 'Used up until Monday', actions: [more] } })
  const picker = box.querySelector('.rp-picker'), menu = box.querySelector('.rp-popup')
  assert.deepEqual([picker.querySelector('span').hidden, picker.getAttribute('aria-label')], [true, 'Effort Medium'], 'the button shows the effort alone and its name says so')
  picker.click()
  const range = menu.querySelector('.rp-range')
  assert.equal(menu.firstElementChild.className, 'rp-limit')
  assert.ok(menu.firstElementChild.textContent.includes('Used up until Monday') && menu.firstElementChild.contains(more))
  assert.deepEqual([range.disabled, range.value, range.parentNode.className, range.parentNode.style.getPropertyValue('--rp-at')], [true, '1', 'rp-range-lock', '0.5'])
  assert.equal(menu.querySelector('.rp-level-head').lastElementChild.disabled, true, 'nothing to reset')
  const css = readFileSync(new URL('./ui/lib/prompt.css', import.meta.url), 'utf8')
  assert.ok(css.indexOf('.rx2 .r-prompt[data-top] .rp-range {') < css.indexOf('.rx2 .r-prompt .rp-range-lock > .rp-range {'), 'the lock hides the surface of the highest step: as strong, and later')
  assert.match(css, /\.rp-range-lock > svg \{[^}]*inset-inline-start: calc/, 'right-to-left the lock stays on the thumb')
  assert.equal(document.activeElement, more, 'the first action has the focus, not the button behind')
  const said = document.getElementById(range.getAttribute('aria-describedby'))
  assert.deepEqual([said?.textContent, menu.getAttribute('aria-describedby')], ['Used up until Monday', said?.id], 'the message explains the menu and the slider that is off')
  box.querySelector('.rp-add').click()
  assert.equal(menu.hasAttribute('aria-describedby'), false, 'the next menu does not keep it')
  const quick = make({ levels, fast: true, modelLimit: { text: 'Used up', actions: [document.createElement('button')] } }).box
  quick.querySelector('.rp-picker').click()
  assert.equal(document.activeElement, quick.querySelector('.rp-limit button'), 'Fast does not come before it')
  // WebKit draws the ring for a focus that code sets. The style leaves it out until a key is used.
  const byPointer = () => quick.querySelector('.rp-popup').hasAttribute('data-pointer'), click = detail => quick.querySelector('.rp-picker').dispatchEvent(new window.MouseEvent('click', { detail, bubbles: true }))
  const key = name => quick.querySelector('.rp-popup').dispatchEvent(new window.KeyboardEvent('keydown', { key: name, bubbles: true }))
  const seen = [byPointer()]
  for (const act of [() => click(1), () => key('Shift'), () => key('Tab'), () => click(0)]) { act(); seen.push(byPointer()) }
  assert.deepEqual(seen, [false, true, true, false, false])
  const bare = make({ levels, modelLimit: { text: 'Used up' } }).box
  bare.querySelector('.rp-picker').click()
  assert.equal(document.activeElement, bare.querySelector('.rp-popup'), 'with nothing to choose the menu takes the focus, so its message is read')
  bare.querySelector('textarea').focus()
  assert.equal(bare.querySelector('.rp-popup').hasAttribute('tabindex'), false, 'and lets it go: a click on its empty area does not take it')
  assert.match(css, /\.rp-limit \{[^}]*color: var\(--ui-quiet\)/, 'the message keeps its contrast in light')
  const forced = css.slice(css.indexOf('@media (forced-colors: active)'))
  for (const rule of [/\.rp-limit \.r-button \{ border: 1px solid ButtonText \}/, /\.rp-range-lock > \.rp-range::-webkit-slider-thumb \{ background: GrayText \}/, /\.rp-range-lock > svg \{ color: Canvas \}/]) assert.match(forced, rule, 'forced colours keep the edges and the lock')
  // Without the option nothing is locked and the button shows both.
  const plain = make({ model: 'Fast', effort: 'Medium', levels }).box
  plain.querySelector('.rp-picker').click()
  assert.deepEqual([plain.querySelector('.rp-limit'), plain.querySelector('.rp-range-lock'), plain.querySelector('.rp-range').disabled, plain.querySelector('.rp-picker span').hidden], [null, null, false, false])
})

test('composer: a sign at the start of a word lists its entries, typing filters them, keys choose', { skip }, async () => {
  const { text, menu, heard, type, press, open, names, marked } = (await page())({ suggest: { '/': commands } })
  type('Hello')
  assert.equal(open(), false)
  type('/')
  assert.deepEqual(names(), ['Goal', 'Plan', 'New plan'])
  // The commands open without a mark. Enter and Tab choose nothing then, and send nothing.
  const described = () => text.getAttribute('aria-activedescendant')
  assert.deepEqual([marked(), described()], [undefined, null])
  let sent = 0
  text.form.requestSubmit = () => sent++
  assert.deepEqual([press('Enter'), press('Tab'), text.value, open(), heard.length, sent], [true, true, '/', true, 0, 0])
  press('ArrowDown')
  assert.equal(marked(), 'Goal')
  type('/p')
  assert.equal(marked(), 'Plan')
  type('/')
  assert.deepEqual([marked(), described()], [undefined, null], 'and again without the word')
  press('ArrowUp')
  assert.equal(marked(), 'New plan')
  type('and /pl')
  assert.deepEqual(names(), ['Plan', 'New plan'])
  assert.equal(marked(), 'Plan')
  assert.equal(menu.getAttribute('role'), 'listbox')
  assert.equal(text.getAttribute('aria-activedescendant'), menu.querySelector('[aria-selected=true]').id)
  press('ArrowDown')
  assert.equal(marked(), 'New plan')
  press('ArrowDown')
  assert.equal(marked(), 'Plan')
  press('Enter')
  assert.equal(text.value, 'and /plan ')
  assert.equal(open(), false)
  assert.equal(text.hasAttribute('aria-activedescendant'), false)
  assert.deepEqual(heard, [['pick', commands[1]]])
  type('a/pl')
  assert.equal(open(), false, 'a sign inside a word is text')
  type('/etc/hosts')
  assert.equal(open(), false, 'words that fit nothing close the panel')
  type('/pl')
  press('Escape')
  assert.equal(open(), false)
  assert.equal(text.value, '/pl')
})

test('composer: a name typed in full comes before longer names, the order of the others stays', { skip }, async () => {
  const entries = ['help-all', 'More help', 'Help', 'helper'].map(label => ({ label, insert: '/' + label + ' ' }))
  const { type, press, names, marked, heard } = (await page())({ suggest: { '/': entries } })
  type('/hel')
  assert.deepEqual(names(), ['help-all', 'Help', 'helper', 'More help'])
  type('/help')
  assert.deepEqual([marked(), names()], ['Help', ['Help', 'help-all', 'helper', 'More help']])
  press('Enter')
  assert.deepEqual(heard, [['pick', entries[2]]])
})

test('composer: a mouse that moves sets the mark, one at rest does not', { skip }, async () => {
  const { text, type, press, marked, mouse, heard } = (await page())({ suggest: { '/': commands } })
  type('/')
  mouse(20, 60, 'Plan')
  assert.equal(marked(), undefined, 'the list opened under the mouse')
  mouse(20, 60, 'Plan')
  assert.equal(marked(), undefined, 'the same place is no move')
  mouse(21, 60, 'Plan')
  assert.equal(marked(), 'Plan')
  assert.equal(text.getAttribute('aria-activedescendant'), document.querySelector('[aria-selected=true]').id)
  press('ArrowDown')
  assert.equal(marked(), 'New plan', 'the arrows go on from there')
  assert.equal(document.querySelectorAll('[aria-selected=true]').length, 1)
  mouse(21, 60, 'Plan')
  assert.equal(marked(), 'New plan', 'the list scrolled under the mouse')
  type('/n')
  type('/')
  mouse(21, 60, 'Plan')
  assert.equal(marked(), undefined, 'the list changed under the mouse')
  mouse(21, 64, 'Plan')
  press('Enter')
  assert.deepEqual(heard, [['pick', commands[1]]])
  type('/')
  mouse(21, 90, 'New plan')
  assert.equal(marked(), undefined, 'a list that opens again starts again')
})

/** The parts of a selector list, split outside of its brackets. */
function parts(list) {
  const out = ['']
  let depth = 0
  for (const sign of list) {
    depth += { '(': 1, '[': 1, ')': -1, ']': -1 }[sign] ?? 0
    if (sign === ',' && !depth) out.push('')
    else out[out.length - 1] += sign
  }
  return out.map(part => part.trim())
}

/** Its weight as one number: ids, then classes, then elements. */
function weight(selector) {
  let total = 0
  const inner = /:(is|not|has|where)\(((?:[^()]|\((?:[^()]|\([^()]*\))*\))*)\)/g
  const rest = selector.replace(inner, (_, name, list) => {
    if (name !== 'where') total += Math.max(...parts(list).map(weight))
    return ''
  })
  return total + 1e4 * (rest.match(/#[\w-]+/g)?.length ?? 0) + 100 * (rest.match(/\.[\w-]+|\[[^\]]*\]|(?<!:):[\w-]+/g)?.length ?? 0)
    + (rest.match(/::[\w-]+|(?<![\w.#:[-])[a-z][\w-]*(?![^[]*\])/g)?.length ?? 0)
}

test('composer: only the marked row of a typed list is filled, under a mouse too', { skip }, async () => {
  const { box, menu, type, press } = (await page())({ suggest: { '/': commands } })
  assert.deepEqual(['.a button:is(:hover, [b=c]):enabled', '.a .b[c=d] .e:not([f=g]):hover', ':where(.a) i'].map(weight), [301, 600, 1])
  const style = document.createElement('style')
  // jsdom has no mouse: an attribute stands for it.
  style.textContent = readFileSync(join(here, 'ui/lib/prompt.css'), 'utf8').replace(/@import[^;]*;/g, '').replaceAll(':hover', '[data-hover]')
  document.head.append(style)
  const rules = [...style.sheet.cssRules].filter(rule => rule.selectorText && (rule.style.background || rule.style.backgroundColor))
  /** The background that wins for an element, or for the element under the mouse. */
  const fill = (element, hover) => {
    element.toggleAttribute('data-hover', hover)
    let best = -1, value = 'none'
    for (const rule of rules) for (const part of parts(rule.selectorText)) {
      if (part.includes('::') || !element.matches(part) || weight(part) < best) continue
      best = weight(part)
      value = rule.style.background || rule.style.backgroundColor
    }
    element.removeAttribute('data-hover')
    return value
  }
  type('/')
  const [first, second] = menu.querySelectorAll('.rp-item')
  assert.deepEqual([fill(first, false), fill(first, true)], ['none', 'none'], 'the list opened under a mouse at rest')
  press('ArrowDown')
  assert.deepEqual([fill(first, false), fill(first, true)], ['var(--rp-hover)', 'var(--rp-hover)'], 'the marked row keeps its fill')
  assert.equal(fill(second, true), 'none', 'and no second one is filled')
  assert.equal(fill(box.querySelector('.rp-toolbar > button'), true), 'var(--rp-hover)', 'a button outside of the list')
  style.remove()
})

test('composer: a list with nothing to choose has no mark, and Enter sends the text', { skip }, async () => {
  const { text, type, press, open, names } = (await page())({ suggest: { '/': [...commands, { label: 'Share', disabled: true }] } })
  let sent = 0
  text.form.requestSubmit = () => sent++
  type('/pl')
  assert.ok(text.hasAttribute('aria-activedescendant'))
  type('/sh')
  assert.deepEqual([open(), names(), text.getAttribute('aria-activedescendant')], [true, ['Share'], null])
  press('ArrowDown')
  assert.equal(text.getAttribute('aria-activedescendant'), null)
  press('Enter')
  assert.equal(sent, 1)
})

test('composer: a key held down is one press, in a list inside a list and after the choice', { skip }, async () => {
  const inside = [{ label: 'Small', insert: 'small ' }, { label: 'Large', insert: 'large ' }]
  const { text, type, press, open, names, marked, heard } = (await page())({ suggest: { '/': [{ label: 'Size', items: inside }, ...commands] } })
  let sent = 0
  text.form.requestSubmit = () => sent++
  for (const key of ['Enter', 'Tab']) {
    type('/si')
    press(key)
    assert.deepEqual([names(), marked()], [['Small', 'Large'], 'Small'])
    assert.equal(press(key, true), true, 'the browser does nothing with it either')
    assert.deepEqual([open(), heard.length, sent], [true, 0, 0])
  }
  press('Enter')
  assert.deepEqual([open(), text.value, heard], [false, 'small ', [['pick', inside[0]]]])
  press('Enter', true)
  assert.equal(sent, 0, 'the press that chose does not send')
  press('Enter')
  assert.equal(sent, 1)
})

test('composer: the repeats of the Tab that chose an entry stay in the field, any other Tab leaves it', { skip }, async () => {
  const { text, type, press, open } = (await page())({ suggest: { '/': commands } })
  type('/pl')
  press('Tab')
  assert.deepEqual([text.value, open()], ['/plan ', false])
  assert.deepEqual([press('Tab', true), press('Tab', true)], [true, true], 'still held')
  assert.equal(press('Tab'), false, 'a new press goes on to the next control')
  assert.equal(press('Tab', true), false, 'and so do its repeats')
  type('/pl')
  press('Enter')
  assert.equal(press('Tab'), false)
  type('/pl')
  press('Tab')
  press('a')
  assert.equal(press('Tab', true), false, 'another key ends it')
  const up = key => text.dispatchEvent(new window.KeyboardEvent('keyup', { key, bubbles: true }))
  type('/pl')
  press('Tab')
  up('l')
  assert.equal(press('Tab', true), true, 'the last letter is let go after Tab went down')
  up('Tab')
  assert.equal(press('Tab', true), false, 'let go, and held again from another control')
  type('/pl')
  press('Tab')
  text.dispatchEvent(new window.FocusEvent('blur'))
  assert.equal(press('Tab', true), false, 'left with the pointer, and held until it comes back')
})

test('composer: a source may answer later, and an old answer never replaces a newer one', { skip }, async () => {
  const waiting = []
  const { type, open, names } = (await page())({ suggest: { '@': words => new Promise(done => waiting.push([words, done])) } })
  type('@o')
  type('@ou')
  assert.deepEqual(waiting.map(([words]) => words), ['o', 'ou'])
  waiting[1][1]([{ label: 'Outline.md' }])
  await new Promise(setImmediate)
  assert.deepEqual(names(), ['Outline.md'])
  waiting[0][1]([{ label: 'Old.md' }])
  await new Promise(setImmediate)
  assert.deepEqual(names(), ['Outline.md'])
  type('')
  assert.equal(open(), false)
})

test('composer: what @ lists looks as in the list of the + button, commands keep their own spacing', { skip }, async () => {
  const { menu, type } = (await page())({ suggest: { '@': [{ label: 'Outline.md' }], '/': commands } })
  type('@')
  assert.ok(menu.querySelector('[aria-selected=true]'), 'files mark their first entry at once')
  assert.equal(menu.hasAttribute('data-attach'), true)
  type('/')
  assert.equal(menu.hasAttribute('data-attach'), false)
})

test('composer: the + menu, the choices and the levels come from the host', { skip }, async () => {
  const make = await page()
  const project = { label: 'Website', insert: '' }
  const { box, menu, heard, names } = make({
    add: [{ label: 'Files', pick: 'files', group: 'Add' }, { label: 'Work in a project', group: 'Add', items: [project] }],
    approvals: [{ label: 'Ask' }, { label: 'All', tone: 'warning' }],
    approvalHeading: 'Who approves?', approvalLink: { label: 'Learn more', onSelect: () => heard.push('link') },
    levels: [{ label: 'Quick' }, { label: 'Deep', hint: 'Slow' }], effort: 'Quick',
  })
  box.querySelector('.rp-add').click()
  assert.deepEqual([...menu.querySelectorAll('.rp-heading')].map(heading => heading.textContent), ['Add'])
  menu.querySelectorAll('.rp-item')[1].click()
  assert.deepEqual(names(), ['Website'])
  menu.querySelector('.rp-item').click()
  assert.deepEqual(heard, [['pick', project]])
  const access = box.querySelector('.rp-access')
  assert.deepEqual([access.textContent.trim(), access.dataset.full], ['All', 'true'])
  access.click()
  menu.querySelector('.rp-heading button').click()
  assert.equal(heard.at(-1), 'link')
  access.click()
  menu.querySelector('.rp-item').click()
  assert.deepEqual([heard.at(-1), access.dataset.full], [['approval', 'Ask'], 'false'])
  assert.equal(box.hasAttribute('data-top'), false)
  box.querySelector('.rp-picker').click()
  assert.equal(menu.querySelector('[aria-label="Select model"]'), null, 'one model is no choice')
  const range = menu.querySelector('input')
  range.value = '1'
  range.oninput()
  assert.deepEqual([heard.at(-1), box.hasAttribute('data-top')], [['effort', 'Deep'], true])
  // Without lists there is nothing that only one product has.
  const plain = make({})
  plain.box.querySelector('.rp-add').click()
  assert.deepEqual(plain.names(), ['Files and folders', 'Choose folder'])
})

test('composer: one row opens when the text or a file needs room and closes when the draft is empty', { skip }, async () => {
  const make = await page()
  const { box, text, heard, type } = make({ compact: 'row', approvals: [], levels: [], models: [{ label: 'Quick' }, { label: 'Deep' }] })
  const row = () => box.hasAttribute('data-row')
  let height = 36
  Object.defineProperty(text, 'clientHeight', { get: () => 36 })
  Object.defineProperty(text, 'scrollHeight', { get: () => height })
  assert.equal(row(), true)
  assert.equal(box.hasAttribute('data-compact'), false)
  type('Hello')
  assert.equal(row(), true)
  height = 56
  type('Hello, this is long')
  assert.equal(row(), false)
  height = 36
  type('Hello')
  assert.equal(row(), false, 'it stays open while there is a draft')
  type('')
  assert.equal(row(), true)
  type('a\nb')
  assert.equal(row(), false)
  // Empty lists leave their controls out, and the button opens the models.
  assert.equal(box.querySelector('.rp-access').hidden, true)
  const picker = box.querySelector('.rp-picker')
  assert.equal(picker.getAttribute('aria-label'), 'Quick')
  assert.equal(picker.textContent, 'Quick')
  picker.click()
  box.querySelectorAll('.rp-item')[1].click()
  assert.deepEqual(heard.at(-1), ['model', 'Deep'])
  assert.equal(make({ compact: 'row', attachments: [new window.File(['x'], 'a.txt')] }).box.hasAttribute('data-row'), false)
  assert.equal(make({ compact: true }).box.hasAttribute('data-compact'), true)
})

test('a composer between people: no model button with model false, and a name of its own for the field', { skip }, async () => {
  const make = await page(), { box, text } = make({ compact: 'row', placeholder: 'Send a message', label: 'Message', approvals: [], levels: [], model: false })
  assert.equal(box.querySelector('.rp-picker'), null)
  assert.deepEqual([text.getAttribute('aria-label') ?? text.ariaLabel, text.placeholder], ['Message', 'Send a message'])
  assert.deepEqual([...box.querySelectorAll('.rp-toolbar > button:not([hidden])')].map(node => node.getAttribute('aria-label') ?? node.ariaLabel).slice(-2), ['Dictate', 'Send'])
  assert.ok(make({ compact: 'row', model: 'Fast' }).box.querySelector('.rp-picker'), 'the button stays unless the host says false')
})

test('composer: without lists of the host there is no access button, no model button and no word of the library for them', { skip }, async () => {
  const make = await page()
  const shown = box => [...box.querySelectorAll('.rp-toolbar > button:not([hidden])')].map(node => node.getAttribute('aria-label') ?? node.ariaLabel)
  for (const options of [{}, { approvals: [], levels: [] }, { home: true }, { models: [] }]) {
    const { box } = make(options)
    assert.deepEqual(shown(box).slice(0, 2), ['Add files and more', 'Dictate'], JSON.stringify(options))
    assert.equal(box.querySelector('.rp-picker'), null)
    assert.equal(box.querySelector('.rp-access').hidden, true)
    assert.deepEqual([box.dataset.effort, box.hasAttribute('data-top'), box.querySelector('.rp-access').dataset.full], ['', false, 'false'])
    assert.doesNotMatch(box.textContent, /Default|Full access|approv|Ultra|Medium/i)
  }
  // One of the three is enough for the model button, and it shows only what the host gave.
  const picker = options => make(options).box.querySelector('.rp-picker')
  const levels = [{ label: 'Quick' }, { label: 'Deep' }]
  assert.deepEqual([picker({ levels }).textContent.trim(), picker({ levels }).getAttribute('aria-label'), picker({ levels }).querySelector('span').hidden], ['Deep', 'Effort Deep', true])
  assert.deepEqual([picker({ levels: [{ label: 'Quick' }, ...levels], home: true }).textContent.trim(), picker({ model: 'Large' }).textContent, picker({ models: [{ label: 'Small' }] }).textContent], ['Quick', 'Large', 'Small'], 'a new chat starts on the second step')
  assert.deepEqual([picker({ model: 'Large', levels }).textContent, picker({ model: 'Large', levels }).getAttribute('aria-label')], ['Large Deep', 'Large Deep'], 'a host with its lists sees what it saw')
  const withChoices = make({ approvals: [{ label: 'Ask' }, { label: 'All', tone: 'warning' }] })
  assert.deepEqual([withChoices.box.querySelector('.rp-access').hidden, withChoices.box.querySelector('.rp-access').textContent], [false, 'All'])
  withChoices.box.querySelector('.rp-access').click()
  assert.equal(withChoices.menu.querySelector('.rp-heading').textContent, 'Approvals')
  assert.deepEqual([make({ home: true }).text.placeholder, make({}).text.placeholder], ['Describe a task', 'Work with Remixxx'])
  const source = readFileSync(new URL('./ui/lib/prompt.js', import.meta.url), 'utf8')
  assert.doesNotMatch(source, /const (approvals|levels) =/, 'no list of approvals or levels in the library')
})

test('explorer: the effort of a chat stays the same step after the first message', { skip }, async () => {
  await page()
  Object.assign(globalThis, { addEventListener() {}, matchMedia: () => ({ matches: true }), MutationObserver: window.MutationObserver, requestAnimationFrame: run => setTimeout(run) })
  const { levels } = await import('./ui/prompt-data.js')
  const { createWorkspace } = await import('./ui/workspace.js')
  const draw = () => document.body.replaceChildren(desk.view('workspace'))
  const desk = createWorkspace({ prefs: { density: 'comfortable' }, save() {}, send: draw, copy() {}, notify() {}, render: draw, search() {}, back() {} })
  draw()
  const state = () => { const { dataset } = document.querySelector('.ws-main .r-prompt'); return [dataset.effort, 'top' in dataset, 'home' in dataset] }
  assert.deepEqual(state(), ['Balanced', false, true])
  const text = document.querySelector('.ws-main textarea')
  text.value = 'Tell me about this project'
  text.oninput()
  text.closest('form').onsubmit(new window.Event('submit', { cancelable: true }))
  assert.deepEqual(state(), ['Balanced', false, false], 'the composer of the conversation')
  assert.ok(levels.some(level => level.label === state()[0]))
})

test('the browser check of the explorer expects the step that Reset effort gives', { skip }, async () => {
  await page()
  const { workspaceDemos } = await import('./ui/workspace-examples.js')
  const demo = workspaceDemos.compactPrompt()
  document.body.replaceChildren(demo)
  demo.querySelector('.rp-picker').click()
  const range = demo.querySelector('.rp-range')
  Object.defineProperty(range, 'valueAsNumber', { value: 0, configurable: true })
  range.oninput()
  const box = demo.querySelector('.r-prompt')
  assert.equal(box.dataset.effort, 'Quick')
  demo.querySelector('[aria-label="Reset effort"]').click()
  const expected = readFileSync(new URL('./ui-checks/tester.cjs', import.meta.url), 'utf8').match(/\[aria-label="Reset effort"\]'\)\.click\(\)\s*assert\.equal\([^\n]*'data-effort'\), '(\w+)'\)/)
  assert.equal(expected?.[1], box.dataset.effort)
})

const toolbar = box => [...box.querySelector('.rp-toolbar').children].filter(el => !el.hidden).map(el => el.getAttribute('aria-label') ?? el.textContent)
const own = name => Object.assign(document.createElement('button'), { textContent: name })
const plus = 'Add files and more'

test('composer: the host has its own dictation and controls at the end', { skip }, async () => {
  const make = await page(), heard = []
  const { box, open } = make({ model: false, end: [own('One'), own('Two')], dictate: button => heard.push(button) })
  assert.deepEqual(toolbar(box), [plus, 'One', 'Two', 'Dictate', 'Send'])
  const mic = box.querySelector('[aria-label=Dictate]')
  mic.click()
  assert.deepEqual([heard[0] === mic, open(), mic.hasAttribute('aria-expanded')], [true, false, false], 'no note of the library')
})

test('composer: end takes one control, a list with empty entries or nothing', { skip }, async () => {
  const make = await page()
  for (const [end, names] of [
    [undefined, []], [null, []], [false, []], [[], []], [[false, null, undefined], []], [own('One'), ['One']],
    [[null, own('One'), false, own('Two')], ['One', 'Two']],
  ]) assert.deepEqual(toolbar(make({ model: false, end }).box), [plus, ...names, 'Dictate', 'Send'], String(end))
})

test('composer: dictate is the note unless the host has its own or wants no microphone', { skip }, async () => {
  const make = await page()
  for (const dictate of [undefined, null, 0, '', true]) {
    const { box, open } = make({ dictate })
    const mic = box.querySelector('[aria-label=Dictate]')
    assert.equal(mic.getAttribute('aria-expanded'), 'false', String(dictate))
    mic.click()
    assert.equal(open(), true, String(dictate))
  }
  assert.ok(!make({ dictate: false }).box.querySelector('[aria-label=Dictate]'))
})

test('composer: the voice button of an empty draft calls the dictation of the host', { skip }, async () => {
  const make = await page()
  for (const options of [{ home: true }, { voice: {} }]) {
    const heard = [], { box, open } = make({ ...options, dictate: button => heard.push(button.className) })
    box.querySelector('.rp-send').click()
    assert.deepEqual([heard, open()], [['rp-send'], false])
  }
  const heard = []
  make({ voice: { onStart: () => heard.push('talk') }, dictate: () => heard.push('mic') }).box.querySelector('.rp-send').click()
  assert.deepEqual(heard, ['talk'], 'a voice mode of its own comes first')
})

test('composer: Stop and Dictate have the names of the host', { skip }, async () => {
  const make = await page()
  const { box } = make({ model: false, onStop() {}, stopLabel: 'Stop generation', dictateLabel: 'Dictate message' })
  assert.deepEqual(toolbar(box), [plus, 'Dictate message', 'Stop generation'])
  assert.deepEqual([...box.querySelector('.rp-toolbar').children].slice(-2).map(el => el.title), ['Dictate message', 'Stop generation'])
  assert.deepEqual(toolbar(make({ model: false, onStop() {}, stopLabel: '', dictateLabel: '' }).box), [plus, 'Dictate', 'Stop'])
})

test('composer: while a reply runs, Stop stands in the place of Send and nothing is sent', { skip }, async () => {
  const make = await page(), heard = []
  const { box, text, type, press } = make({ model: false, onStop: () => heard.push('stop'), onSend: words => heard.push(words) })
  const stop = box.querySelector('[aria-label=Stop]')
  assert.deepEqual([toolbar(box), stop.type, stop.className, !!box.querySelector('[type=submit]')], [[plus, 'Dictate', 'Stop'], 'button', 'rp-send', false])
  type('More words')
  box.addEventListener('submit', () => heard.push('submit'))
  assert.equal(press('Enter'), true, 'no new line')
  assert.deepEqual(heard, [], 'Enter does not submit')
  box.onsubmit(new window.Event('submit', { cancelable: true }))
  assert.deepEqual([heard, text.value], [[], 'More words'])
  stop.click()
  assert.deepEqual(heard, ['stop'])
})

test('composer: onStop that is no function leaves Send', { skip }, async () => {
  const make = await page()
  for (const onStop of [undefined, null, false, 0, '', true]) {
    const heard = [], { box, press } = make({ model: false, value: 'Hello', onStop, onSend: words => heard.push(words) })
    assert.deepEqual(toolbar(box), [plus, 'Dictate', 'Send'], String(onStop))
    press('Enter')
    assert.deepEqual(heard, ['Hello'], String(onStop))
  }
})

test('composer: update swaps Send and Stop and keeps the draft, the caret and the focus', { skip }, async () => {
  const make = await page(), heard = []
  const { box, text, type, press } = make({ model: false, onSend: words => heard.push(words) })
  type('A long draft')
  text.focus()
  text.setSelectionRange(2, 6)
  const send = box.querySelector('.rp-send')
  box.update({ onStop: () => heard.push('first') })
  box.update({})
  box.update()
  assert.deepEqual(toolbar(box), [plus, 'Dictate', 'Stop'])
  assert.deepEqual([box.querySelector('textarea') === text, document.activeElement === text, text.value, text.selectionStart, text.selectionEnd], [true, true, 'A long draft', 2, 6])
  const stop = box.querySelector('.rp-send')
  stop.focus()
  box.update({ onStop: () => heard.push('second') })
  assert.equal(box.querySelector('.rp-send') === stop && document.activeElement === stop, true)
  stop.click()
  press('Enter')
  assert.deepEqual(heard, ['second'])
  box.update({ onStop: false })
  assert.equal(box.querySelector('.rp-send') === send && document.activeElement === send, true, 'the focus stays on the button')
  box.update({ onStop: () => {} })
  assert.equal(document.activeElement === box.querySelector('[aria-label=Stop]'), true)
  box.update({ onStop: null })
  press('Enter')
  assert.deepEqual(heard, ['second', 'A long draft'])
})

test('composer: a Send that is off does not take the focus of Stop, the draft does', { skip }, async () => {
  const make = await page(), { box, text } = make({ model: false, onStop() {} })
  box.querySelector('[aria-label=Stop]').focus()
  box.update({ onStop: null })
  assert.equal(document.activeElement === text, true)
  box.querySelector('[aria-label="Add files and more"]').focus()
  box.update({ onStop() {} })
  assert.equal(document.activeElement.getAttribute('aria-label'), plus, 'another focus stays')
})

test('composer: the note of the voice button closes when Stop takes its place', { skip }, async () => {
  const make = await page(), { box, menu, open } = make({ home: true })
  box.querySelector('.rp-send').click()
  assert.equal(open(), true)
  menu.tabIndex = -1
  menu.focus()
  box.update({ onStop: null })
  assert.equal(open(), true, 'nothing changes, so the note stays')
  box.update({ onStop() {} })
  assert.deepEqual([open(), document.activeElement === box.querySelector('[aria-label=Stop]')], [false, true])
})

test('composer: every new option together, at rest and while a reply runs', { skip }, async () => {
  const make = await page()
  for (const dictate of [undefined, false, () => {}]) for (const end of [undefined, own('One')]) for (const onStop of [undefined, () => {}]) for (const home of [false, true]) {
    const { box } = make({ home, model: false, dictate, end, onStop })
    const rest = home && dictate !== false ? 'Voice mode' : 'Send'
    const send = onStop ? 'Stop' : rest
    assert.deepEqual(toolbar(box), [plus, ...(end ? ['One'] : []), ...(dictate === false ? [] : ['Dictate']), send])
    box.update({ onStop: onStop ? null : () => {} })
    assert.equal(toolbar(box).at(-1), onStop ? rest : 'Stop')
  }
})

const fileEvent = (box, type, data) => {
  const event = new window.Event(type, { bubbles: true, cancelable: true })
  event[type === 'paste' ? 'clipboardData' : 'dataTransfer'] = data
  box.querySelector('textarea').dispatchEvent(event)
  return event.defaultPrevented
}
const carried = () => ({ types: ['Files'], files: [{ name: 'a.txt', type: 'text/plain' }] })
const shortcut = box => {
  const event = new window.KeyboardEvent('keydown', { key: 'u', metaKey: true, bubbles: true, cancelable: true })
  box.querySelector('textarea').dispatchEvent(event)
  return event.defaultPrevented
}
// How often a picker of the system was asked for.
function pickers() {
  const seen = []
  window.HTMLInputElement.prototype.click = function () { seen.push(this) }
  return seen
}

test('composer: without files nothing picks, drops or pastes one', { skip }, async () => {
  const make = await page(), asked = pickers(), { box, heard } = make({ files: false })
  const add = box.querySelector('.rp-add')
  assert.equal(add.hidden, true)
  // A dragged file is refused: left to the browser it would be opened, and the draft would be gone.
  const data = carried()
  assert.deepEqual([fileEvent(box, 'dragover', data), data.dropEffect, fileEvent(box, 'drop', carried())], [true, 'none', true])
  assert.equal(fileEvent(box, 'paste', carried()), false)
  const words = () => ({ types: ['text/plain'], files: [] })
  assert.deepEqual(['dragover', 'drop', 'paste'].map(type => fileEvent(box, type, words())), [false, false, false], 'text goes on')
  assert.equal(shortcut(box), false)
  assert.deepEqual([asked.length, heard.length, box.querySelectorAll('.rp-preview').length], [0, 0, 0])
  const css = readFileSync(join(here, 'ui/lib/prompt.css'), 'utf8')
  assert.match(css, /\.rp-add\[hidden\][^{]*\{ display: none \}/, 'the style of a button would show it')
})

test('composer: files are taken as before without the option', { skip }, async () => {
  const make = await page()
  for (const files of [undefined, true]) {
    const asked = pickers(), { box } = make({ files })
    assert.equal(box.querySelector('.rp-add').hidden, false)
    assert.equal(shortcut(box), true)
    assert.equal(asked.length, 1)
    assert.deepEqual(['dragover', 'drop'].map(type => fileEvent(box, type, carried())), [true, true])
    assert.equal(box.querySelectorAll('.rp-preview').length, 1)
  }
})

test('composer: without files the + menu and the typed lists keep the other entries', { skip }, async () => {
  const make = await page()
  const list = [{ label: 'Files', pick: 'files' }, { label: 'Plan' }, { label: 'More', items: [{ label: 'Folder', pick: 'folder' }] },
    { label: 'Tools', items: [{ label: 'Search' }, { label: 'Upload', pick: 'files' }] }]
  const { box, names, type, open } = make({ files: false, add: list, suggest: { '@': list, '#': [{ label: 'Photo', pick: 'files' }] } })
  const add = box.querySelector('.rp-add')
  assert.equal(add.hidden, false)
  add.click()
  assert.deepEqual(names(), ['Plan', 'Tools'])
  box.querySelectorAll('.rp-item')[1].click()
  assert.deepEqual(names(), ['Search'])
  type('@')
  assert.deepEqual(names(), ['Plan', 'Tools'])
  type('#')
  assert.equal(open(), false)
  assert.equal(make({ files: false, add: [{ label: 'More', items: [{ label: 'Folder', pick: 'folder' }] }] }).box.querySelector('.rp-add').hidden, true)
})

test('composer: update turns files off and on under a draft', { skip }, async () => {
  const make = await page(), asked = pickers(), { box, text, open, names } = make({ value: 'A draft', attachments: [{ name: 'kept.txt', type: 'text/plain' }], suggest: { '@': [{ label: 'Plan' }, { label: 'Files', pick: 'files' }] } })
  const add = box.querySelector('.rp-add')
  add.focus()
  box.update({ files: false })
  assert.deepEqual([add.hidden, document.activeElement === text, text.value, box.querySelectorAll('.rp-preview').length], [true, true, 'A draft', 1])
  assert.deepEqual([fileEvent(box, 'drop', carried()), box.querySelectorAll('.rp-preview').length], [true, 1])
  box.update({ files: undefined })
  assert.equal(add.hidden, true, 'undefined is not given')
  box.update({ onStop: null })
  assert.equal(add.hidden, true, 'another key changes nothing')
  box.update({ files: true })
  assert.deepEqual([add.hidden, fileEvent(box, 'drop', carried()), box.querySelectorAll('.rp-preview').length], [false, true, 2])
  add.click()
  box.update({ files: false })
  assert.deepEqual([open(), document.activeElement === text], [false, true])
  box.update({ files: true })
  text.value = '@'
  text.setSelectionRange(1, 1)
  text.oninput()
  assert.deepEqual(names(), ['Plan', 'Files'])
  box.update({ files: false })
  assert.deepEqual([open(), names()], [true, ['Plan']])
  box.update({ files: true })
  shortcut(box)
  box.update({ files: false })
  Object.defineProperty(asked.at(-1), 'files', { value: [{ name: 'late.txt', type: 'text/plain' }] })
  asked.at(-1).onchange()
  assert.equal(box.querySelectorAll('.rp-preview').length, 2, 'a picker that was open adds nothing')
})

test('composer: without dictation an empty draft rests on Send, and no note opens', { skip }, async () => {
  const make = await page()
  for (const options of [{ home: true }, { voice: {} }, { voice: { label: 'Start a talk' } }]) {
    const { box, open } = make({ ...options, dictate: false })
    const send = box.querySelector('.rp-send')
    assert.deepEqual([send.getAttribute('aria-label'), send.type, send.disabled, !!send.querySelector('.rp-wave')], ['Send', 'submit', true, false])
    send.click()
    assert.equal(open(), false)
  }
  const heard = [], { box } = make({ dictate: false, voice: { label: 'Start a talk', onStart: () => heard.push('talk') } })
  box.querySelector('[aria-label="Start a talk"]').click()
  assert.deepEqual(heard, ['talk'], 'a voice mode of the host is not dictation')
})

test('composer: an open list closes at once when files go off, also before a slow source answers', { skip }, async () => {
  const make = await page(), asked = pickers(), waiting = []
  const { box, type, names, open } = make({ suggest: { '@': () => new Promise(done => waiting.push(done)) } })
  const list = [{ label: 'Plan' }, { label: 'Upload', pick: 'files' }]
  type('@')
  waiting.shift()(list)
  await 0
  assert.deepEqual(names(), ['Plan', 'Upload'])
  const upload = box.querySelectorAll('.rp-item')[1]
  box.update({ files: false })
  assert.equal(open(), false, 'no old list while the source thinks')
  upload.click()
  assert.equal(asked.length, 0, 'a row that was kept opens no picker')
  waiting.shift()(list)
  await 0
  assert.deepEqual([open(), names()], [true, ['Plan']])
})

const click = (element, detail) => element.dispatchEvent(new window.MouseEvent('click', { detail, bubbles: true, cancelable: true }))

test('composer: a double click on Stop does not send, also when the host ends the reply inside onStop', { skip }, async () => {
  const make = await page()
  for (const voice of [false, true]) {
    const heard = [], { box, text } = make({ ...(voice ? { voice: { onStart: () => heard.push('talk') } } : { value: 'A draft' }), onSend: words => heard.push(words) })
    box.update({ onStop: () => box.update({ onStop: null }) })
    click(box.querySelector('[aria-label=Stop]'), 1)
    const send = box.querySelector('.rp-send')
    click(send.firstChild, 2)
    click(send, 3)
    assert.deepEqual([heard, text.value], [[], voice ? '' : 'A draft'])
    click(send, 1)
    assert.deepEqual(heard, [voice ? 'talk' : 'A draft'], 'a later single click counts')
  }
})

test('composer: a double click on Send does not stop the reply it started', { skip }, async () => {
  const make = await page(), heard = []
  const { box } = make({ value: 'A draft', onSend: words => { heard.push(words); box.update({ onStop: () => heard.push('stop') }) } })
  click(box.querySelector('.rp-send'), 1)
  const stop = box.querySelector('[aria-label=Stop]')
  click(stop.firstChild, 2)
  click(stop, 3)
  assert.deepEqual(heard, ['A draft'])
  click(stop, 1)
  assert.deepEqual(heard, ['A draft', 'stop'], 'a later single click counts')
  click(stop, 2)
  assert.deepEqual(heard, ['A draft', 'stop', 'stop'], 'a double click that began on Stop is as before')
})

test('composer: the button that has just come takes the keyboard and assistive clicks at once', { skip }, async () => {
  const make = await page(), heard = []
  const { box } = make({ value: 'A draft' })
  box.update({ onStop: () => heard.push('stop') })
  box.querySelector('[aria-label=Stop]').click()
  assert.deepEqual(heard, ['stop'])
  // And without a swap before it nothing is held back.
  const fresh = make({ voice: { onStart: () => heard.push('talk') } })
  click(fresh.box.querySelector('.rp-send'), 2)
  assert.deepEqual(heard, ['stop', 'talk'])
})

test('composer: update leaves the field alone and keeps the files already chosen', { skip }, async () => {
  const make = await page()
  for (const form of [{}, { compact: 'row' }, { home: true }]) {
    const { box, text } = make({ ...form, attachments: [{ name: 'one.txt', type: 'text/plain' }, { name: 'two.txt', type: 'text/plain' }] })
    const tiles = [...box.querySelectorAll('.rp-preview')], touched = []
    text.focus()
    text.value = 'A draft'
    text.setSelectionRange(2, 2)
    // Writing the value or the selection, or taking the focus, would end a text that is being composed.
    const { get, set } = Object.getOwnPropertyDescriptor(window.HTMLTextAreaElement.prototype, 'value')
    Object.defineProperty(text, 'value', { configurable: true, get, set(words) { touched.push('value'); set.call(this, words) } })
    text.setRangeText = text.setSelectionRange = () => touched.push('selection')
    text.addEventListener('blur', () => touched.push('blur'))
    for (const next of [{ onStop() {} }, { files: false }, { onStop: null }, { files: true }]) {
      box.update(next)
      const now = [...box.querySelectorAll('.rp-preview')]
      assert.equal(now.length === 2 && now.every((tile, i) => tile === tiles[i]), true, Object.keys(next)[0])
    }
    assert.deepEqual([touched, box.querySelector('textarea') === text, document.activeElement === text, text.value], [[], true, true, 'A draft'])
  }
})

// jsdom has no layout: the field says how wide it is in each form.
function lined(box, text, room) {
  Object.defineProperty(text, 'clientWidth', { configurable: true, get: () => box.hasAttribute('data-row') ? room.one : 336 })
}

test('composer: one row with controls at the end keeps room for the draft, or takes two lines', { skip }, async () => {
  const make = await page()
  assert.equal(make({ compact: 'row', end: own('One') }).box.hasAttribute('data-row'), true, 'nothing is decided without a layout')
  for (const value of ['', 'A draft']) {
    const room = { one: 143 }, { box, text, type } = make({ compact: 'row', end: own('One') })
    lined(box, text, room)
    type(value)
    assert.equal(box.hasAttribute('data-row'), false, value)
    type('')
    assert.equal(box.hasAttribute('data-row'), false, 'and stays so while empty')
    room.one = 144
    type('')
    assert.equal(box.hasAttribute('data-row'), true, value)
    type(value)
    assert.equal(box.hasAttribute('data-row'), true, value)
  }
  for (const end of [undefined, [], [null]]) {
    const { box, text, type } = make({ compact: 'row', end })
    lined(box, text, { one: 40 })
    type('A draft')
    assert.equal(box.hasAttribute('data-row'), true, 'without controls at the end nothing changes')
  }
})

test('composer: files off and on can give the one row its room back', { skip }, async () => {
  const make = await page(), room = { one: 120 }, { box, text, type } = make({ compact: 'row', end: own('One') })
  lined(box, text, room)
  type('')
  room.one = 150
  box.update({ files: false })
  assert.equal(box.hasAttribute('data-row'), true)
})

test('composer: the slide between the forms never makes the page scroll sideways', { skip }, async () => {
  const make = await page(), { box, text, type } = make({ compact: 'row' })
  const slide = {}
  globalThis.matchMedia = () => ({ matches: false })
  text.getBoundingClientRect = () => ({ left: box.hasAttribute('data-row') ? 69 : 12, top: 0, width: 144 })
  text.animate = () => slide
  Object.defineProperty(text, 'scrollHeight', { get: () => 40 })
  type('A draft that needs two lines')
  assert.deepEqual([box.hasAttribute('data-row'), box.style.overflowX], [false, 'clip'])
  slide.onfinish()
  assert.equal(box.style.overflowX, '')
})

test('composer: the first form stands at once, a later width or input slides', { skip }, async () => {
  const make = await page(), seen = []
  globalThis.ResizeObserver = class { constructor(call) { seen.push(call) } observe() {} disconnect() {} }
  globalThis.requestAnimationFrame = call => call()
  globalThis.matchMedia = () => ({ matches: false })
  const room = { one: 42 }, slides = []
  const { box, text, type } = make({ compact: 'row', end: own('One') })
  const resized = seen.at(-1)
  lined(box, text, room)
  text.getBoundingClientRect = () => ({ left: box.hasAttribute('data-row') ? 69 : 12, top: 0, width: 144 })
  text.animate = () => (slides.push(box.hasAttribute('data-row')), {})
  resized()
  assert.deepEqual([box.hasAttribute('data-row'), slides], [false, []], 'mounted in two lines, without a slide')
  room.one = 200
  resized()
  assert.deepEqual([box.hasAttribute('data-row'), slides], [true, [true]], 'a wider field slides back')
  room.one = 42
  type('')
  assert.deepEqual(slides, [true, false])
})

test('composer: canSend false holds Send back, by press, Enter and submission; an open list still chooses', { skip }, async () => {
  const make = await page(), sent = []
  const { box, text } = make({ canSend: false, value: 'hello', onSend: value => sent.push(value), suggest: { '/': [{ label: 'Plan', insert: '/plan ' }] } })
  const send = box.querySelector('.rp-send'), submit = () => box.dispatchEvent(new window.Event('submit', { cancelable: true }))
  const enter = () => text.dispatchEvent(new window.KeyboardEvent('keydown', { key: 'Enter', bubbles: true, cancelable: true }))
  assert.equal(send.disabled, true)
  send.click(); enter(); submit()
  assert.deepEqual([sent, text.value], [[], 'hello'])
  text.value = '/pl'; text.setSelectionRange(3, 3); text.dispatchEvent(new window.Event('input'))
  enter()
  assert.deepEqual([text.value, sent, send.disabled], ['/plan ', [], true])
  box.update({ canSend: true })
  assert.equal(send.disabled, false)
  send.focus()
  box.update({ canSend: false })
  assert.deepEqual([send.disabled, document.activeElement === text], [true, true])
  // A key left out changes nothing.
  box.update({ files: false })
  assert.equal(send.disabled, true)
  box.update({ canSend: true })
  enter()
  assert.deepEqual(sent, ['/plan '])
})

test('composer: canSend false leaves Stop and the voice button alone', { skip }, async () => {
  const make = await page()
  let stopped = 0, talked = 0
  const { box, text } = make({ canSend: false, onStop: () => stopped++, value: 'x' })
  const stop = box.querySelector('.rp-send')
  stop.click()
  assert.deepEqual([stop.disabled, stopped], [false, 1])
  stop.focus()
  box.update({ onStop: null })
  assert.deepEqual([box.querySelector('.rp-send').disabled, document.activeElement === text], [true, true])
  const talk = make({ canSend: false, home: true, voice: { onStart: () => talked++ } })
  talk.box.querySelector('.rp-send').click()
  assert.deepEqual([talk.box.querySelector('.rp-send').disabled, talked], [false, 1])
})
