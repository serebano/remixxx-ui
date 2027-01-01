import test from 'node:test'
import assert from 'node:assert/strict'
import { iconPath } from '../ui/lib/icons.js'
import { setLabels } from '../ui/lib/labels.js'

const glyph = button => button.querySelector('path').getAttribute('d')
const press = (el, key, fields) => el.dispatchEvent({
  type: 'keydown', key, preventDefault() { this.defaultPrevented = true }, stopPropagation() {}, ...fields,
})

export function screenTests(name, mount) {
  const routing = name === 'routing'
  async function setup(t, width) {
    const env = mount(t, width)
    const { document: doc, root, get } = env
    const host = doc.createElement('main'), side = doc.createElement('aside')
    const bar = doc.createElement('header'), locked = doc.createElement('button')
    locked.setAttribute('inert', '')
    doc.body.append(side, host)
    host.append(bar, root, locked)
    let open = false
    root.matches = selector => selector === ':popover-open' && open
    root.showPopover = () => {
      assert.equal(root.getAttribute('popover'), 'manual')
      assert.equal(root.parentNode, host)
      assert.equal(open, false)
      open = true
    }
    root.hidePopover = () => { assert.ok(open); open = false }
    const events = [], layouts = []
    root.update({ onFullScreen: value => events.push(value), onLayout: layout => layouts.push(layout),
      ...routing ? {} : { help: { id: 'help', label: 'Help' } } })
    await Promise.resolve()
    const button = get('[aria-label="Full screen"]')
    assert.ok(button)
    return { ...env, button, host, bar, side, locked, events, layouts, open: () => open }
  }

  test(name + ' Fit and 0 frame the graph without expanding the stage', async t => {
    const { get, fire, root } = mount(t)
    const fit = get('[data-tool="fit"]'), world = get('.hc-world')
    assert.equal(fit.getAttribute('aria-label'), 'Fit')
    assert.equal(glyph(fit), iconPath('condense'))
    const start = world.style.transform
    for (const shortcut of [true, false]) {
      press(root, '+')
      assert.notEqual(world.style.transform, start)
      if (shortcut) press(root, '0')
      else await fire(fit, 'click')
      assert.equal(world.style.transform, start)
      assert.equal(root.hasAttribute('popover'), false)
    }
  })

  test(name + ' toggles the original stage, fits once and restores focus, pan and zoom', async t => {
    const { root, get, fire, document, host, bar, side, locked, events, layouts, button, open, resize } = await setup(t)
    const world = get('.hc-world'), node = get('.hc-pick')
    const tools = button.parentNode.querySelectorAll('button')
    assert.equal(tools.at(-2), button)
    assert.equal(tools.at(-1).dataset.part, 'help')
    assert.equal(glyph(button), iconPath('expand'))
    assert.equal(button.getAttribute('aria-pressed'), 'false')
    node.focus()
    press(node, 'ArrowRight', { altKey: true })
    const pos = node.parentNode.style.left
    press(root, '0')
    const fit = world.style.transform
    press(root, '+')
    press(root, 'ArrowLeft')
    const before = world.style.transform, zoom = get('.hc-zoom').textContent
    layouts.length = 0
    await fire(button, 'click')
    assert.ok(open())
    assert.equal(root.parentNode, host)
    assert.equal(get('.hc-pick'), node)
    assert.equal(document.activeElement, node)
    assert.equal(node.parentNode.style.left, pos)
    assert.equal(world.style.transform, fit)
    assert.notEqual(fit, before)
    assert.equal(glyph(button), iconPath('shrink'))
    assert.equal(button.getAttribute('aria-label'), 'Exit full screen')
    assert.equal(button.getAttribute('aria-pressed'), 'true')
    assert.ok(get('.hc-top').hasAttribute('data-tauri-drag-region'))
    for (const el of [side, bar, locked]) assert.ok(el.hasAttribute('inert'))
    assert.equal(host.hasAttribute('inert'), false)
    assert.deepEqual(layouts, [])
    press(root, '-')
    const changed = world.style.transform
    assert.notEqual(changed, fit)
    resize([root, 760])
    assert.equal(world.style.transform, changed)
    button.focus()
    press(button, 'F')
    await Promise.resolve()
    assert.ok(!open())
    assert.equal(world.style.transform, before)
    assert.equal(get('.hc-zoom').textContent, zoom)
    assert.equal(document.activeElement, node)
    assert.equal(root.hasAttribute('popover'), false)
    assert.equal(get('.hc-top').hasAttribute('data-tauri-drag-region'), false)
    assert.deepEqual([side, bar, locked].map(x => x.hasAttribute('inert')), [false, false, true])
    assert.deepEqual(events, [true, false])
    assert.equal(layouts.length, 1)
  })

  test(name + ' keeps the selection and panel, then Escape closes one layer at a time', async t => {
    const { root, part, fire, get, open, events, document, button } = await setup(t)
    const trigger = routing ? part('preset') : part('a')
    await fire(trigger, 'click')
    const panel = get(routing ? 'dialog' : '.hc-pop')
    assert.equal(document.activeElement, panel)
    press(panel, 'f')
    await Promise.resolve()
    assert.ok(open())
    assert.equal(get(routing ? 'dialog' : '.hc-pop'), panel)
    assert.equal(document.activeElement, panel)
    assert.equal(trigger.getAttribute('aria-expanded'), 'true')
    press(panel, 'Escape')
    await Promise.resolve()
    assert.ok(open())
    assert.equal(panel.isConnected, false)
    assert.equal(document.activeElement, trigger)
    press(trigger, 'Escape')
    await Promise.resolve()
    assert.ok(!open())
    assert.equal(document.activeElement, trigger)
    await fire(button, 'click')
    await fire(part('help'), 'click')
    assert.ok(get('.hc-panel'))
    await fire(button, 'click')
    assert.ok(get('.hc-panel'))
    assert.deepEqual(events, [true, false, true, false])
  })

  test(name + ' preserves a narrow list, localized controls and text editing', async t => {
    const { root, get, document, fire, button, events, open } = await setup(t, 340)
    root.update({ labels: { fullScreen: 'Enlarge', exitFullScreen: 'Return' } })
    await Promise.resolve()
    assert.equal(button.getAttribute('title'), 'Enlarge')
    const world = get('.hc-world')
    world.scrollTop = 120
    for (const fields of [{ repeat: true }, { isComposing: true }, { ctrlKey: true }, { metaKey: true }, { altKey: true }]) {
      press(button, 'f', fields)
    }
    for (const tag of ['input', 'textarea', 'select', 'div']) {
      const el = document.createElement(tag)
      if (tag === 'div') el.setAttribute('contenteditable', 'true')
      root.append(el)
      press(el, 'f')
      el.remove()
    }
    assert.deepEqual(events, [])
    const field = routing ? get('input') : get('.hc-pick')
    field.focus()
    if (routing) field.value = 'unfinished draft'
    await fire(button, 'click')
    assert.equal(button.getAttribute('title'), 'Return')
    assert.ok(root.hasAttribute('data-list'))
    assert.equal(world.scrollTop, 120)
    world.scrollTop = 220
    if (routing) {
      assert.equal(get('input'), field)
      assert.equal(field.value, 'unfinished draft')
      press(field, 'f')
      assert.ok(open())
    }
    await fire(button, 'click')
    assert.equal(document.activeElement, field)
    assert.equal(world.scrollTop, 120)
    assert.equal(get('[data-edge]'), null)
    assert.deepEqual(events, [true, false])
  })

  test(name + ' releases the background on hide and disposal', async t => {
    const { root, side, button, fire, open, events } = await setup(t)
    await fire(button, 'click')
    root.update({ visible: false })
    await Promise.resolve()
    assert.ok(!open() && !side.hasAttribute('inert'))
    root.update({ visible: true })
    await Promise.resolve()
    press(root, 'f')
    assert.ok(open())
    root.dispose()
    assert.ok(!open() && !side.hasAttribute('inert'))
    assert.deepEqual(events, [true, false, true, false])
  })

  test(name + ' can shrink while expanded and restores the embedded canvas after a view switch', async t => {
    const { root, get, fire, button, open, resize, document } = await setup(t)
    let width = 1500
    Object.defineProperty(root, 'clientWidth', { get: () => open() ? width : 900 })
    resize([root, 760, 900])
    button.focus()
    press(root, '-')
    const before = get('.hc-world').style.transform
    await fire(button, 'click')
    width = 340
    resize([root, 760, width])
    await Promise.resolve()
    assert.ok(root.hasAttribute('data-list'))
    await fire(get('.hc-switch'), 'click')
    assert.ok(!root.hasAttribute('data-list'))
    await fire(get('.hc-switch'), 'click')
    assert.ok(root.hasAttribute('data-list'))
    await fire(button, 'click')
    assert.equal(document.activeElement, button)
    assert.ok(!root.hasAttribute('data-list'))
    assert.equal(get('.hc-world').style.transform, before)
  })

  test(name + ' reads library words and supports per-canvas overrides', async t => {
    setLabels({ fullScreen: 'Window', exitFullScreen: 'Back' })
    t.after(() => setLabels({ fullScreen: undefined, exitFullScreen: undefined }))
    const { root, get } = mount(t)
    const button = get('[aria-label="Window"]')
    assert.ok(button)
    root.update({ labels: { fullScreen: 'Local' } })
    await Promise.resolve()
    assert.equal(button.getAttribute('aria-label'), 'Local')
  })
}
