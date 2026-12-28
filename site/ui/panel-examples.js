import { sourceRows } from './example-code.js'
import * as ui from './lib/index.js'

function node(tag, cls, ...children) {
  const el = document.createElement(tag)
  el.className = cls
  el.append(...children.filter(child => child != null))
  return el
}
const div = (cls, ...children) => node('div', cls, ...children)
const text = (cls, value) => node('span', cls, value)

const columns = (label, ratio, a, b) => ({ axis: 'x', label, ratio, a, b })
const rows = (label, ratio, a, b) => ({ axis: 'y', label, ratio, a, b })

// A nested group reserves space for all its children along the requested axis.
function units(group, axis) {
  if (!group.axis) return 1
  const a = units(group.a, axis), b = units(group.b, axis)
  return group.axis === axis ? a + b : Math.max(a, b)
}

function layout(tree, size = '') {
  const groups = []
  function render(group) {
    if (!group.axis) return group
    const { axis, label, ratio: initial, a, b } = group
    const horizontal = axis === 'x'
    const first = units(a, axis), second = units(b, axis)
    const split = div('px-split px-' + axis)
    let ratio = initial
    const extent = () => (horizontal ? split.clientWidth : split.clientHeight) || 1
    const reserve = () => Math.min(horizontal ? 128 : 90, extent() * .68 / (first + second))
    const min = () => Math.round(first * reserve())
    const max = () => extent() - Math.round(second * reserve())
    const get = () => Math.max(min(), Math.min(max(), Math.round(extent() * ratio)))
    const set = value => { ratio = value / extent(); sync() }
    const reset = () => Math.round(extent() * initial)
    const grip = ui.splitter({ label, axis, min, max, get, set, reset })
    grip.title = label + ' · Drag or use arrow keys. Double-click to reset.'
    groups.push({
      reset() { ratio = initial },
      fit() {
        const px = get()
        split.style.setProperty('--px-first', px + 'px')
        grip.dataset.size = px + ' px'
        grip.setAttribute('aria-valuemin', String(min()))
        grip.setAttribute('aria-valuemax', String(max()))
        grip.setAttribute('aria-valuenow', String(px))
      }
    })
    split.style.setProperty('--px-first', initial * 100 + '%')
    split.append(render(a), grip, render(b))
    return split
  }

  function sync() {
    // Parents are measured first. Child limits follow the new track dimensions.
    for (const group of groups) group.fit()
  }
  const reset = ui.button('Reset layout', { glyph: 'refresh', tone: 'ghost', size: 'small', onPress() {
    focusPane('all')
    for (const group of groups) group.reset()
    sync()
  } })
  const canvas = div('px-canvas', render(tree))
  const dimensions = text('', '')
  const panes = [...canvas.querySelectorAll('.px-pane')]
  const compact = units(tree, 'x') >= 3
  let manual = false
  function focusPane(value, auto = false) {
    manual = !auto
    canvas.toggleAttribute('data-focus', value !== 'all')
    panes.forEach((p,i) => p.toggleAttribute('data-expanded', String(i) === value))
    picker.querySelector('select').value = value
    if (value === 'all') sync()
  }
  const picker = ui.select('Focus panel', [
    {label:'All panels',value:'all'},
    ...panes.map((p,i) => ({label:p.getAttribute('aria-label'),value:String(i)}))
  ], 'all', focusPane)
  const root = div('px-layout ' + size, canvas, div('px-foot', picker, dimensions, reset))
  const observer = new ResizeObserver(() => {
    if (!canvas.isConnected) return observer.disconnect()
    const narrow = compact && canvas.clientWidth < 480
    root.classList.toggle('px-compact', narrow)
    if (compact && !manual) {
      const preview = panes.findIndex(p => p.getAttribute('aria-label') === 'Preview')
      focusPane(narrow ? String(preview < 0 ? 0 : preview) : 'all', true)
    }
    sync()
    dimensions.textContent = (groups.length + 1) + ' panes · ' + canvas.clientWidth + ' × ' + canvas.clientHeight
  })
  observer.observe(canvas)
  return root
}

function pane(label, glyph, body, tool = null) {
  const heading = div('px-head', ui.icon(glyph, 15), text('px-name', label), tool)
  const panel = node('section', 'px-pane', heading, body)
  panel.setAttribute('aria-label', label)
  return panel
}

const documents = {
  'checklist.ts': `export const tasks = [
  'Review typography',
  'Check dark mode',
  'Verify shortcuts',
  'Test mobile layout'
]

export function remaining(done: Set<string>) {
  return tasks.filter(task => !done.has(task))
}`,
  'theme.css': `.checklist {
  display: grid;
  gap: 8px;
  padding: 16px;
}

.task {
  display: flex;
  align-items: center;
  gap: 8px;
}`,
  'app.ts': `import { tasks, remaining } from './checklist'

const done = new Set<string>()

function check(task: string) {
  done.add(task)
  return remaining(done)
}`,
  'README.md': `# Release checklist

Review the interface in both themes.

## Quick checks
- Select a file to see its source.
- Resize the preview.
- Try keyboard navigation.`
}
const tasks = ['Review typography', 'Check dark mode', 'Verify shortcuts', 'Test mobile layout']

function editor() {
  const source = div('px-body px-code')
  source.tabIndex = 0
  const view = pane('Source', 'code', source)
  function select(file) {
    view.querySelector('.px-name').textContent = file
    const draw = sourceRows(file)
    source.replaceChildren(...documents[file].split('\n').map((line, index) => {
      const code = draw(line)
      const number = text('px-number', String(index + 1))
      number.setAttribute('aria-hidden', 'true')
      return div('px-line', number, code)
    }))
    source.scrollTo(0, 0)
  }
  const list = div('px-body px-files', div('px-folder', ui.icon('folderOpen', 15), 'Release'))
  for (const file of Object.keys(documents)) {
    const entry = ui.button(file, { tone: 'ghost', glyph: file.endsWith('.md') ? 'file' : 'fileCode', onPress() {
      list.querySelector('[aria-current]')?.removeAttribute('aria-current')
      entry.setAttribute('aria-current', 'page')
      select(file)
    } })
    entry.title = file
    list.append(entry)
  }
  list.querySelector('button').setAttribute('aria-current', 'page')
  select('checklist.ts')
  return { files: pane('Files', 'folder', list), view }
}

function preview() {
  const count = text('px-muted', '')
  const body = div('px-body px-preview', node('strong', '', 'Release checklist'), count)
  function update() {
    count.textContent = body.querySelectorAll(':checked').length + ' of ' + tasks.length + ' complete'
  }
  for (const [i, task] of tasks.entries()) {
    body.append(node('label', 'px-check', ui.checkbox(task, i < 2, update), text('', task)))
  }
  update()
  return pane('Preview', 'globe', body)
}

function terminal() {
  const output = div('px-body px-terminal')
  output.setAttribute('role', 'log')
  output.tabIndex = 0
  let run = 0
  function replay() {
    output.replaceChildren(div('', text('px-muted', 'studio % '), 'test layout'),
      div('px-pass', '✓ 4 checks passed'), div('px-muted', 'Local preview · Run ' + ++run))
  }
  replay()
  return pane('Terminal', 'terminal', output, ui.iconButton('Replay sample checks', 'play', replay))
}

function summary() {
  const body = div('px-body px-summary', text('px-muted', '3 changed files'))
  body.tabIndex = 0
  for (const [name, adds, removes] of [['checklist.ts', 12, 2], ['theme.css', 9, 1], ['app.ts', 6, 4]]) {
    body.append(div('px-change', text('px-name', name), text('px-pass', '+' + adds), text('px-remove', '−' + removes)))
  }
  return pane('Summary', 'list', body)
}

function chat(label, question, response) {
  const log = div('px-chat-log', div('px-bubble', question), div('', response))
  log.setAttribute('role', 'log')
  log.tabIndex = 0
  const input = ui.field('Message in ' + label, { placeholder: 'Ask a follow-up' })
  const send = ui.iconButton('Send in ' + label, 'arrowUp')
  send.type = 'submit'
  send.disabled = true
  input.oninput = () => { send.disabled = !input.value.trim() }
  const form = node('form', 'px-compose', input, send)
  form.onsubmit = event => {
    event.preventDefault()
    if (!input.value.trim()) return
    log.append(div('px-bubble', input.value.trim()), text('px-muted', 'Local preview only'))
    input.value = ''
    send.disabled = true
    log.scrollTop = log.scrollHeight
    input.focus()
  }
  return pane(label, 'message', div('px-body px-chat', log, form))
}

const review = () => chat('Review', 'What changed?', 'The checklist now tracks four tasks and shows how many are complete.')
const testing = () => chat('Testing', 'What should I try?', 'Resize the preview, then use Tab and the arrow keys to adjust each pane.')

export const panelDemos = {
  sideBySide() {
    return layout(columns('Source width', .53, editor().view, preview()))
  },
  stacked() {
    return layout(rows('Source height', .55, editor().view, terminal()))
  },
  threeColumns() {
    const { files, view } = editor()
    return layout(columns('Files width', .23, files, columns('Source width', .56, view, preview())))
  },
  threeRows() {
    return layout(rows('Summary height', .29, summary(), rows('Source height', .60, editor().view, terminal())), 'px-tall')
  },
  editorTerminal() {
    const { files, view } = editor()
    return layout(columns('Files width', .28, files, rows('Source height', .64, view, terminal())))
  },
  workspaceGrid() {
    return layout(rows('Top row height', .56, columns('Source width', .5, editor().view, preview()),
      columns('Terminal width', .5, terminal(), summary())), 'px-tall')
  },
  fullWorkspace() {
    const { files, view } = editor()
    const middle = rows('Source height', .69, view, terminal())
    const right = rows('Preview height', .375, preview(), rows('Summary height', .45, summary(), review()))
    return layout(columns('Files width', .20, files, columns('Editor width', .56, middle, right)), 'px-tall')
  },
  dualChat() {
    return layout(columns('Review width', .5, review(), testing()))
  }
}
