import { exampleCode } from './example-code.js'
import { createWorkspace } from './workspace.js'
import { preferenceAction } from './actions.mjs'
import * as ui from './lib/index.js'
import { config, pages, parts, routes, prompts, resolve, transition, examples, snippet } from './catalog.mjs'
import { playground, gallery, download, div, node, markChanges } from './views.js'

document.querySelector('meta[name="description"]')?.setAttribute("content",
  `Explore Remixxx UI ${config.version}. Try the components, inspect their dimensions and download the web library.`)
const { button, icon, iconButton, segmented, menu, dialog } = ui
const root = document.documentElement
const app = document.querySelector('#app')
const narrow = matchMedia('(max-width: 768px)')
const pageFromURL = () => {
  const id = location.hash.slice(1)
  return routes.includes(id) || pages.some(p => p.id === id) ? id : 'workspace'
}
const defaults = ui.preferenceDefaults
const storage = 'remixxx.ui.preferences.v' + config.schema
const prefs = { ...defaults }
try {
  const saved = JSON.parse(localStorage.getItem(storage))
  for (const key of Object.keys(prefs)) if (ui.validPreference(key, saved?.[key])) prefs[key] = saved[key]
} catch { /* Storage is optional. */ }
function save(key, value) {
  if (!ui.validPreference(key, value)) return
  prefs[key] = value
  if (Object.hasOwn(state, key)) state[key] = value
  ui.applyPreferences(root, prefs)
  try { localStorage.setItem(storage, JSON.stringify(prefs)) } catch { /* Session only. */ }
}
let beforeSettings = 'workspace'

let state = {
  theme: prefs.theme, density: prefs.density, icons: prefs.icons, page: pageFromURL(),
  scene: 'appearance', messages: [], draft: '', filter: '', project: '', form: '', control: ''
}
let collapsed = false
let drawer = false
let tool = ''
let selected
let timer
const notify = text => {
  const toast = document.querySelector('#toast')
  toast.textContent = text
  clearTimeout(timer)
  timer = setTimeout(() => { toast.textContent = '' }, 2400)
}
async function copy(text) {
  try {
    await navigator.clipboard.writeText(text)
    notify('Copied to clipboard')
  } catch { notify('Clipboard unavailable. Select the text to copy it.') }
}
function openDialog(el) {
  document.body.append(el)
  el.addEventListener('close', () => el.remove(), { once: true })
  el.showModal()
}
function showDialog() {
  const select = ui.select('Theme', config.themes, state.theme)
  const cancel = button('Cancel', { onPress: () => el.close() })
  const apply = button('Apply', { tone: 'primary', onPress: () => {
    el.close()
    send('theme', select.querySelector('select').value)
  } })
  const el = dialog('Appearance', ui.setting('Theme', select), div('line end', cancel, apply))
  openDialog(el)
}
const desk = createWorkspace({ prefs, save, send, copy, notify, search, render,
  back: () => send('page', beforeSettings) })
function search() {
  openDialog(ui.spotlight({ items: [
    ...desk.commands(),
    ...pages.map(p => ({ label: p.title, value: () => send('page', p.id), group: 'Components', glyph: p.glyph, hint: [...parts.filter(part => part.pages.includes(p.id)).map(part => part.title), ...p.parts].join(' · ') }))
  ], onSelect: run => run() }))
}
function send(type, value) {
  const nav = type === 'page' || type === 'scene'
  if (type === 'page' && value === 'settings' && state.page !== value) beforeSettings = state.page
  state = transition(state, { type, value })
  if (type === 'reset') {
    Object.assign(prefs, defaults)
    save('theme', defaults.theme)
  } else if (ui.validPreference(type, value)) save(type, value)
  if (type === 'scene') Object.assign(state, { messages: [], draft: '' })
  if (nav) {
    drawer = false
    tool = ''
    selected = undefined
    if (pageFromURL() !== state.page) history.pushState({}, '', '#' + state.page)
  }
  render(nav)
  if (nav) document.querySelector('main')?.focus({ preventScroll: true })
}

function submit(text) {
  const change = preferenceAction(text)
  if (change) { state.draft = ''; save(change.key, change.value); render(); notify('Preference updated'); return }
  const action = resolve(text)
  if (action.type === 'page' || action.type === 'scene') {
    send(action.type, action.value)
    return
  }
  const feedback = {
    theme: 'Theme set to ' + action.value + '.',
    density: 'Density set to ' + action.value + '.',
    icons: action.value ? 'Sidebar icons shown.' : 'Sidebar icons hidden.',
    reset: 'Appearance reset to system defaults.',
    help: 'This local demo understands “' + prompts.join('”, “') + '” and “Open” followed by any page name.'
  }[action.type]
  if (state.page === 'playground') state.messages.push([text, feedback])
  else notify(feedback)
  send(action.type, action.value)
  const scroll = document.querySelector('.scroll-thread')
  if (scroll) scroll.scrollTop = scroll.scrollHeight
  document.querySelector('.r-composer textarea')?.focus()
}

function selectPrompt(text) {
  const area = document.querySelector('.r-composer textarea')
  area.value = text
  area.dispatchEvent(new Event('input'))
  area.focus()
}
const showCode = name => openTool('code', name)
const inspect = name => openTool('inspect', name)
const ctx = () => ({ state, copy, send, notify, search, showDialog, showCode, inspect, submit, selectPrompt,
  openFiles: desk.openFiles,
  draft: text => { state.draft = text }, change: type => value => send(type, value) })

function toggleSidebar() {
  if (narrow.matches) { drawer = !drawer; tool = '' }
  else collapsed = !collapsed
  render()
  document.querySelector(drawer ? '.rail .find' : '[aria-label="Toggle sidebar"]')?.focus()
}
function sidebar() {
  const mark = node('img', 'brand')
  mark.src = './mark.svg'
  mark.alt = ''
  const header = div('brand-line', mark, node('strong', '', 'Remixxx UI'), node('span', 'version', config.version),
    iconButton('Toggle sidebar', 'panelLeft', toggleSidebar))
  const find = button('Search', { glyph: 'search', tone: 'ghost', onPress: search })
  find.classList.add('find')
  find.append(node('kbd', '', /Mac/.test(navigator.platform) ? '⌘ K' : 'Ctrl K'))
  const nav = node('nav', 'nav')
  nav.setAttribute('aria-label', 'Components')
  let group = ''
  for (const page of pages) {
    // The archived comparison remains reachable from the guide, search and old bookmarks.
    if (page.id === 'reference') continue
    if (page.group !== group) {
      group = page.group
      nav.append(div('group-label', group))
    }
    nav.append(markChanges(ui.navRow(page.title, state.icons ? page.glyph : undefined, state.page === page.id, () => send('page', page.id)), page.id))
  }
  const workspace = markChanges(ui.navRow('Workspace', 'layout', false, () => send('page', 'workspace')), 'workspace')
  const rail = ui.sidebar(header, find, workspace, nav, div('rail-end', download()))
  rail.classList.add('rail')
  return rail
}
function topbar(page, visible) {
  const title = page.id === 'playground' ? 'Playground' : page.title
  const children = []
  if (!visible) children.push(iconButton('Toggle sidebar', 'panelLeft', toggleSidebar))
  children.push(node('strong', 'page-label', title))
  if (page.id === 'playground') {
    const scene = config.scenes.find(x => x.value === state.scene)
    const change = button(scene.label, { tone: 'ghost' })
    change.append(icon('chevronDown', 13))
    children.push(node('span', 'slash', '/'), menu(change, config.scenes, value => send('scene', value)))
  }
  const tones = segmented('Color scheme', config.themes.map(t => ({ ...t, only: true })), state.theme, value => send('theme', value))
  const measure = iconButton('Inspect', 'pointer', () => openTool(tool === 'inspect' ? '' : 'inspect'))
  measure.append(node('span', 'inspect-label', 'Inspect'))
  measure.setAttribute('aria-pressed', String(tool === 'inspect'))
  const code = iconButton('View code', 'code', () => openTool(tool === 'code' ? '' : 'code'))
  code.setAttribute('aria-pressed', String(tool === 'code'))
  const density = iconButton('Compact density', 'sliders', () => send('density', state.density === 'compact' ? 'default' : 'compact'))
  density.setAttribute('aria-pressed', String(state.density === 'compact'))
  children.push(div('top-actions', tones, density, div('separator'), measure, code))
  const bar = ui.toolbar(...children)
  bar.classList.add('topbar')
  return bar
}

const pretty = n => Math.round(n * 100) / 100 + ' px'
function measurements(el) {
  if (el.matches('.r-select')) el = el.querySelector('select')
  const rect = el.getBoundingClientRect()
  const css = getComputedStyle(el)
  const info = {
    Width: pretty(rect.width), Height: pretty(rect.height),
    Padding: css.padding, Gap: css.gap === 'normal' ? '—' : css.gap,
    Radius: css.borderRadius, Border: css.borderTopWidth, 'Font size': css.fontSize,
    'Line height': css.lineHeight, Weight: css.fontWeight, Tracking: css.letterSpacing,
    Foreground: css.color, Background: css.backgroundColor
  }
  return div('readings', ...Object.entries(info).map(([key, value]) => div('reading', key, node('code', '', value))))
}
const resize = new ResizeObserver(() => {
  if (tool === 'inspect') updateReadings()
})
function updateReadings() {
  const here = app.querySelector('[data-picked]')
  if (here) app.querySelector('.readings')?.replaceWith(measurements(here))
}
function openTool(mode, name) {
  const wasOpen = !!tool
  tool = mode
  selected = name
  render()
  if (!mode && wasOpen) app.querySelector('[aria-label=Inspect]')?.focus()
}
function toolPane(page) {
  const close = iconButton('Close inspector', 'close', () => openTool(''))
  const title = tool === 'code' ? 'Example code' : 'Inspect'
  const body = div('tool-body')
  const pane = node('aside', 'inspector', div('tool-head', node('strong', '', title), close), body)
  const target = app.querySelector('main')
  const parts = [...target.querySelectorAll('[data-component]')].filter(el =>
    el.getClientRects().length && !el.closest('.message-actions') &&
    !el.parentElement.closest('details:not([open])') && !el.closest('.r-menu:not(:popover-open)'))
  function selectElement(el) {
    resize.disconnect()
    target.querySelector('[data-picked]')?.removeAttribute('data-picked')
    el.dataset.picked = 'true'
    selected = el.dataset.component
    const list = parts.map((p, i) => ({ value: String(i), label: p.dataset.component + ' · ' + (i + 1) }))
    body.replaceChildren(ui.select('Rendered component', list, String(parts.indexOf(el)), i => {
      selectElement(parts[i])
      parts[i].scrollIntoView({ block: 'nearest' })
    }), measurements(el), button('Example code', { glyph: 'code', onPress: () => showCode(selected) }),
      node('p', 'subtle', 'Computed in this browser. Select another component in the preview or use the list above.'))
    resize.observe(el)
  }
  if (tool === 'inspect' && parts.length) {
    for (const input of target.querySelectorAll('input, textarea')) input.readOnly = true
    target.addEventListener('mousedown', event => {
      if (event.target.closest('[data-component]')) event.preventDefault()
    }, true)
    target.addEventListener('keydown', event => {
      const el = event.target.closest('[data-component]')
      if (!el || !parts.includes(el)) return
      if (event.key === 'Enter' || event.key === ' ') {
        event.preventDefault()
        selectElement(el)
      } else if (event.target.matches('select') && event.key.startsWith('Arrow')) event.preventDefault()
    }, true)
    selectElement(parts.find(p => p.dataset.component === (selected || page.parts[0])) || parts[0])
    target.addEventListener('click', event => {
      const el = event.target.closest('[data-component]')
      if (el && parts.includes(el)) {
        event.preventDefault()
        event.stopImmediatePropagation()
        selectElement(el)
      }
    }, true)
  } else if (tool === 'inspect') {
    body.append('No component on this page.', button('See measurements', { onPress: () => send('page', 'reference') }))
  } else {
    const options = [...new Set([...page.parts, ...Object.keys(examples)])].map(value => ({ value, label: value }))
    selected ||= options[0].value
    const choose = ui.select('Component', options, selected, showCode)
    const example = Object.hasOwn(examples, selected)
      ? exampleCode('inspect/' + selected, snippet(selected), 'Example', copy)
      : node('p', 'subtle', 'Choose another component to see a code example.')
    body.append(choose, example,
      node('p', 'subtle', 'Import @remixxx/ui/ui.css once and add class="rx2" to the host element.'),
      button('Get started', { onPress: () => send('page', 'guide') }))
  }
  return pane
}

function render(reset = false) {
  app.querySelectorAll('[data-component="PageTabs"]').forEach(tabs => tabs.dispose())
  resize.disconnect()
  ui.applyPreferences(root, prefs)
  if (routes.includes(state.page)) {
    document.title = (state.page === 'settings' ? 'Settings' : 'New chat') + ' · Remixxx UI ' + config.version
    app.replaceChildren(desk.view(state.page))
    return
  }
  const focusable = 'button, input, select, textarea, summary, a'
  const oldFocus = [...app.querySelectorAll(focusable)].indexOf(document.activeElement)
  const oldDetails = [...app.querySelectorAll('main details')].map(el => el.open)
  const oldNav = app.querySelector('.nav')?.scrollTop || 0
  const oldContent = app.querySelector('.scroll-thread, .gallery')?.scrollTop || 0
  const page = pages.find(p => p.id === state.page)
  const visible = narrow.matches ? drawer : !collapsed
  root.dataset.theme = state.theme
  root.dataset.density = state.density
  document.title = page.title + ' · Remixxx UI ' + config.version
  const main = node('main', 'stage', page.id === 'playground' ? playground(ctx()) : gallery(ctx(), page))
  main.tabIndex = -1
  const content = div('content', topbar(page, visible), main)
  if (!reset) main.querySelectorAll('details').forEach((el, i) => { el.open = oldDetails[i] ?? el.open })
  app.replaceChildren(content)
  if (visible) app.prepend(sidebar())
  if (tool) app.append(toolPane(page))
  if (drawer || (tool && matchMedia('(max-width: 1080px)').matches)) {
    const shade = div('shade')
    shade.onclick = drawer ? toggleSidebar : () => openTool('')
    app.append(shade)
    content.inert = true
    if (!drawer && visible) app.querySelector('.rail').inert = true
    if (!drawer) app.querySelector('.inspector button').focus()
  }
  const nav = app.querySelector('.nav')
  if (nav) {
    nav.scrollTop = oldNav
    if (reset) nav.querySelector('[aria-current]')?.scrollIntoView({ block: 'nearest' })
  }
  if (!reset) {
    app.querySelector('.scroll-thread, .gallery').scrollTop = oldContent
    if (oldFocus >= 0) app.querySelectorAll(focusable)[oldFocus]?.focus({ preventScroll: true })
  }
}
addEventListener('keydown', event => {
  if (document.querySelector('dialog[open], :popover-open')) return
  if (event.metaKey || event.ctrlKey) {
    if (event.key.toLowerCase() === 'k') { event.preventDefault(); search(); return }
    if (event.key === ',') { event.preventDefault(); send('page', 'settings'); return }
  }
  if (routes.includes(state.page)) { desk.key(event, state.page); return }
  if (event.key === 'Escape' && (tool || drawer)) drawer ? toggleSidebar() : openTool('')
  if (event.metaKey || event.ctrlKey) {
    if (event.key === '\\') { event.preventDefault(); toggleSidebar() }
  }
})
addEventListener('hashchange', () => send('page', pageFromURL()))
for (const mq of [narrow, matchMedia('(max-width: 1080px)')]) mq.addEventListener('change', () => { drawer = false; render() })
matchMedia('(prefers-color-scheme: dark)').addEventListener('change', () => { if (state.theme === 'system') render() })
render(true)
