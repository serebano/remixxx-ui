import { sourceRows } from './example-code.js'
import { button, composer, field, icon, iconButton, menu, message } from './lib/index.js'
import { splitter } from './lib/split.js'

const glyphs = { 'New tab': 'plus', Page: 'file', 'Side chat': 'message', Terminal: 'terminal', Files: 'folder', Slides: 'layout', Sources: 'link' }
const sample = `"""Create color swatches for a small design library and print previews for both light and dark themes.

Each color has a name that stays the same across both previews to help reviewers compare individual values.
Each swatch includes its display name and the accent color, along with the theme's background and foreground values.
We use the same order in each preview to make changes easy to spot when browsing a longer list of color samples.
Keep the swatch list in one place and share it across both themes. This also makes it easy to add a new accent color.
Run the example with the sample palette to print a compact table listing every available swatch and its theme details.
Changes to the palette are reflected immediately the next time you run the example.
"""
from dataclasses import dataclass

@dataclass
class Theme:
    name: str
    canvas: str
    ink: str

LIGHT = Theme("Light", "#ffffff", "#1a1c1f")
DARK = Theme("Dark", "#181818", "#ffffff")

ACCENTS = {
    "Blue": "#339cff",
    "Green": "#40c977",
    "Red": "#fa423e",
}

def swatches(theme):
    for label, color in ACCENTS.items():
        yield theme.name, label, color

for mode in (LIGHT, DARK):
    for swatch in swatches(mode):
        print(*swatch)`
const files = {
  '.gitignore': 'dist/\n.cache/\n__pycache__/',
  'README.md': '# Palette studio\n\nA small library of themes and swatches.',
  ...Object.fromEntries('accent badge canvas card color contrast density export font grid header icons layout menu metrics page palette panel preview radius scale shadows sidebar spacing swatch text theme tokens toolbar typography'.split(' ').map(name =>
    [name + '.py', `"""Preview the ${name} settings."""\nfrom palette import LIGHT, DARK\n\ndef preview(theme):\n    return {\n        "name": "${name}",\n        "color": theme.ink,\n        "background": theme.canvas,\n    }\n\nfor theme in (LIGHT, DARK):\n    print(preview(theme))`]
  )),
  'palette.py': sample
}
const filenames = Object.keys(files)
const fileIcon = file => file.endsWith('.py') ? 'fileCode' : file === '.gitignore' ? 'gitBranch' : 'file'

// Compact paths for the workbench, in the same 24-unit grid as the kit.
const frame = 'M7 3.5h10Q20.5 3.5 20.5 7v10q0 3.5-3.5 3.5H7q-3.5 0-3.5-3.5V7Q3.5 3.5 7 3.5Z'
const marks = {
  Page: 'M8 3.5h8Q19.5 3.5 19.5 7v10q0 3.5-3.5 3.5H8Q4.5 20.5 4.5 17V7Q4.5 3.5 8 3.5ZM9 10h6m-6 4h4',
  'Side chat': 'M19 16.5a8.5 8.5 0 1 0-3 3l4 1-1-4ZM8.5 12h7M12 8.5v7',
  Terminal: frame + 'M7.5 10l2 2-2 2m5 0h4',
  Files: 'M2 9.5Q2 7 4.5 7h4l2.5 2h3.5q2.5 0 2.5 2.5v6q0 2.5-2.5 2.5h-10Q2 20 2 17.5ZM7 7V5.5Q7 3 9.5 3h3L15 5h4.5Q22 5 22 7.5v6q0 2.5-2.5 2.5H17',
  diff: frame + 'M9.5 9.5h5M12 7v5m-2.5 3.5h5',
  reveal: 'M12 2a10 10 0 1 0 10 10M12 7a5 5 0 1 0 5 5m-5 0 8-8m-4 4V5l3-3v3h3l-3 3z',
  expand: 'M14 5h5v5M5 14v5h5'
}
function marked(control, key) {
  if (Object.hasOwn(marks, key)) control.querySelector('svg path').setAttribute('d', marks[key])
  return control
}

// File marks use the kit's grid with a folded corner and two-tone code badge.
function fileMark(control, file, tab = false) {
  const svg = control.querySelector('svg')
  const shape = svg.querySelector('path')
  if (file.endsWith('.py')) {
    svg.classList.add('wb-script')
    shape.setAttribute('d', 'M6 2h8l7 7v9q0 4-4 4H7q-4 0-4-4V6q0-4 3-4Z')
    shape.setAttribute('fill', 'currentColor')
    const corner = shape.cloneNode(false)
    corner.setAttribute('d', 'M13 2v5q0 3 3 3h5v8q0 4-4 4H7q-4 0-4-4V6q0-4 3-4Z')
    const code = shape.cloneNode(false)
    code.setAttribute('fill', 'none')
    code.setAttribute('d', 'M9.5 11.5 7 14l2.5 2.5m5-5L17 14l-2.5 2.5')
    svg.append(corner, code)
  } else if (tab) {
    shape.setAttribute('d', 'M7 3.5h7l6 6V17q0 3.5-3.5 3.5H7q-3.5 0-3.5-3.5V7Q3.5 3.5 7 3.5ZM14 4v3q0 2.5 2.5 2.5H20')
  } else if (file === '.gitignore') {
    svg.classList.add('wb-branch')
  }
  return control
}

function el(tag, classes, ...children) {
  const element = document.createElement(tag)
  element.className = classes
  element.append(...children.filter(child => child != null))
  return element
}

function action(text, glyph, onPress) {
  return button(text, { glyph, onPress, tone: 'ghost' })
}

function landing({ state, open, notify }) {
  const tiles = state.home ? ['Page', 'Terminal', 'Files', 'Slides'] : ['Page', 'Side chat', 'Terminal', 'Files']
  const names = Object.keys(glyphs).slice(1).filter(name => name !== 'Sources' || state.sources)
  const options = menu(iconButton('More options', 'more'), names.map(value => ({ label: value, value, glyph: glyphs[value] })), open)
  const results = el('div', 'wb-results')
  const search = field('Search files or enter a URL', { search: true, placeholder: 'Search files or enter a URL', onInput: filter })
  const view = el('div', 'wb-home', el('div', 'wb-launcher', el('div', 'wb-search', icon('search'), search),
    el('div', 'wb-section', 'Open', options), results))
  let matches
  function filter(query) {
    const term = query.trim().toLowerCase()
    matches = term ? [...names, ...filenames].filter(name => name.toLowerCase().includes(term)) : tiles
    results.classList.toggle('wb-tiles', !term)
    results.replaceChildren(...matches.map(name => marked(action(name, glyphs[name] || fileIcon(name), () => open(name)), name)))
    if (!matches.length) results.append(el('p', '', 'No matching files or tabs'))
  }
  search.addEventListener('keydown', event => {
    if (event.key !== 'Enter' || event.isComposing) return
    event.preventDefault()
    if (matches.length) open(matches[0])
    else notify('This preview searches example files and tabs only.')
  })
  filter('')
  return view
}

function source(file, diff) {
  const code = el('div', 'wb-code')
  code.tabIndex = 0
  code.setAttribute('role','region')
  code.setAttribute('aria-label',file + ' contents')
  const lines = files[file].split('\n')
  const draw = sourceRows(file)
  lines.forEach((line, i) => {
    const text = draw(line)
    const changed = diff && i === lines.length - 1
    code.append(el('div', 'wb-line' + (changed ? ' wb-changed' : ''), el('span', '', (changed ? '+ ' : '') + (i + 1)), text))
  })
  return code
}

function browser({ state, open, copy, header }) {
  const name = state.file
  const tree = el('div', 'wb-tree')
  const rows = el('div', 'wb-rows')
  const code = source(name, state.diff)
  const data = el('div', 'wb-data', code)
  const main = el('div', 'wb-files')
  function filter(query) {
    const matches = filenames.filter(file => file.toLowerCase().includes(query.toLowerCase()))
    rows.replaceChildren(...matches.map(file => {
      const row = fileMark(action(file, fileIcon(file), () => open(file)), file)
      if (file === name) row.setAttribute('aria-current', 'page')
      return row
    }))
    if (!matches.length) rows.append(el('p', '', 'No matching files'))
  }
  const search = field('Filter files', { placeholder: 'Filter files...', search: true, value: state.filter, onInput: value => {
    state.filter = value
    rows.hidden = false
    filter(value)
    updateFolder()
  } })
  function reveal() {
    search.value = state.filter = ''
    rows.hidden = false
    updateFolder()
    filter('')
    rows.querySelector('[aria-current]')?.scrollIntoView({ block: 'nearest' })
  }
  const folder = action('remixxx', 'chevronDown', () => {
    rows.hidden = !rows.hidden
    updateFolder()
  })
  function updateFolder() {
    folder.setAttribute('aria-expanded', String(!rows.hidden))
  }
  updateFolder()
  filter(search.value)
  tree.append(el('div', 'wb-filter', el('div', 'wb-search', icon('search'), search), marked(iconButton('Reveal current file', 'pointer', reveal), 'reveal')), folder, rows)
  const width = () => tree.offsetWidth || state.treeWidth || 250
  const paneWidth = () => data.clientWidth || 704
  const max = () => Math.max(120, paneWidth() - 136)
  function size(n) {
    state.treeWidth = n
    data.style.setProperty('--wb-tree', n + 'px')
  }
  size(state.treeWidth || 250)
  const sash = splitter({ label: 'Resize file tree', axis: 'x', reverse: true, min: () => 120, max, get: width, set: size, reset: 250 })
  Object.assign(sash.style, { right: 'calc(var(--wb-actual) - 4px)', top: '0' })
  // A narrow pane shows either the file or its tree. Keep the split preference
  // for the next time there is enough space to display them together.
  let browsing = false
  const isNarrow = () => paneWidth() < 460
  function toggleTree() {
    if (isNarrow()) browsing = !browsing
    else state.hideTree = !state.hideTree
    syncTree()
    if (browsing) search.focus({ preventScroll: true })
  }
  const toggle = marked(iconButton('Toggle file tree', 'folder', toggleTree), 'Files')
  function syncTree() {
    const narrow = isNarrow()
    if (!narrow) browsing = false
    const shown = narrow ? browsing : !state.hideTree
    toggle.setAttribute('aria-pressed', String(shown))
    code.hidden = browsing
    tree.classList.toggle('wb-tree-only', browsing)
    if (!shown) tree.remove()
    else if (!tree.parentNode) data.append(tree)
    if (narrow || !shown) sash.remove()
    else {
      if (!sash.parentNode) data.append(sash)
      sash.setAttribute('aria-valuemax', String(max()))
      sash.setAttribute('aria-valuenow', String(width()))
    }
  }
  syncTree()
  const observer = new ResizeObserver(() => {
    if (!data.isConnected) return observer.disconnect()
    syncTree()
  })
  observer.observe(data)
  const changeLabel = state.diff ? 'Hide changes' : 'Show changes'
  function toggleDiff() {
    state.diff = !state.diff
    open(name)
  }
  const diff = marked(action(changeLabel, 'diff', toggleDiff), 'diff')
  diff.setAttribute('aria-pressed', String(Boolean(state.diff)))
  const copyFile = () => copy(files[name])
  const destinations = [
    { label: 'Open in a page', glyph: 'file', value: () => { state.blocks.push({ text: files[name] }); open('Page') } },
    { label: 'Open terminal', glyph: 'terminal', value: () => open('Terminal') }
  ]
  const openButton = action('Open', 'edit')
  openButton.append(icon('chevronDown', 14))
  const opts = menu(openButton, destinations, run => run())
  const compact = menu(iconButton('File tools', 'more'), [
    { label: 'Toggle file tree', glyph: 'folder', value: toggleTree },
    { label: changeLabel, glyph: 'diff', value: toggleDiff },
    { label: 'Copy file contents', glyph: 'copy', value: copyFile },
    ...destinations
  ], run => run())
  compact.classList.add('wb-file-menu')
  header.insertBefore(compact, header.lastElementChild.previousElementSibling)
  const slash = () => el('span', 'wb-path-separator', '/')
  const path = el('div', 'wb-path', el('span', '', 'projects ', slash(), ' remixxx ', slash(), ' '), el('strong', '', name))
  main.append(el('div', 'wb-tools', path, diff, iconButton('Copy file contents', 'copy', copyFile), opts, toggle), data)
  return main
}

function page({ state, open, copy }) {
  const content = el('div', 'wb-page-content')
  const title = field('Page title', { placeholder: 'Untitled page', value: state.title, onInput: text => {
    state.title = text
    content.closest('.wb').querySelector('.wb-current .wb-tab-name').textContent = text || 'Untitled page'
  } })
  function insert(block) {
    state.blocks.push(block)
    draw()
    content.lastChild.querySelector('textarea, input')?.focus()
  }
  const recipes = [
    ['To-do list', 'list', '☐ First task\n☐ Second task\n☐ Third task'],
    ['Project tracker', 'grid', ['Project', 'Owner', 'Status']],
    ['Weekly update', 'edit', 'This week\n\nHighlights\n\nNext steps'],
    ['Feedback tracker', 'pointer', ['Feedback', 'Priority', 'Status']]
  ]
  function table(cells, number) {
    const grid = el('div', 'wb-table')
    for (let i = 0; i < 9; i++) {
      grid.append(field('Table ' + number + ', cell ' + (i + 1), { value: cells[i], onInput: text => { cells[i] = text } }))
    }
    return grid
  }
  function draw() {
    content.replaceChildren(title)
    if (!state.blocks.length) {
      const templates = recipes.map(([label, glyph, text]) => action(label, glyph, () => {
        if (!title.value) title.value = state.title = label
        title.dispatchEvent(new Event('input'))
        insert(Array.isArray(text) ? { cells: [...text] } : { text })
      }))
      content.append(el('div', 'wb-templates', ...templates, iconButton('Start a blank page', 'more', () => insert({ text: '' }))))
    }
    state.blocks.forEach((block, i) => {
      let node
      if (block.cells) node = table(block.cells, i + 1)
      else if (block.image) node = el('div', 'wb-art', icon('image', 28))
      else {
        node = el('textarea', '')
        node.setAttribute('aria-label', 'Text block ' + (i + 1))
        node.placeholder = 'Write something…'
        node.value = block.text
        node.rows = Math.min(18, Math.max(3, block.text.split('\n').length))
        node.oninput = () => { block.text = node.value }
      }
      const remove = iconButton('Remove block ' + (i + 1), 'close', () => {
        state.blocks.splice(i, 1)
        draw()
      })
      content.append(el('div', 'wb-block', node, remove))
    })
  }
  draw()
  function share() {
    copy([title.value || 'Untitled page', ...state.blocks.map(block => block.cells?.join('\t') ?? block.text ?? '[Image]')].join('\n\n'))
  }
  const tools = el('div', 'wb-page-tools',
    el('div', 'wb-pill', iconButton('Insert text', 'type', () => insert({ text: '' })),
      iconButton('Insert sample image', 'image', () => insert({ image: true })),
      iconButton('Insert table', 'layout', () => insert({ cells: [] })),
      iconButton('Insert checklist', 'plus', () => insert({ text: '☐ ' }))),
    iconButton('Open side chat', 'message', () => open('Side chat')),
    action('Share', 'copy', share))
  return el('div', 'wb-page', tools, content)
}

function sideChat({ state }) {
  const transcript = el('div', 'wb-transcript')
  transcript.setAttribute('role', 'log')
  function draw() {
    transcript.replaceChildren(...state.messages.map(text => message(text, 'user')))
    if (!state.messages.length) transcript.append(el('div', 'wb-empty', icon('message', 22), 'Side chat'))
    else transcript.append(el('small', '', 'Preview only. Messages stay in this tab.'))
    transcript.scrollTop = transcript.scrollHeight
  }
  draw()
  return el('div', 'wb-chat', transcript, composer({
    placeholder: 'Ask a follow-up', value: state.draft, onInput: text => { state.draft = text },
    onSend(text) { state.messages.push(text); draw() }
  }))
}

function terminal({ state }) {
  const history = state.terminalHistory ??= []
  const entries = state.terminalEntries ??= []
  const log = el('pre', 'wb-log')
  log.setAttribute('role', 'log')
  log.setAttribute('aria-label', 'Terminal output')
  const prompt = () => el('span', 'wb-prompt', 'projects ', el('span', '', '%'))
  const input = el('input', 'wb-command')
  input.ariaLabel = 'Demo terminal'
  input.value = state.command ?? ''
  input.autocomplete = 'off'
  input.autocapitalize = 'off'
  input.setAttribute('autocorrect', 'off')
  input.spellcheck = false
  const form = el('form', 'wb-command-line', prompt(), input)
  const view = el('div', 'wb-terminal', log, form)
  let cursor = history.length
  let draft = input.value
  input.oninput = () => { state.command = input.value }
  input.onkeydown = event => {
    if (event.isComposing || !['ArrowUp', 'ArrowDown'].includes(event.key)) return
    event.preventDefault()
    if (cursor === history.length) draft = input.value
    cursor = Math.max(0, Math.min(history.length, cursor + (event.key === 'ArrowUp' ? -1 : 1)))
    input.value = state.command = history[cursor] ?? draft
    input.setSelectionRange(input.value.length, input.value.length)
  }
  function append(command) {
    const [verb, ...args] = command.split(/\s+/)
    let result = ''
    switch (verb) {
      case 'help': result = 'Demo commands   ls   pwd   cat FILE   echo TEXT   clear'; break
      case 'pwd': result = '/projects/remixxx'; break
      case 'ls':
        result = el('span', 'wb-listing', ...[...filenames]
          .sort((a, b) => a.localeCompare(b, 'en'))
          .map(name => el('span', '', name)))
        break
      case 'echo': result = args.join(' '); break
      case 'cat': result = filenames.includes(args[0]) ? files[args[0]] : 'Choose an example file from ls.'; break
      default: result = 'Unknown demo command. Type help for examples.'
    }
    log.append(el('span', 'wb-entry', el('span', 'wb-command-line', prompt(), el('span', '', command)), result))
  }
  if (!state.terminalCleared) log.append(el('span', 'wb-terminal-help', 'Remixxx demo terminal\nType help to list sample commands.'))
  entries.forEach(append)
  if (entries.length) requestAnimationFrame(() => { view.scrollTop = view.scrollHeight })
  form.onsubmit = event => {
    event.preventDefault()
    const command = input.value.trim()
    if (!command) return
    if (command !== history.at(-1)) history.push(command)
    if (history.length > 100) history.shift()
    cursor = history.length
    if (/^clear(?:\s|$)/.test(command)) {
      state.terminalCleared = true
      entries.length = 0
      log.replaceChildren()
    } else {
      entries.push(command)
      append(command)
      if (entries.length > 100) {
        entries.shift()
        log.querySelector('.wb-entry').remove()
      }
    }
    input.value = state.command = draft = ''
    view.scrollTop = view.scrollHeight
  }
  return view
}

function slides({ state }) {
  const slide = field('Slide title', { value: state.slide, placeholder: 'Untitled slide', onInput: text => { state.slide = text } })
  return el('div', 'wb-slides', el('div', '', slide))
}

const panes = { 'New tab': landing, Files: browser, Page: page, 'Side chat': sideChat, Terminal: terminal, Slides: slides }

export function workbench({ state, close, expand, expanded, notify, copy, onTabChange }) {
  const root = el('aside', 'wb')
  root.setAttribute('aria-label', 'Side panel')
  state.tab ??= 'New tab'
  state.file ??= 'palette.py'
  state.blocks ??= []
  state.messages ??= []
  state.tabs ??= state.tab === 'Files' ? ['Terminal', '.gitignore'] : []
  function current() { return state.tab === 'Files' ? state.file : state.tab }
  function open(name) {
    if (name === 'Files') {
      // The Files example starts with adjacent sample tabs, as on direct entry.
      if (state.tabs.length === 1 && state.tabs[0] === 'New tab' && !state.filesOpened) {
        state.tabs.unshift('Terminal', '.gitignore')
      }
      name = state.file
    }
    if (filenames.includes(name)) state.filesOpened = true
    const index = state.tabs.indexOf('New tab')
    if (!state.tabs.includes(name)) {
      if (index >= 0) state.tabs.splice(index, 1, name)
      else state.tabs.push(name)
    } else if (index >= 0 && name !== 'New tab') state.tabs.splice(index, 1)
    if (filenames.includes(name)) {
      state.tab = 'Files'
      state.file = name
    } else state.tab = name
    onTabChange?.(state.tab)
    draw()
  }
  function remove(name) {
    const index = state.tabs.indexOf(name)
    state.tabs.splice(index, 1)
    if (!state.tabs.length) { state.tab = 'New tab'; close(); return }
    if (name === current()) open(state.tabs[Math.max(0, index - 1)])
    else draw()
  }
  function draw() {
    const list = el('div', 'wb-tabs')
    list.style.width = (240 * state.tabs.length - 2) + 'px'
    list.addEventListener('keydown', event => {
      const step = { ArrowLeft: -1, ArrowRight: 1 }[event.key]
      if (!step) return
      event.preventDefault()
      const index = state.tabs.indexOf(current())
      open(state.tabs[(index + step + state.tabs.length) % state.tabs.length])
      root.querySelector('.wb-current button').focus()
    })
    for (const [index, name] of state.tabs.entries()) {
      const active = current() === name
      const text = name === 'Page' ? state.title || 'Untitled page' : name
      const tab = marked(action('', glyphs[name] || fileIcon(name), () => open(name)), name)
      tab.append(el('span', 'wb-tab-name', text))
      tab.setAttribute('aria-pressed', String(active))
      const chip = el('div', active ? 'wb-tab wb-current' : 'wb-tab', tab)
      if (filenames.includes(name)) {
        chip.classList.add('wb-file-tab')
        fileMark(tab, name, true)
      }
      if (active) {
        if (name === 'New tab') chip.append(el('kbd', '', '⌘' + (index + 1)))
        chip.append(iconButton('Close ' + text, 'close', () => remove(name)))
      }
      list.append(chip)
    }
    const plus = state.tab === 'New tab' ? null : iconButton('New tab', 'plus', () => open('New tab'))
    const header = el('div', 'wb-header', list, plus,
      marked(iconButton(expanded ? 'Restore panel' : 'Expand panel', expanded ? 'shrink' : 'expand', () => expand()), expanded ? 'shrink' : 'expand'),
      iconButton('Close panel', 'panelRight', () => close()))
    const pane = state.tab === 'Sources' ? state.sources() : panes[state.tab]({ state, open, copy, notify, header })
    root.replaceChildren(header, pane)
    // Keep horizontal scrolling inside the tab strip, including on first mount.
    const activeTab = list.querySelector('.wb-current')
    if (activeTab) {
      const track = new ResizeObserver(() => {
        if (!list.isConnected) return track.disconnect()
        const strip = list.getBoundingClientRect()
        const tab = activeTab.getBoundingClientRect()
        if (tab.left < strip.left) list.scrollLeft += tab.left - strip.left
        else if (tab.right > strip.right) list.scrollLeft += tab.right - strip.right
      })
      track.observe(list)
    }
    if (root.isConnected) {
      list.querySelector('.wb-current')?.scrollIntoView({ block: 'nearest', inline: 'nearest' })
      pane.querySelector('.wb-changed')?.scrollIntoView({ block: 'nearest' })
      pane.querySelector('.wb-terminal input, .wb-launcher input, .wb-chat textarea')?.focus({ preventScroll: true })
    }
  }
  open(current())
  return root
}
