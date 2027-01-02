import { exampleCode, codeDisclosure, sourceRows } from './example-code.js'
import { dashboardDemos } from './dashboard-examples.js'
import { cases, sections } from './examples.mjs'
import { releases } from './lib/releases.js'
import * as ui from './lib/index.js'
import { installBox, importMap, loadLine } from './install.mjs'
import { config, pages, parts, examples, prompts, snippet, releaseKind } from './catalog.mjs'
import { approvals, levels, models } from './prompt-data.js'

/** One small window that is made of the window, sidebar and thread parts, so that each of them is seen in its place. */
function sampleWindow(notify) {
  const press = text => () => notify(text)
  const chat = (name, options) => ui.navItem(ui.navRow(name, null, false, press(name)), options)
  const side = ui.sidebar(
    ui.toolbar(ui.spacer(), ui.iconButton('New chat', 'edit', press('New chat'))),
    ui.searchField('Search chats'),
    ui.navScroll(
      ui.navList(ui.navRow('Files', 'folder', false, press('Files'))),
      ui.navSection('Pinned', chat('Release notes', { status: ui.dot('Unread') }), chat('Weekly plan', { actions: [ui.iconButton('Archive Weekly plan', 'archive', press('Archive'))] }), ui.navMore('Show more', press('Show more'))),
      ui.navSection('Projects', ui.navEmpty('No projects')),
      ui.navGroup('Account', ui.navRow('Sample profile', ui.avatar('RS'), false, press('Sample profile')))))
  const body = ui.windowBody(
    ui.toolbar('New chat', ui.spacer(), ui.cluster(ui.progressButton('Downloading the sample, 80%', { value: .8, onPress: press('80% done') }), ui.iconButton('Open the panel', 'panelRight', press('Panel')))),
    ui.greeting(icon('terminal', 52), 'What should we work on?'),
    ui.composerDock(
      ui.callout({ title: 'This is a sample', text: 'Nothing is sent from here.', actions: [button('Got it', { size: 'small', onPress: press('Got it') })] }),
      ui.composer({ placeholder: 'Write a message', onSend: press('Not sent') })))
  return ui.appWindow(side, body)
}

/** Both sidebars side by side: the one of the window, and a second one inside the page, which the library gives the background of the page. */
function secondSidebarWindow(notify) {
  const press = text => () => notify(text)
  const names = ['All posts', 'Drafts', 'Scheduled', 'Published', 'Archive']
  const title = node('h3', '', names[0]), text = node('p', '', 'The list beside this text is a second sidebar. It has the colour of the page and one line towards the content.')
  const list = ui.navList()
  const pick = at => {
    list.replaceChildren(...names.map((name, i) => ui.navItem(ui.navRow(name, null, i === at, () => { pick(i); title.textContent = name; notify(name) }),
      i === 2 ? { actions: [ui.iconButton('Archive ' + name, 'archive', press('Archive'))] } : undefined)))
  }
  pick(0)
  const second = ui.sidebar(
    ui.toolbar('Posts', ui.spacer(), ui.iconButton('Filter posts', 'filter', press('Filter'))),
    ui.searchField('Search posts'),
    ui.navScroll(list, ui.navSection('Sites', { sticky: true }, ui.navRow('First site', 'globe', false, press('First site')), ui.navRow('Second site', 'globe', false, press('Second site')), ui.navRow('Not connected yet', 'plus', false, press('Connect'), { quiet: true })),
      ui.navSection('Tags', ui.navEmpty('No tags'))),
    ui.toolbar(ui.button('Sample profile', { tone: 'ghost', glyph: 'user', onPress: press('Sample profile') }), ui.iconButton('Settings of the list', 'settings', press('Settings'))))
  const side = ui.sidebar(
    ui.toolbar(ui.spacer(), ui.iconButton('New post', 'edit', press('New post'))),
    ui.navScroll(ui.navList(ui.navRow('Home', 'grid', false, press('Home')), ui.navRow('Posts', 'folder', true, press('Posts')), ui.navRow('Settings', 'settings', false, press('Settings')))))
  return ui.appWindow(side, ui.windowBody(ui.toolbar('Posts'), div('second-sidebar-row', second, div('second-sidebar-content', title, text))))
}

/** A list in a page: each row opens something, with a second line, a time and an arrow at the end. */
function tallRows(notify) {
  const list = ui.navList({ rows: 'tall', place: 'page' }), rows = [
    ['About page', 'fileCode', 'A page · Garden notes', '14:31'], ['Herb calendar', 'table', 'A table · Posts for next week', '09:20'],
    ['A picture with a long name that shows how the name ends before the time and the arrow', 'image', 'A picture · Pick a name and colours for the spring sale', 'Yesterday'], ['Clay pot', 'image', 'A picture · Garden notes', '']]
  const pick = at => list.replaceChildren(...rows.map(([name, glyph, detail, end], i) => ui.navRow(name, glyph, i === at, () => { pick(i); list.children[i].focus(); notify(name) }, { detail, end, more: 'end' })))
  pick(0)
  return list
}

// Fixed 2.4.3 snapshot. No source images or conversation data are distributed.
function macComparison() {
  const rows = [
    ['Spotlight', '54.59%', '54.60%', '26.90%', '62.03%', '22.76%'],
    ['Files', '70.45%', '70.88%', '48.70%', '83.74%', '87.46%'],
    ['New tab', '76.42%', '76.42%', '49.99%', '85.87%', '93.11%'],
    ['Page and outputs', '77.59%', '77.59%', '85.14%', '81.32%', '85.77%'],
    ['Summary', '78.29%', '78.29%', '92.14%', '82.19%', '91.87%'],
    ['Account', '78.43%', '78.43%', '34.56%', '79.33%', '34.56%'],
    ['Add', '86.63%', '86.63%', '95.45%', '86.67%', '95.45%'],
    ['Approval', '79.24%', '79.24%', '74.54%', '80.92%', '74.54%'],
    ['Model menu', '79.07%', '79.07%', '68.48%', '80.77%', '76.33%'],
    ['Effort', '79.47%', '79.47%', '74.38%', '80.82%', '74.38%'],
    ['Appearance', '88.11%', '88.11%', '90.78%', '—', '—'],
    ['New chat · sidebar', '92.71%', '92.71%', '83.27%', '—', '—'],
    ['New chat · dark', '98.97%', '98.97%', '95.35%', '—', '—'],
    ['Work in · dark', '98.18%', '98.18%', '91.50%', '—', '—'],
    ['Projects · dark', '97.87%', '97.87%', '91.70%', '—', '—'],
    ['New chat · light', '98.58%', '98.58%', '96.13%', '—', '—'],
    ['Work in · light', '96.78%', '96.78%', '91.98%', '—', '—'],
    ['Projects · light', '96.09%', '96.09%', '90.91%', '—', '—'],
    ['Split · light', '94.02%', '94.02%', '89.59%', '—', '—']
  ]
  return ui.dataTable('Mac screenshot comparison',
    ['View', '2.4.2', '2.4.3', 'Controls', 'With panels', 'Panel controls'], rows)
}

export function node(tag, cls, ...children) {
  const el = document.createElement(tag)
  el.className = cls
  el.append(...children.filter(x => x != null))
  return el
}
export const div = (cls, ...children) => node('div', cls, ...children)
const row = (...children) => div('line', ...children)
const note = text => node('p', 'subtle', text)
// The command line part is loaded when the page that shows it opens, as every part of the explorer.
function installHere(copy) {
  const host = div('install')
  loadLine().then(commandLine => host.replaceWith(installBox(config.version, { segmented: ui.segmented, commandLine }, copy)))
  return host
}
const heading = text => node('h2', '', text)
const code = text => node('code', '', text)
const { icon, button, iconButton, badge, navRow, field, select, toggle, setting, panel, disclosure } = ui

function releaseBadge(kind) {
  const chip = badge(kind === 'new' ? 'New' : 'Updated')
  chip.dataset.release = kind
  return chip
}

export function markChanges(row, page) {
  const kind = releaseKind(page)
  if (!kind) return row
  const chip = releaseBadge(kind)
  row.title = row.ariaDescription = chip.textContent + ' in ' + config.version + ' · ' +
    releases[0].changes.filter(item => item.page === page).map(item => item.component).join(', ')
  row.append(chip)
  return row
}

export function download() {
  const link = node('a', 'download', icon('download'), 'Download kit', node('small', '', config.version))
  link.href = './remixxx-ui-' + config.version + '.tgz'
  link.download = ''
  return link
}

function miniature(mode) {
  // The sample uses the same surface tokens and resolves both schemes independently.
  const window = theme => div('mini ' + theme,
    div('mini-side', div('mini-dots'), div('mini-row'), div('mini-row'), div('mini-row')),
    div('mini-body', div('mini-bubble'), div('mini-text'), div('mini-text'), div('mini-box')))
  return div('mini-wrap', ...(mode === 'system' ? [window('light'), window('dark')] : [window(mode)]))
}

export function appearance({ state, change, send }) {
  const choices = div('choices')
  choices.setAttribute('role', 'group')
  choices.setAttribute('aria-label', 'Appearance')
  for (const item of config.themes) {
    const active = state.theme === item.value
    const el = node('button', 'theme-choice', miniature(item.value),
      div('choice-label', item.label, active ? icon('check', 14) : null))
    el.setAttribute('aria-pressed', String(active))
    el.addEventListener('click', () => send('theme', item.value))
    choices.append(el)
  }
  const title = div('appearance-head', heading('Appearance'), button('Reset', { glyph: 'undo', tone: 'ghost', size: 'small', onPress: () => send('reset') }))
  const box = panel(title, choices,
    setting('Density', select('Density', config.densities, state.density, change('density'))),
    setting('Show sidebar icons', toggle('Show sidebar icons', state.icons, change('icons'))))
  box.classList.add('appearance')
  return box
}

const diff = ['  .sidebar-row {', '-   min-height: 32px;', '-   border-radius: 8px;', '+   min-height: var(--ui-row);', '+   border-radius: var(--ui-radius);', '  }'].join('\n')
const review = copy => disclosure(row(icon('fileCode'), 'sidebar.css', badge('+2', 'success'), badge('−2', 'error')), exampleCode('review/sidebar', diff, 'Changes', copy), true)
export function chatBox({ state, submit, draft, selectPrompt }, standalone = false) {
  const choose = ui.menu(iconButton('Insert example', 'plus'),
    prompts.map(value => ({ label: value, value })), selectPrompt)
  const mode = button('Local preview', { tone: 'ghost', onPress: () => submit('Help') })
  mode.append(icon('chevronRight', 12))
  mode.title = 'Show available commands'
  const box = ui.composer({
    placeholder: 'Ask for a change…', value: state.draft, onInput: draft,
    actions: [choose, mode], onSend: submit
  })
  if (!standalone) box.id = 'playground-composer'
  return box
}

export function playground(ctx) {
  const { state, copy, showCode, submit, inspect } = ctx
  const thread = div('thread')
  if (state.scene === 'new' && !state.messages.length) {
    thread.append(div('empty', node('h1', '', 'What would you like to try?'),
      row(...prompts.slice(0, 3).map(text => button(text, { tone: 'outline', onPress: () => submit(text) })))))
  } else if (state.scene !== 'new') {
    const isReview = state.scene === 'review'
    const reply = isReview ? 'I replaced the fixed row height and corner radius with the shared tokens. The sidebar now follows the density setting.' :
      'Try the theme, density and sidebar controls below. Changes apply across the explorer.'
    const ask = isReview ? 'Make the sidebar follow the selected density.' : 'Build an appearance panel for Remixxx.'
    const parts = isReview ? ['Disclosure', 'CodeBlock', 'Badge'] : ['Panel', 'Setting', 'Select', 'Switch']
    const trace = disclosure(parts.length + ' components', row(...parts.map(name => button(name, { size: 'small', onPress: () => inspect(name) }))))
    trace.classList.add('trace')
    thread.append(ui.message(ask, 'user'), trace, ui.message(reply),
      isReview ? div('diff-card', review(copy)) : appearance(ctx),
      div('message-actions', iconButton('Copy response', 'copy', () => copy(reply)),
        iconButton('View example code', 'code', () => showCode(parts[0])),
        iconButton('Inspect component', 'ruler', () => inspect(parts[0]))))
  }
  for (const [text, reply] of state.messages) thread.append(ui.message(text, 'user'), ui.message(reply))
  const scroll = div('scroll-thread', thread)
  scroll.tabIndex = 0
  return div('workspace', scroll, div('compose-dock', chatBox(ctx)))
}

const roles = [
  ['Card title', 'title', 'The quick brown fox'], ['Section', 'section', 'Appearance'],
  ['Control icons', '14–24 px', 'Six sizes at 2 px intervals, 16 px leading icon'],
  ['Context menu', '260 px · R16', '6 px inset, 28 px rows, 0.5 px gap'],
  ['Composer previews', '122 × 122 px', '8 px between attachments, one horizontal strip'],
  ['Host strip', '710 × 40 px', 'Visible area above a 736 px composer'],
  ['Body', 'text', 'A workspace for your projects.'], ['Sidebar', 'small', 'Recent conversations'],
  ['Control', 'label', 'Choose a folder'], ['Detail', 'detail', 'Updated 5 minutes ago'],
  ['Code', 'mono', 'const size = 14']
]
const colors = [
  ['Window', 'rx-bg'], ['Sidebar', 'rx-side'], ['Panel', 'rx-panel'], ['Field', 'rx-field'],
  ['Hover', 'rx-hover'], ['Selected', 'rx-selected'], ['Border', 'rx-border'], ['Text', 'ui-ink'],
  ['Secondary', 'rx-muted'], ['Action', 'rx-action'], ['Link', 'rx-link'], ['Accent', 'ui-accent'],
  ['Success', 'rx-ok'], ['Warning', 'rx-warn'], ['Error', 'rx-danger']
]
const metrics = [
  ['Control icons', '14–24 px', 'Six sizes at 2 px intervals, 16 px leading icon'],
  ['Context menu', '260 px · R16', '6 px inset, 28 px rows, 0.5 px gap'],
  ['Composer previews', '122 × 122 px', '8 px between attachments, one horizontal strip'],
  ['Host strip', '710 × 40 px', 'Visible area above a 736 px composer'],
  ['Body', '14 px · 430', '14 px UI default, desktop weight'],
  ['Sidebar type', '13 px · 1.429', 'Small text of the desktop variant'],
  ['Control labels', '13 / 18 · 430', 'No tracking, 510 under increased contrast'],
  ['Card titles', '22 / 28 · 510', '−0.26 px tracking'],
  ['Messages', '14 / 22.75', 'Derived at 14 px, CSS fallback 13 px'],
  ['Code', '12 / 21.6', '12 px default × diff factor 1.8'],
  ['Sidebar', '260 px', 'Layout default, CSS fallback 275 px'],
  ['Navigation row', '30 px · R10', '8 px sides and gap, 1 px between rows'],
  ['Toolbar', '46 px', '44 px title bar, 40 px panel header'],
  ['Thread', '768 px', '48 rem at 16 px per rem'],
  ['Bubble', '70% · R22', 'Regular variant, 16 × 10 px insets'],
  ['Composer', '98 px · R22', 'Derived from 14 + 40 + 8 + 28 + 8 px'],
  ['Text field', '32 px · R10', '8 px inline padding'],
  ['Form field', '38 px · R10', '12 px inline padding'],
  ['Input control', '40 px · R12', '16 px inline padding'],
  ['Settings select', '36 px · R8', '13 px text'],
  ['Switch', '32 × 19 px', 'CSS variant, 13 px thumb, 3 px inset'],
  ['Menu row', '28 px · R10', '12 / 16 type, 8 px inline padding']
]

function tracking(element, property) {
  const label = node('small', '')
  requestAnimationFrame(() => {
    const css = getComputedStyle(element)
    if (property === 'font') label.textContent = [css.fontSize, css.lineHeight].join(' / ') + ' · ' + css.fontWeight
    else if (property === 'color') {
      const rgb = css.backgroundColor.match(/\d+/g)
      if (rgb) label.textContent = '#' + rgb.slice(0, 3).map(n => Number(n).toString(16).padStart(2, '0')).join('').toUpperCase()
    }
  })
  return label
}

// One section for each new entry of this page. The examples and their code arrive with parts-examples.js.
function partSections(page, copy) {
  const mine = parts.filter(part => part.pages.includes(page.id))
  if (!mine.length) return []
  const hosts = {}, codes = {}
  const sections = mine.map(part => {
    hosts[part.id] = div('part-live', note('Loading the example'))
    hosts[part.id].dataset.part = part.id
    codes[part.id] = div('part-code')
    const title = heading(part.title)
    if (part.since === config.version) title.append(' ', releaseBadge('new'))
    const from = note('Import from ')
    from.append(sourceRows('import.js')(part.entry), '.')
    return node('section', 'part', title, note(part.note), from, hosts[part.id], codes[part.id])
  })
  import('./parts-examples.js').then(async ({ mountParts, partCode, partExamples }) => {
    for (const part of mine) {
      const react = partExamples[part.id].react
      codes[part.id].replaceWith(codeDisclosure('Code', 'part/' + part.id, partCode(part.id), part.id + '.js', copy),
        ...(react ? [codeDisclosure('React', 'react/' + part.id, react, part.id + '.tsx', copy)] : []))
    }
    await mountParts(hosts)
    for (const host of Object.values(hosts)) {
      const file = host.querySelector('.ui-code-editor, .ui-code-view')
      if (!file) continue
      const caption = node('span', 'r-code-language', file.dataset.language)
      host.parentElement.querySelector('h2').append(' · ', caption)
    }
  }).catch(error => {
    for (const host of Object.values(hosts)) host.replaceChildren(ui.notice('The example did not load: ' + error.message, 'error'))
  })
  return sections
}

export function gallery(ctx, page) {
  const { state, notify, copy, change, send, showCode, showDialog } = ctx
  const group = (title, ...children) => node('section', 'sample', heading(title), ...children)
  const save = () => notify('Demo action received')
  const sampleMenu = () => ui.menu(button('Actions', { glyph: 'more' }), [
    { label: 'Copy name', value: 'copy', glyph: 'copy' }, { label: 'View code', value: 'code', glyph: 'code' },
    { label: 'Delete', value: 'delete', glyph: 'trash', disabled: true }
  ], id => id === 'copy' ? copy('Remixxx UI') : showCode('Menu'))
  const preview = div('gallery')
  preview.tabIndex = 0
  preview.append(node('h1', '', page.title))
  const add = (...items) => preview.append(...items)
  const added = partSections(page, copy)
  if (page.id !== 'guide') add(...added)
  switch (page.id) {
    case 'examples': {
      function jump(label, id, glyph) {
        const link = node('a', 'example-jump', icon(glyph), label, icon('chevronRight', 14))
        link.href = './examples.html#' + id
        return link
      }
      const additions = cases.filter(c => c.section === 'agentkit').length
      add(note('Try individual controls or explore how they work together on a page. Examples use local sample data.'),
        div('example-hub', jump('All ' + cases.length + ' examples', 'inventory', 'grid'),
          jump(additions + ' agent components', 'agent-kit', 'sparkles'),
          jump('Try the multi-panel workspace', 127, 'layout'),
          jump('Explore composer menus', 141, 'edit')))
      for (const [id, label, glyph] of sections) {
        const items = cases.filter(c => c.section === id)
        const list = div('example-hub')
        for (const item of items) {
          const link = jump(item.title, item.id, glyph)
          if (item.stage === 'new') link.lastChild.before(releaseBadge('new'))
          list.append(link)
        }
        add(group(label + ' · ' + items.length, list))
      }
      break
    }
    case 'typography':
      add(note('System type with a monospace stack for code. Values below come from this browser.'))
      for (const [name, role, example] of roles) {
        if (!/^[a-z]+$/.test(role)) {
          add(div('type-sample', div('', name, code(role)), example))
          continue
        }
        const sample = div('role-' + role, role === 'mono' ? sourceRows('example.js')(example) : example)
        sample.style.font = 'var(--ui-' + role + ')'
        add(div('type-sample', div('', name, tracking(sample, 'font')), sample,
          iconButton('Copy ' + name + ' token', 'copy', () => copy('var(--ui-' + role + ')'))))
      }
      break
    case 'colors':
      add(note('Select a color to copy its CSS variable.'), div('swatches', ...colors.map(([name, token]) => {
        const chip = div('chip')
        chip.style.backgroundColor = 'var(--' + token + ')'
        const swatch = node('button', 'swatch', chip, name, tracking(chip, 'color'))
        swatch.title = '--' + token
        swatch.onclick = () => copy('var(--' + token + ')')
        return swatch
      })))
      break
    case 'spacing':
      add(group('Spacing', ...[4, 8, 12, 16, 20, 24, 28, 32, 40, 44, 46, 64].map(n => {
        const block = div('bar')
        block.style.width = n + 'px'
        return div('scale', code(n + ' px'), block)
      })), group('Corners', row(...[4, 6, 8, 10, 12, 16, 20, 22, 24].map(n => {
        const tile = div('corner', n)
        tile.style.borderRadius = n + 'px'
        return tile
      }))))
      break
    case 'icons': {
      const grid = div('icons')
      let iconSize = 20
      const changed = new Map(releases[0].changes.flatMap(item => (item.icons || []).map(name => [name, item.kind])))
      const populate = q => {
        state.filter = q
        const matches = ui.names.filter(name => name.toLowerCase().includes(q.toLowerCase()))
        matches.sort((a, b) => Number(changed.has(b)) - Number(changed.has(a)))
        grid.replaceChildren(...matches.map(name => {
          const item = node('button', 'icon-tile', icon(name, iconSize), name, node('span', 'icon-bounds'))
          if (changed.has(name)) {
            item.append(releaseBadge(changed.get(name)))
          }
          item.dataset.icon = name
          item.dataset.component = 'Icon'
          item.onclick = () => copy("ui.icon('" + name + "', " + iconSize + ")")
          return item
        }))
        if (!matches.length) grid.append('No matching icons')
        requestAnimationFrame(() => {
          if (!grid.isConnected) return
          const boxes = Array.from(grid.querySelectorAll('svg'), svg => {
            const box = svg.getBBox()
            // All library paths use centered strokes with round joins and caps.
            const stroke = parseFloat(getComputedStyle(svg).strokeWidth)
            return { width: box.width + stroke, height: box.height + stroke }
          })
          grid.querySelectorAll('.icon-bounds').forEach((el, i) => {
            const scale = iconSize / grid.querySelector('svg').viewBox.baseVal.width
            el.textContent = (boxes[i].width * scale).toFixed(1) + ' × ' + (boxes[i].height * scale).toFixed(1)
          })
        })
      }
      populate(state.filter)
      add(note(ui.names.length + ' outline icons. Dimensions show the drawn bounds in CSS pixels, including the stroke. Select an icon to copy the code at the chosen size.'),
        div('icon-tools', field('Filter icons', { placeholder: 'Filter icons', value: state.filter, search: true, onInput: populate }),
          select('Icon size', [14, 16, 18, 20, 22, 24].map(size => ({ label: size + ' px', value: String(size) })),
            String(iconSize), value => { iconSize = Number(value); populate(state.filter) })), grid)
      break
    }
    case 'buttons':
      add(group('Actions', row(button('Continue', { tone: 'primary', onPress: save }), button('Save', { tone: 'solid', onPress: save }),
        button('Cancel', { onPress: () => notify('Cancelled') }), button('Options', { tone: 'outline', onPress: showDialog }),
        button('Reset', { tone: 'danger', onPress: () => send('reset') }), button('Disabled', { disabled: true }))),
        group('Sizes', row(...['small', 'normal', 'large'].map((size, i) => button(['Small', 'Default', 'Large'][i], { size, glyph: 'plus', onPress: save })))),
        group('Icon buttons', row(...config.themes.map(item => iconButton(item.label + ' mode', item.glyph, () => send('theme', item.value))))),
        group('Segmented control', ui.segmented('Theme', config.themes, state.theme, change('theme'))))
      break
    case 'forms': {
      const echo = node('small', '', state.project || 'Type to preview the value')
      const input = field('Project name', { placeholder: 'Name your project', value: state.project, onInput: value => { state.project = value; echo.textContent = value || 'Type to preview the value' } })
      const disabled = field('Unavailable', { value: 'Read only' })
      disabled.disabled = true
      add(group('Text fields', input, echo, field('Form field', { placeholder: 'Form field', variant: 'form', value: state.form, onInput: v => { state.form = v } }),
        field('Input control', { placeholder: 'Input control', variant: 'control', value: state.control, onInput: v => { state.control = v } }), disabled),
        group('Stack', ui.stack({ gap: 8 }, field('Street', { placeholder: 'Street' }), field('City', { placeholder: 'City' }))),
        group('Settings', panel(
          setting('Theme', select('Select theme', config.themes, state.theme, change('theme'))),
          setting('Show sidebar icons', toggle('Show sidebar icons', state.icons, change('icons'))),
          setting('Compact density', ui.checkbox('Compact density', state.density === 'compact', on => send('density', on ? 'compact' : 'default'))))),
        group('Settings page', div('settings-example', ui.settingsPage('Appearance', 'Sample values. They change nothing here.',
          ui.settingsSection('Theme', setting('Color mode', ui.modePicker('system')), setting('Accent color', ui.colorWell('Accent color', '#2C67C5'), 'Used for links and the main button'))))))
      break
    }
    case 'navigation': {
      add(group('Window', div('window-example', sampleWindow(notify))))
      const body = ui.windowBody(ui.toolbar('Overview'), ui.panel('Workspace'))
      body.toggleAttribute('data-docked', true)
      add(group('Window body', div('window-body-example', body)))
      add(group('Second sidebar', div('window-example', secondSidebarWindow(notify))))
      add(group('Tall rows', tallRows(notify)))
      add(group('Sidebar', ui.sidebar(...pages.slice(1, 5).map((p, i) => markChanges(navRow(p.title, p.glyph, i === 0, () => send('page', p.id)), p.id)))),
        group('Control bar', ui.controlBar('Filters of the sample posts', [
          ui.searchField('Search posts', { onInput: text => notify(text ? 'Searching for ' + text : 'Search cleared') }),
          { width: 144, control: ui.select('Site', [{ label: 'All sites', value: 'All sites' }, { label: 'One site', value: 'One site' }], 'All sites', site => notify(site + ' shown')) },
          ui.segmented('View', [{ label: 'List', value: 'List' }, { label: 'Grid', value: 'Grid' }], 'List', view => notify(view + ' shown')),
          iconButton('Refresh', 'refresh', () => notify('Sample posts refreshed'), { tone: 'outline' }),
          ui.button('Export', { tone: 'outline', glyph: 'copy', onPress: () => notify('Sample export ready') }),
          ui.button('New post', { tone: 'primary', glyph: 'plus', onPress: () => notify('Sample post added') }),
        ])),
        group('Toolbar', ui.toolbar(iconButton('Open messages', 'message', () => send('page', 'chat')), 'Messages', sampleMenu())))
      break
    }
    case 'panels':
      add(group('Settings panel', appearance(ctx)), group('Dialog', button('Open dialog', { onPress: showDialog, size: 'large' })),
        group('Disclosure', disclosure('About this build', 'Remixxx UI ' + config.version + ' · Build ' + config.build)))
      break
    case 'menus':
      add(group('Action menu', row(sampleMenu(), ui.menu(button('Switch theme', { glyph: 'sun' }), config.themes, change('theme'))),
        note('Use the arrow keys to move through choices, Enter to select and Escape to dismiss.')))
      break
    case 'feedback':
      add(group('Badges', row(badge('Queued'), badge('Ready', 'success'), badge('Waiting', 'warning'), badge('Failed', 'error')), row(badge('Off', 'neutral', { dot: true }), badge('Ready', 'success', { dot: true }), badge('Slow', 'warning', { dot: true }), badge('Failed', 'error', { dot: true })), row(badge('Admin', 'accent'), badge('K7Q2M9', 'code'), badge('Online', 'success', { dot: true, plain: true }))),
        group('Panels', panel({ pad: 'tight', tone: 'warning' }, 'One request waits for an answer'), panel({ pad: 'even', tone: 'side' }, 'A panel with the fill of the sidebar')),
        group('Notices', ui.notice('Preview only'), ui.notice('Your project is up to date', 'success'), ui.notice('This example could not be saved', 'error')),
        group('Loading',
          note('One loading sign per area, in its middle: the spinner. Show nothing for work shorter than 300 ms. A refresh keeps the old content in place. Bars are only for work with a real number; without one, progress draws this mark.')),
        group('Temporary confirmation', button('Show notification', { onPress: () => notify('Preview updated') })))
      break
    case 'chat':
      add(group('Conversation', ui.message('Show me the latest changes.', 'user'),
        ui.message('The sidebar uses a shared row height. Change the density to see the difference.'),
        ui.segmented('Density', config.densities, state.density, change('density'))))
      break
    case 'composer':
      add(group('Interactive preview', chatBox(ctx, true), note('Try “Use dark mode”. Enter sends, Shift + Enter adds a new line. The preview handles local commands only.')),
        group('Examples', row(...prompts.map(text => button(text, { onPress: () => ctx.selectPrompt(text) })))))
      break
    case 'code':
      add(group('Code block', exampleCode('demo/Button', snippet('Button'), 'button.js', copy)), group('Review', review(copy)))
      break
    case 'workspace-kit': {
      const pane = div('example-split', 'Drag the divider')
      const handle = ui.splitter({ label: 'Sample width', min: 90, max: () => Math.max(90, pane.parentElement?.clientWidth || 200),
        get: () => pane.offsetWidth || 160, set: n => { pane.style.width = n + 'px' }, reset: 160 })
      pane.append(handle)
      add(group('Workspace', row(button('New chat', { onPress: () => send('page', 'workspace') }),
        button('Files', { onPress: ctx.openFiles }),
        button('Settings', { onPress: () => send('page', 'settings') }),
        button('Spotlight', { onPress: ctx.search }))),
        group('Prompt box', ui.promptBox({ approvals, levels, models, home: true, onSend: ctx.submit }),
          note('Access and model choices are local previews. Files stay in this tab.')),
        group('Resizable pane', pane, note('Use the arrow keys to resize. Enter resets the width.')))
      break
    }
    case 'monitoring': {
      const trend = ui.sparkline('Recent throughput in tokens per second', [22, 18, 23, 28, 26, 33, 31, 36, 30, 35, 39, 42])
      const tile = ui.statTile
      add(note('Sample readings for a local model.'),
        div('rd-overview',
          tile('Throughput', '42 t/s', 'Last 12 samples', trend),
          tile('Memory', '18.6 GB', 'Of 32 GB installed', ui.meterBar('Memory in GB', 18.6, 32)),
          tile('Storage', '124 GB', 'Of 512 GB available', ui.meterBar('Storage in GB', 124, 512))),
        group('Status', row(ui.statusPill('Online', 'success'), ui.statusPill('Indexing', 'active'),
          ui.statusPill('Waiting'), ui.statusPill('Low space', 'warning'), ui.statusPill('Offline', 'error'))),
        group('Colour marks', row(...[['Main', '#a78bfa', 'Violet'], ['Shop', '#34d399', 'Green'], ['Blog', '#f59e0b', 'Amber']].map(([name, color, word]) => {
          const item = document.createElement('span')
          item.append(ui.colorMark(color, word), ' ' + name)
          return item
        })), row(ui.colorMark('#a78bfa', 'Violet', { size: 'small' }), ui.colorMark('#34d399', 'Green', { size: 'small' }), ui.colorMark('#f59e0b', 'Amber', { size: 'small' }))),
        group('Disk allocation', dashboardDemos.stackedMeter(), note('Models · 26 GB   Outputs · 9 GB   Available · 5 GB')),
        group('Progress', ui.progressRow('Indexing models', 62, '31 of 50 files'), ui.progressRow('Waiting for a response')))
      break
    }
    case 'collections': {
      const workspaces = [{ label: 'Studio', value: 'studio' }, { label: 'Model', value: 'model' }]
      const summary = note('')
      const folders = div('')
      function show(value) {
        const name = workspaces.find(item => item.value === value).label
        folders.replaceChildren(ui.breadcrumbs('Location', [{ label: 'Workspaces', value: 'all' },
          { label: name, value }, { label: 'Files', value: 'files' }], key => notify(key === 'all' ? 'Studio and Model' : name)))
        summary.textContent = name + ' is selected.'
      }
      show('studio')
      add(group('Dashboard sections', dashboardDemos.pageTabs()),
        group('Server order', dashboardDemos.staticTable()),
        group('Workspace', ui.workspacePicker('Active workspace', workspaces, 'studio', show), folders, summary),
        group('Files', ui.tabStrip('File views', [
          { label: 'Recent', value: 'recent', content: 'README.md · palette.py · notes.md' },
          { label: 'Pinned', value: 'pinned', content: 'README.md' },
          { label: 'Shared', value: 'shared', content: 'No shared files yet.' }
        ], 'recent')),
        group('Model inventory', ui.dataTable('Model inventory', ['Model', 'Size (GB)', 'Runs', 'Status'], [
          ['Canvas', 8, 63, 'Available'], ['Draft', 2.5, 104, 'Running'], ['Studio', 12, 8, 'Idle']]),
        note('Select a heading to sort. Select it again to reverse the order.')),
        group('Account and shortcuts', row(ui.avatarButton('Sample profile', 'RS', () => notify('Sample profile')), 'Remixxx Studio'),
          row(ui.keycap('⌘ K'), 'Search commands', ui.keycap('⌘ ,'), 'Settings')))
      break
    }
    case 'runs': {
      const result = note('Nothing has been applied.')
      const selection = note('0 selected')
      const loadMark = () => Object.assign(new Image(128, 128), { src: './mark.svg' })
      selection.setAttribute('role', 'status')
      const access = note('Nothing was pressed.')
      access.setAttribute('role', 'status')
      const job = div('rd-demo-job')
      const update = running => job.replaceChildren(ui.jobCard('Index project files', {
        status: running ? 'Running' : 'Paused', progress: 68, tone: running ? 'active' : 'warning',
        hint: '34 of 50 files', action: button(running ? 'Pause' : 'Resume', {
          glyph: running ? 'pause' : 'play', onPress: () => update(!running)
        })
      }))
      update(true)
      add(note('Try pausing a job or reviewing a change. All actions stay in this example.'),
        group('Current job', job),
        group('Recent activity', ui.activityList('Recent events', [
          { title: 'Project opened', detail: 'Palette Studio', time: '09:12', glyph: 'folderOpen' },
          { title: 'Index started', detail: '50 files found', time: '09:13', glyph: 'activity' },
          { title: 'Review requested', detail: 'One file changed', time: '09:14', glyph: 'inbox' }
        ])),
        group('Access history', ui.activityList('Access history', [
          { title: 'Studio enrolled', detail: 'Sample Mac', time: '12 May', glyph: 'monitor', actions: [
            { label: 'Retire…', name: 'Retire the enrollment of Sample Mac', danger: true, onPress: () => { access.textContent = 'Retire was pressed. Nothing was changed.' } }] },
          { title: 'Website joined', detail: 'example.com', time: '14 May', glyph: 'globe', actions: [
            { label: 'Revoke…', name: 'Revoke the login of example.com', danger: true, disabled: true }] },
          { title: 'Hub created', time: '10 May' }
        ]), access),
        group('Review queue', ui.reviewList('Proposed changes', [
          { label: 'README.md', value: 'readme', detail: 'Setup instructions', status: 'Ready', tone: 'success' },
          { label: 'palette.py', value: 'palette', detail: 'New colors', status: 'Draft' }
        ], ids => { selection.textContent = ids.length + ' selected' }), selection),
        group('Review', ui.reviewCard('Update README.md', 'Replace the example command in the setup section.', [
          { label: 'Decline', value: 'declined' }, { label: 'Accept preview', value: 'accepted', tone: 'primary' }
        ], action => { result.textContent = 'Preview ' + action + '. No file was changed.' }), result,
          // An approval with its arguments, one per line, one of them 1000 characters long.
          ui.reviewCard('Write file', ['- path: notes/setup.md', '- mode: replace', '- encoding: utf-8', '- backup: yes',
            '- content: ' + 'Install the tools, then run the setup command. '.repeat(22).trim().slice(0, 1000)].join('\n'), [
            { label: 'Decline', value: 'declined' }, { label: 'Approve', value: 'approved', tone: 'primary' }
          ], action => { result.textContent = 'Write ' + action + '. No file was changed.' })),
        group('Preview', row(ui.reviewThumb('Brand thumbnail', loadMark), 'Remixxx · mark.svg'),
          ui.reviewPicture('Remixxx brand mark', loadMark),
          ui.reviewChecks('Preview checks', [
            { name: 'File format', state: 'passed', detail: 'SVG' },
            { name: 'Transparency', state: 'passed' },
            { name: 'Owner review', state: 'pending' }
          ])),
        group('Session events', dashboardDemos.logViewport()),
        group('Log', ui.logBox('Filter log', ['09:12  Opened Palette Studio', '09:13  Index started', '09:13  Index reached 34 files', '09:14  Review requested'])),
        group('Loading', ui.skeleton('Loading activity', 3), note('skeleton is not for Remixxx surfaces. There the one loading sign is the spinner, in the middle of the area that loads.')),
        group('Empty inbox', ui.emptyState('All caught up', 'New requests will appear here.', 'inbox')))
      break
    }
    case 'controls': {
      const defaults = 'Use the local model for drafts.'
      const editor = ui.textEditor('Workspace notes', defaults)
      function maskedExample() {
        const input = ui.maskedField('Masked example')
        input.value = 'Sample only'
        input.readOnly = true
        return input
      }
      const result = note('This example only resets the notes above.')
      add(group('Runtime preferences', ui.settingsCard('Local session',
        setting('Retries', ui.numberField('Retries', { min: 0, max: 8, value: 2 }), 'Between 0 and 8 attempts'),
        setting('Context limit', ui.rangeField('Context limit', { min: 10, max: 100, value: 70, step: 5 }), 'Percentage of the context window'),
        setting('Workers', ui.stepper('Workers', { min: 1, max: 4, value: 2 })),
        setting('Keep logs', ui.toggle('Keep logs', true)))),
        group('Generation instructions', dashboardDemos.textArea()),
        group('Workspace notes', editor),
        group('Masked text', maskedExample(), note('Read-only example. The host manages credentials.')),
        group('Confirm a change', ui.typedConfirmation({
          title: 'Reset sample notes', phrase: 'reset', action: 'Reset notes',
          description: 'Discard your edits and restore the sample text.',
          onConfirm: () => { editor.value = defaults; result.textContent = 'Sample notes restored.' },
          onCancel: () => { result.textContent = 'Cancelled. Your edits are intact.' }
        }), result))
      break
    }
    case 'changelog':
      for (const { version, build, date, changes } of releases) {
        const link = download()
        link.href = './remixxx-ui-' + version + '.tgz'
        link.querySelector('small').textContent = version
        const notes = node('ul', 'release-notes')
        for (const item of changes) {
          if (typeof item === 'string') notes.append(node('li', '', item))
          else {
            const target = node('a', '', item.component)
            target.href = '#' + item.page
            notes.append(node('li', 'release-item', releaseBadge(item.kind), div('', target, note(item.summary))))
          }
        }
        add(group(version + ' · Build ' + build, note(date), notes, link))
      }
      break
    case 'reference':
      add(group('Mac comparison · 2.4.3 · 20 December 2026',
        note('Across 19 desktop views, 85.36% of window pixels matched the Mac captures exactly. The 79 control regions matched at 75.80%. High-contrast edges within those regions matched at 36.84%.'),
        macComparison(),
        ui.dataTable('Spotlight and Files component comparison',
          ['Component', 'Theme', 'Zones', '2.4.2 vs Mac', '2.4.3 vs Mac', 'Web pixels changed'], [
            ['Spotlight', 'Dark', '51', '22.67%', '22.76%', '1.08%'],
            ['Spotlight', 'Light', '51', '—', '—', '0.90%'],
            ['Files', 'Dark', '173', '87.41%', '88.46%', '8.15%'],
            ['Files', 'Light', '173', '—', '—', '7.71%']
          ]),
        note('This second table covers the full Spotlight rectangle (1536 × 1008) and Files pane (1408 × 2048) with matching panel states. Each contains the listed number of individual measurement zones. The percentages count every pixel in each rectangle, including background.'),
        note('Only Dark has matching Mac references for these two views. Web pixels changed counts differences between releases in each theme. The translucent Spotlight background shows different conversations, and Remixxx adds Components and Locations filters.'),
        note('At 2×, Spotlight spans x = 960–2495 and y = 462–1469. In Files the panel begins at x = 2048 and the tree at x = 2956. The tab and chat dividers both occupy row 91. Coordinates use physical pixels from the top left of the app window.'),
        note('Each percentage counts identical RGB pixels at 3456 × 2048. The version columns use the same workspace test. The Controls column covers the visible controls in the 2.4.3 run.'),
        note('The last two columns repeat the 2.4.3 comparison with the reference panels, menus and draft states open. A dash means no extra run.'),
        note('Synthetic conversations, project files, brand marks, fonts and translucency affect the results. These are visual comparisons of the tested views. Other screens and native actions remain unmeasured.')))
      add(note('Reference values from static inspection of the reference app for the Mac. Desktop defaults at 100% zoom.'),
        div('metrics', ...metrics.map(([role, size, detail]) => div('metric', node('strong', '', role), code(size), node('small', '', detail)))),
        group('Remixxx Mac controls', note('These measurements come from the shared SwiftUI kit. Browser controls adapt to touch input and text size.'),
          div('metrics', ...[
            ['Status pill', '22 px', '7 px dot, 6 px gap, 9 px sides'],
            ['Stat tile', '20 px', '12 px label and detail, 5 px meter'],
            ['Table body', '38 px', '13 px numerals, 10 px cell insets'],
            ['Tabs', '28 px', '13 px text, 9 px leading inset'],
            ['Settings header', '38 px', '14 px title, 13 px sides'],
            ['Confirmation', '560 px max', '24 px padding, 16 px gap, 19 px heading']
          ].map(([name, size, hint]) => div('metric', node('strong', '', name), code(size), node('small', '', hint))))),
        group('What varies', note('The table combines shipped CSS, application defaults and dimensions calculated at a 16 px root. Code uses the 12 px application default. The stylesheet alone gives 13 px for some code surfaces. Other switch variants measure 32 × 20 and 28 × 16 px. The inspector reports the rendered Remixxx view. The workspace was also checked against desktop captures at 2×. The composer measures 736 × 98 px without attachments and 736 × 228 px with one row. The project bar adds 40 px.'),
          note('Remixxx uses its own palette, icons, compact layout, touch targets and responsive behavior. The host OS determines glyphs and font smoothing. A preset, wallpaper or zoom change can alter the reference.')))
      break
    case 'guide':
      add(group('Components and charts', note('Load the common stylesheet and import the additional controls from the components entry point.'),
        exampleCode('guide/app.js', "import '@remixxx/ui/ui.css'\nimport { monthCalendar } from '@remixxx/ui/components'\ndocument.querySelector('main').append(monthCalendar({ onChange: console.log }))", 'app.js', copy),
        button('Browse examples', { glyph: 'grid', onPress: () => send('page', 'examples') })))
      add(note('Remixxx UI ' + config.version + ' · Build ' + config.build + ' · ' + Object.keys(examples).length + ' core components · 53 additional controls and helpers · ' + ui.names.length + ' icons'),
        group('Install', installHere(copy), note('Or download the package and install the file.'), download()),
        group('Use the library', note('Import the stylesheet once, put every view inside an element with the class rx2, and import what you use by name.'),
        exampleCode('demo/Composer', snippet('Composer'), 'app.js', copy),
        note('Without a build tool, the browser resolves the package name through an import map. This loads the newest version from this site.'),
        exampleCode('guide/index.html', importMap, 'index.html', copy)), group('Explore', note('Open a component, then choose Inspect to read its dimensions or Code to copy a working example. Use ⌘ K or Ctrl K to search.'),
          button('View 2.4.3 measurements', { onPress: () => send('page', 'reference') })))
      break
  }
  if (page.id === 'guide') add(...added)
  if (page.parts.length) add(group('Examples', row(...page.parts.map(name => button(name, { glyph: 'code', size: 'small', onPress: () => showCode(name) })))))
  return preview
}
