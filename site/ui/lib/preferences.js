import { blockSource } from './code-block.js'
import { icon, button, iconButton, navRow, field, setting, toggle, select } from './index.js'

const presets = {
  remixxx: ['#FFFFFF', '#1A1C1F', '#181818', '#FFFFFF'],
  graphite: ['#F4F6F9', '#242832', '#171A22', '#E8ECF4'],
  paper: ['#FBF7EF', '#30291F', '#241E19', '#F9F3E6']
}
const accents = { blue: '#2C68C7', purple: '#8052BE', green: '#117952', orange: '#B34C10' }
const fonts = { system: '', serif: 'ui-serif, Georgia, serif', mono: 'var(--ui-code)' }
const choices = {
  theme: { system: 'System', light: 'Light', dark: 'Dark' },
  density: { default: 'Default', compact: 'Compact' },
  preset: { remixxx: 'Remixxx', graphite: 'Graphite', paper: 'Paper' },
  accent: { blue: 'Blue', purple: 'Purple', green: 'Green', orange: 'Orange' },
  font: { system: 'System', serif: 'Serif', mono: 'Monospace' }
}
const colors = ['lightBackground', 'lightForeground', 'darkBackground', 'darkForeground']

export const preferenceDefaults = Object.freeze({
  theme: 'system', density: 'default', icons: true, preset: 'remixxx', accent: 'blue',
  font: 'system', textSize: 14, codeSize: 12,
  lightBackground: '', darkBackground: '', lightForeground: '', darkForeground: ''
})

export function validPreference(key, value) {
  if (typeof key !== 'string' || !Object.hasOwn(preferenceDefaults, key)) return false
  if (colors.includes(key)) return typeof value === 'string' && (value === '' || /^#[0-9a-f]{6}$/i.test(value))
  if (key === 'icons') return typeof value === 'boolean'
  if (key === 'textSize') return Number.isInteger(value) && value >= 12 && value <= 18
  if (key === 'codeSize') return Number.isInteger(value) && value >= 11 && value <= 16
  return typeof value === 'string' && Object.hasOwn(choices[key], value)
}

function normalize(value) {
  const result = { ...preferenceDefaults }
  for (const key of Object.keys(result)) if (validPreference(key, value?.[key])) result[key] = value[key]
  return result
}

function palette(p) { return colors.map((key, i) => p[key] || presets[p.preset][i]) }

export function applyPreferences(host, value) {
  const p = normalize(value)
  const [lightBg, lightInk, darkBg, darkInk] = palette(p)
  const set = (name, v) => host.style.setProperty('--' + name, v)
  host.dataset.theme = p.theme
  host.dataset.density = p.density
  host.dataset.icons = String(p.icons)
  set('rx-bg', 'light-dark(' + lightBg + ',' + darkBg + ')')
  set('ui-ink', 'light-dark(' + lightInk + ',' + darkInk + ')')
  set('rx-text', 'var(--ui-ink)')
  set('rx-action', p.accent === 'blue' ? '' : accents[p.accent])
  set('rx-link', p.accent === 'blue' ? '' : 'light-dark(' + accents[p.accent] + ',color-mix(in srgb,' + accents[p.accent] + ' 55%,white))')
  set('ui-accent', p.accent === 'blue' ? '' : accents[p.accent])
  set('ui-font', fonts[p.font])
  set('rx-body', p.textSize + 'px')
  set('rx-label', p.textSize - 1 + 'px')
  set('rx-small', p.textSize - 2 + 'px')
  set('ui-mono', '400 ' + p.codeSize + 'px/1.8 var(--ui-code)')
}

function make(tag, cls, ...children) {
  const el = document.createElement(tag)
  el.className = cls
  el.append(...children)
  return el
}
const div = (cls, ...children) => make('div', cls, ...children)
const text = (cls, ...children) => make('span', cls, ...children)
/** A titled group of setting rows. */
export function settingsSection(title, ...rows) {
  const el = make('section', 'pf-section', make('h3', '', title), ...rows)
  el.dataset.component = 'SettingsSection'
  return el
}
const section = settingsSection
/** The scrolling page of a settings view: a title, a sentence and sections. */
export function settingsPage(title, hint, ...children) {
  const main = div('pf-main', div('pf-content', make('h2', '', title), make('p', '', hint), ...children))
  main.dataset.component = 'SettingsPage'
  main.tabIndex = 0
  return main
}
/** Light, dark or system, each shown as a small window. */
export function modePicker(value, onChange, name = 'Color mode') {
  const group = div('pf-modes')
  group.setAttribute('role', 'radiogroup')
  group.setAttribute('aria-label', name)
  group.dataset.component = 'ModePicker'
  for (const [id, title] of Object.entries(choices.theme)) {
    const chip = make('button', 'pf-mode pf-' + id)
    chip.type = 'button'
    chip.title = title
    chip.setAttribute('role', 'radio')
    chip.setAttribute('aria-label', title)
    chip.setAttribute('aria-checked', String(id === value))
    for (const scheme of id === 'system' ? ['light', 'dark'] : [id]) {
      chip.append(div('pf-sample pf-sample-' + scheme,
        div('pf-window', div('pf-rail', icon('layers', 7)), div('pf-lines',
          text(''), text(''), text(''), text(''), text(''), text(''), text('')))))
    }
    chip.onclick = () => {
      for (const other of group.children) other.setAttribute('aria-checked', String(other === chip))
      onChange?.(id)
    }
    group.append(chip)
  }
  return group
}
/** A colour shown as a swatch and its hex code. The system colour panel edits it. */
export function colorWell(name, value, onChange) {
  const dot = text('pf-dot')
  const code = text('', value.toUpperCase())
  dot.style.background = value
  const input = make('input', '')
  input.type = 'color'
  input.value = value
  input.setAttribute('aria-label', name)
  input.onchange = () => {
    dot.style.background = input.value
    code.textContent = input.value.toUpperCase()
    onChange?.(input.value.toUpperCase())
  }
  const el = make('label', 'pf-color', dot, code, input)
  el.dataset.component = 'ColorWell'
  return el
}
const sizeChoices = (min, max) => Object.fromEntries(Array.from({length: max - min + 1}, (_, i) => [min + i, min + i + ' px']))

// The pages this part builds itself: they edit the preference values. Any other page is the host's.
const glyphs = {
  'Layout': 'layout', 'Color mode': 'monitor', 'Accent': 'palette', 'Typography': 'type', 'Theme presets': 'layers',
  'General': 'settings', 'Appearance': 'sun', 'Advanced': 'sliders', 'Export settings': 'download'
}
const builtIn = [
  { label: 'Workspace', pages: ['Layout', 'Color mode', 'Accent', 'Typography', 'Theme presets'] },
  { label: 'App', pages: ['General', 'Appearance', 'Advanced'] },
  { label: 'Data', pages: ['Export settings'] }
]
const hints = {
  'Appearance': 'colors fonts background foreground look style theme light dark',
  'Advanced': 'font size text code',
  'General': 'density compact sidebar icons',
  'Export settings': 'json copy download'
}
const initialView = () => ({ page: 'Appearance', query: '', advanced: false, scroll: 0, navScroll: 0 })
const sessions = new WeakMap()
const defaultSession = {}

export function preferences({ value, onChange, onBack, session, pages = builtIn, windowControls = false } = {}) {
  const groups = pages.map(group => [group.label, group.pages.map(page => typeof page === 'string' ? { label: page, icon: glyphs[page], keywords: hints[page] } : page)])
  const all = groups.flatMap(([, entries]) => entries)
  // A host can keep the current section across remounts with a stable session object.
  const key = session || (onChange ? defaultSession : {})
  const view = sessions.get(key) || initialView()
  sessions.set(key, view)
  if (!all.some(page => page.label === view.page)) view.page = all[0]?.label
  const p = normalize(value)
  const root = div('r-preferences')
  root.dataset.component = 'Preferences'
  const nav = make('nav', 'pf-nav')
  nav.setAttribute('aria-label', 'Settings sections')
  const content = div('pf-content')
  const main = div('pf-main', content)
  main.dataset.rows = 'compact'
  main.tabIndex = 0
  nav.onscroll = () => { view.navScroll = nav.scrollTop }
  main.onscroll = () => { view.scroll = main.scrollTop }
  const status = div('pf-status')
  status.setAttribute('role', 'status')
  function set(key, next) {
    if (!validPreference(key, next) || p[key] === next) return
    p[key] = next
    onChange?.(key, next)
    if (!onChange) applyPreferences(root.closest('.rx2') || root, p)
    if (root.isConnected) {
      const focus = [...content.querySelectorAll('button,input,select,summary')].indexOf(document.activeElement)
      render()
      content.querySelectorAll('button,input,select,summary')[focus]?.focus({ preventScroll: true })
    }
  }
  function picker(key, label, values = choices[key]) {
    const options = Object.entries(values).map(([value, label]) => ({ value, label }))
    return select(label, options, String(p[key]), value => set(key, typeof p[key] === 'number' ? Number(value) : value))
  }
  function back() {
    sessions.delete(key)
    if (onBack) onBack()
    else root.dispatchEvent(new CustomEvent('preferences-back', { bubbles: true }))
  }
  function go(page) {
    view.page = page
    view.scroll = 0
    view.query = search.value = ''
    list()
    render()
    main.focus({ preventScroll: true })
  }
  function list() {
    const q = view.query.trim().toLowerCase()
    nav.replaceChildren()
    for (const [group, entries] of groups) {
      const matching = entries.filter(page => (group + ' ' + page.label + ' ' + (page.keywords || '')).toLowerCase().includes(q))
      if (!matching.length) continue
      nav.append(div('pf-group', group))
      for (const { label, icon: glyph, avatar } of matching) {
        const item = navRow(label, p.icons && !avatar && glyph || undefined, label === view.page, () => go(label))
        if (avatar) item.prepend(text('pf-avatar', avatar))
        nav.append(item)
      }
    }
    if (!nav.childElementCount) nav.append(div('pf-group', 'No matching settings'))
  }
  const search = field('Search settings', { search: true, placeholder: 'Search', value: view.query,
    onInput: value => { view.query = value; list() } })
  search.onkeydown = event => {
    if (event.key === 'Enter') nav.querySelector('button')?.click()
    if (event.key === 'ArrowDown') { event.preventDefault(); nav.querySelector('button')?.focus() }
  }
  const side = make('aside', 'pf-side', navRow('Back to app', 'arrowRight', false, back),
    div('pf-search', icon('search'), search), nav)
  // Drawn window buttons are for a page that shows a window. In a real one the system draws them.
  if (windowControls) side.prepend(div('pf-lights', text(''), text(''), text('')))
  if (windowControls) side.firstChild.setAttribute('aria-hidden', 'true')
  const mobile = div('pf-mobile', iconButton('Back to app', 'chevronLeft', back),
    select('Settings section', all.map(({ label }) => ({ value: label, label })), view.page, go))
  root.append(side, div('pf-body', mobile, main), status)

  function modeRow() {
    return setting('Color mode', modePicker(p.theme, id => set('theme', id)), 'Light, dark, or the same as your system')
  }

  const exportData = () => JSON.stringify({ version: 1, appearance: p }, null, 2)
  function download() {
    const link = make('a', '')
    link.href = URL.createObjectURL(new Blob([exportData()], { type: 'application/json' }))
    link.download = 'remixxx-appearance.json'
    link.click()
    setTimeout(() => URL.revokeObjectURL(link.href), 1000)
  }
  async function copy() {
    try {
      await navigator.clipboard.writeText(exportData())
      status.textContent = 'Settings copied'
    } catch {
      status.textContent = 'Clipboard unavailable. Use Download settings.'
    }
    setTimeout(() => { status.textContent = '' }, 2300)
  }
  function themeRow() {
    const pick = picker('preset', 'Theme')
    pick.classList.add('pf-preset')
    pick.prepend(text('pf-aa', 'Aa'))
    return setting('Theme', div('pf-actions', iconButton('Download settings', 'download', download),
      iconButton('Copy settings', 'copy', copy), pick), 'A ready-made set of colors to start from')
  }
  function accentRow() {
    const pick = picker('accent', 'Accent')
    pick.classList.add('pf-accent')
    const dot = text('pf-dot')
    dot.style.background = accents[p.accent]
    pick.prepend(dot)
    return setting('Accent', pick, 'The color of selected and highlighted parts')
  }
  function colorRow(name, hint) {
    const dark = p.theme === 'dark' || (p.theme === 'system' && matchMedia('(prefers-color-scheme: dark)').matches)
    const key = (dark ? 'dark' : 'light') + name
    const current = palette(p)[colors.indexOf(key)]
    return setting(name, colorWell(name, current, value => set(key, value)), hint)
  }
  function fontRow() {
    const pick = picker('font', 'Font')
    pick.classList.add('pf-font')
    return setting('Font', pick, 'The typeface of menus and buttons')
  }
  const advanced = () => [
    setting('Text size', picker('textSize', 'Text size', sizeChoices(12, 18)), 'Adjust the size of interface text'),
    setting('Code size', picker('codeSize', 'Code size', sizeChoices(11, 16)), 'Adjust the size of code samples'),
    setting('Custom colors', button('Use preset colors', { onPress: () => colors.forEach(key => set(key, '')) }), 'Clear background and foreground overrides')
  ]
  const layout = () => [
    setting('Density', picker('density', 'Density'), 'Set the spacing of controls and navigation'),
    setting('Show sidebar icons', toggle('Show sidebar icons', p.icons, value => set('icons', value)))
  ]

  function render() {
    mobile.querySelector('select').value = view.page
    const header = (hint, ...children) => content.replaceChildren(make('h2', '', view.page), make('p', '', hint), ...children)
    const own = all.find(page => page.label === view.page)
    if (!own) content.replaceChildren()
    else if (own.content) header(own.hint ?? '', ...own.content())
    else switch (view.page) {
      case 'Appearance': {
        const more = make('details', 'pf-more', make('summary', '', 'Advanced', icon('chevronRight', 13)), ...advanced())
        more.open = view.advanced
        more.ontoggle = () => { if (more.isConnected) view.advanced = more.open }
        header('Set how the app looks',
          section('Look', modeRow(), themeRow(), accentRow(),
            colorRow('Background', 'The color behind everything'),
            colorRow('Foreground', 'The color of text'), fontRow()), more)
        break
      }
      case 'General': header('Adjust the workspace to your preferences', section('Interface', ...layout(), modeRow())); break
      case 'Layout': header('Choose how the workspace is spaced', section('Navigation', ...layout())); break
      case 'Color mode': header('Choose a light or dark workspace', section('Colors', modeRow())); break
      case 'Accent': header('Set the highlight color for controls', section('Highlights', accentRow())); break
      case 'Theme presets': header('Choose a starting point for both color modes', section('Themes', themeRow(), modeRow())); break
      case 'Typography': header('Adjust text and code samples', section('Type', fontRow(), ...advanced().slice(0, 2))); break
      case 'Advanced': header('Fine-tune fonts and colors', section('Appearance', ...advanced())); break
      case 'Export settings':
        header('Save a portable copy of your appearance settings', section('JSON', themeRow(), make('pre', '', blockSource(exportData(), 'settings.json').code)))
        break
      // A name that is no built-in page, without content of the host: its title alone.
      default: header('')
    }
    main.scrollTop = view.scroll
  }
  list()
  render()
  requestAnimationFrame(() => {
    if (root.isConnected) { nav.scrollTop = view.navScroll; main.scrollTop = view.scroll }
  })
  return root
}
