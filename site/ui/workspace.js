import * as ui from './lib/index.js'
import * as prompts from './prompt-data.js'
import { div, node, markChanges } from './views.js'
import { resolve, config } from './catalog.mjs'
import { locationAction, locations, preferenceAction } from './actions.mjs'
import { questionCard } from './workspace-examples.js'
import { workbench } from './workbench.js'

const { icon, iconButton, button, splitter } = ui
const small = () => innerWidth <= 768
const sideDefault = () => Math.min(411, Math.max(260, Math.round(innerWidth * .238)))
const clamp = (n, lo, hi) => Math.max(lo, Math.min(n, hi))
const cmd = (label, glyph, onPress) => button(label, { glyph, tone: 'ghost', onPress })
const spacer = () => div('ws-spacer')
const text = (str, cls = '') => node('span', cls, str)

function menu(anchor, content, edge = 'above') {
  const popup = div('ws-pop ws-' + edge, content)
  popup.popover = 'auto'
  anchor.ariaExpanded = 'false'
  function position() {
    if (!popup.matches(':popover-open')) return observer.disconnect()
    const p = anchor.getBoundingClientRect()
    const w = popup.offsetWidth, h = popup.offsetHeight
    const x = edge === 'summary' ? p.right - w : p.left
    const y = edge === 'summary' ? p.bottom + 16.5 : p.top - h - (edge === 'choice' ? 5 : 4)
    popup.style.left = clamp(x, 8, innerWidth - w - 8) + 'px'
    popup.style.top = clamp(y, 8, innerHeight - h - 8) + 'px'
  }
  const observer = new ResizeObserver(position)
  popup.ontoggle = e => {
    const open = e.newState === 'open' && popup.isConnected
    anchor.ariaExpanded = String(open)
    if (open) {
      observer.observe(popup)
      observer.observe(document.documentElement)
    } else observer.disconnect()
  }
  anchor.onclick = () => {
    if (popup.matches(':popover-open')) return popup.hidePopover()
    popup.showPopover({ source: anchor })
    position()
    popup.querySelector('input,button')?.focus({ preventScroll: true })
  }
  popup.addEventListener('keydown', event => {
    const dir = { ArrowUp: -1, ArrowDown: 1 }[event.key]
    const rows = Array.from(popup.querySelectorAll('input,button')).filter(el => el.offsetHeight)
    if (dir && rows.length) {
      event.preventDefault()
      rows[(rows.indexOf(event.target) + dir + rows.length) % rows.length].focus()
    } else if (event.key === 'Enter' && event.target.matches('input')) {
      event.preventDefault()
      rows[1]?.click()
    } else if (event.key === 'Escape') anchor.focus()
  })
  popup.addEventListener('click', event => {
    if (event.target.closest('button') && popup.matches(':popover-open')) popup.hidePopover()
  })
  return div('ws-trigger', anchor, popup)
}

export function createWorkspace({ prefs, save, send, copy, notify, render, search, back }) {
  const session = {}
  // The settings of this explorer: the pages of the library, a profile and the keys of this page.
  const keys = [['Spotlight', '⌘ K / Ctrl K'], ['Open settings', '⌘ ,'], ['Toggle sidebar', '⌘ \\'], ['Toggle panel', '⌘ Shift P'],
    ['Close a menu or dialog', 'Esc'], ['Move between choices', '↑ ↓'], ['Start a new line', 'Shift + Enter']]
  const settingsPages = [
    { label: 'Profile', pages: [{ label: 'Local preview', avatar: 'RX', hint: 'A local profile for trying Remixxx UI',
      content: () => [ui.settingsSection('Preview', ui.setting('Profile', text('RX', 'pf-avatar')))] }] },
    { label: 'Workspace', pages: ['Layout', 'Color mode', 'Accent', 'Typography', 'Theme presets'] },
    { label: 'App', pages: ['General', 'Appearance', { label: 'Keyboard shortcuts', icon: 'keyboard', keywords: 'keys commands search spotlight',
      hint: 'Navigate the explorer from the keyboard',
      content: () => [ui.settingsSection('Workspace', ...keys.map(([name, key]) => ui.setting(name, node('kbd', '', key))))] }, 'Advanced'] },
    { label: 'Data', pages: ['Export settings'] }
  ]
  const draft = { value: '', attachments: [], effort: prompts.levels[1].label }
  const dimensions = {}
  const right = {}, lower = { tab: 'Terminal' }
  const projects = ['Remixxx', 'Remixxx UI', 'Design system', 'Examples']
  const recent = ['palette.py', 'README.md', 'tokens.py']
  function openFile(name) {
    right.file = name
    right.filter = ''
    right.hideTree = false
    openPanel('Files')
  }
  const threads = [
    { title: 'Review the workspace layout', messages: [['Show the layout measurements.', 'user'],
      ['The conversation column is 736 px wide on a large display. Open Summary or drag the divider to see how it adapts.']] },
    { title: 'Prepare release notes', messages: [['Where can I find the latest changes?', 'user'],
      ['Open Changelog to review the release notes and download each version of the library.']] },
    { title: 'Explore the palette in the file editor', messages: [['How do I compare two theme palettes?', 'user'],
      ['Open palette.py from Spotlight. Choose Show changes in the toolbar to compare the two versions.']] },
    { title: 'Refine the sidebar for smaller windows', unread: true, messages: [['How do I restore the default sidebar width?', 'user'],
      ['Double-click the divider or focus it and press Enter.']] },
    { title: 'Compare light and dark appearance', unread: true, messages: [['How do I follow the system theme?', 'user'],
      ['Open Settings and choose System in Appearance.']] }
  ]
  let project = projects[0], host = locations[0], active = null
  let hidden = false, drawer = false, panel = '', expanded = false, bottom = false
  let navFilter = false
  let refit
  addEventListener('resize', () => {
    if (document.querySelector('.ws-root,.r-preferences')) refit?.()
  })
  const go = id => { drawer = false; send('page', id) }
  function refresh() { go('workspace') }
  /** @param {typeof locations[number]} value */
  function selectLocation(value, newThread = false) {
    if (!locations.includes(value)) return
    host = value
    if (newThread) thread(null)
    else refresh()
  }
  function resetDraft() { draft.value = ''; draft.attachments = []; delete right.source }
  function thread(item) {
    resetDraft()
    if (small()) panel = ''
    active = item
    if (active) active.unread = false
    expanded = false
    refresh()
    document.querySelector('.rp-draft')?.focus()
  }
  function toggleLeft() {
    if (small()) drawer = !drawer
    else hidden = !hidden
    render()
  }
  function openPanel(tab) {
    expanded = false
    if (tab) right.tab = tab
    panel = tab ? 'workbench' : ''
    refresh()
  }
  function togglePanel() { openPanel(panel === 'workbench' ? null : right.tab || 'New tab') }
  function toggleBottom() { bottom = !bottom; refresh() }
  function toggleSummary() { panel = panel === 'summary' ? '' : 'summary'; refresh() }
  const locationIcon = name => name === 'Cloud' ? 'cloud' : 'laptop'
  function askQuestion() {
    if (!active) {
      active = { project, title: 'Workspace review', messages: [['Review the workspace layout.', 'user']] }
      threads.unshift(active)
    }
    if (small()) panel = ''
    expanded = false
    active.reply ??= ''
    refresh()
    document.querySelector('.ws-question input')?.focus()
  }
  function finishQuestion(answer) {
    if (answer) active.messages.push([answer, 'user'])
    delete active.reply
    refresh()
    document.querySelector('.ws-main .rp-draft')?.focus()
  }
  const commands = () => [
    ['New chat', 'edit', () => thread(null), '⌘N'],
    ['Open folder', 'folderOpen', () => openPanel('Files'), '⌘O'],
    ['Settings', 'settings', () => go('settings'), '⌘ ,'],
    ['Component explorer', 'components', () => go('playground')],
    ['Show sidebar', 'panelLeft', () => { hidden = false; drawer = small(); send('page', 'workspace') }, '⌘ \\'],
    ['New tab', 'plus', () => openPanel('New tab'), '⇧ ⌘ P'],
    ['Toggle bottom panel', 'terminal', toggleBottom, '⌃ `'],
    ['Summary', 'list', toggleSummary],
    ['Question', 'message', askQuestion],
    ['Sources', 'link', () => showSources()],
    ...config.themes.map(t => [t.label + ' mode', t.glyph, () => send('theme', t.value)])
  ].map(([label, glyph, value, shortcut], i) => ({ label, glyph, value, shortcut, group: 'Quick actions', featured: i < 2 }))
    .concat(threads.map((t, i) => ({ label: t.title, glyph: 'message', group: 'Chats',
      hint: t.project || 'Remixxx UI', featured: i < 5, unread: t.unread, value: () => thread(t) })),
      locations.map(name => ({ label: 'Work in ' + name, glyph: locationIcon(name), group: 'Locations', value: () => selectLocation(name) })),
      ['Page', 'Files', 'Terminal', 'Side chat'].map(label => ({ label, glyph: 'folder', group: 'Space', value: () => openPanel(label) })),
      recent.map((name, i) => ({ label: name, glyph: 'file', hint: 'projects/remixxx', group: 'Recent files',
        featured: i < 2, value: () => openFile(name) })),
      threads.map(t => ({ label: t.messages[0][0], glyph: 'text', hint: t.title, group: 'Text', value: () => thread(t) })),
      [{ label: 'Remixxx', glyph: 'user', hint: 'Local preview', group: 'People', value: () => go('settings') }])

  function key(e, page) {
    if (page === 'settings') {
      if (e.key === 'Escape') back()
      return
    }
    if (e.key === 'Escape') {
      if (drawer) toggleLeft()
      else if (expanded) { expanded = false; refresh() }
      else if (panel) openPanel(null)
      else if (bottom) toggleBottom()
    }
    if (!e.metaKey && !e.ctrlKey) return
    if (e.defaultPrevented) return
    const action = { '\\': toggleLeft, n: () => thread(null), o: () => openPanel('Files'), p: e.shiftKey ? togglePanel : null,
      '`': toggleBottom, u: () => document.querySelector('.r-prompt .rp-add')?.click() }[e.key.toLowerCase()]
    if (action) { e.preventDefault(); action() }
  }
  function submit(raw) {
    draft.value = ''
    const prompt = raw.trim()
    const location = locationAction(prompt)
    if (location) return selectLocation(location)
    const pref = preferenceAction(prompt)
    const query = prompt.toLowerCase()
    const names = [query, query.replace(/^(open|show) /, '')]
    const item = commands().find(c => ['Quick actions', 'Chats', 'Recent files', 'Space'].includes(c.group) &&
      names.includes(c.label.toLowerCase()))
    const action = resolve(prompt)
    if (item) return item.value()
    if (['page', 'scene'].includes(action.type)) return send(action.type, action.value)
    const files = draft.attachments.map(file => file.name)
    resetDraft()
    if (!active) {
      active = { project, title: prompt.slice(0, 55) || 'Attachments', messages: [] }
      threads.unshift(active)
    }
    const answer = pref ? 'Preference updated.' : action.type !== 'help' ? 'Appearance updated.'
      : 'This is a local UI preview. Try “Open settings”, “Show files”, “Use dark mode” or “Set accent to green”. Messages and attachments stay in this tab.'
    active.messages.push([[...files, prompt].filter(Boolean).join('\n'), 'user'], [answer])
    if (pref) save(pref.key, pref.value)
    if (action.type !== 'help') send(action.type, action.value)
    else refresh()
    document.querySelector('.rp-draft')?.focus()
  }

  function lights() {
    return div('ws-lights', div('pf-lights', text(''), text(''), text('')),
      iconButton('Toggle sidebar', 'panelLeft', toggleLeft), spacer(),
      iconButton('Back', 'chevronLeft', () => history.back()),
      iconButton('Forward', 'chevronRight', () => history.forward()))
  }
  function account() {
    const avatar = () => text('RX', 'ws-avatar')
    const trigger = cmd('Remixxx', null)
    trigger.prepend(avatar())
    const info = cmd('', null, () => go('settings'))
    info.classList.add('ws-profile')
    info.append(avatar(), div('', 'Remixxx', node('small', '', 'Local preview')), spacer(), icon('chevronRight', 14))
    const settings = cmd('Settings', 'settings', () => go('settings'))
    settings.append(spacer(), node('small', '', '⌘,'))
    const find = cmd('Spotlight', 'search', search)
    find.append(spacer(), node('small', '', '⌘K'))
    const items = div('ws-list', info, node('hr', ''),
      find, cmd('Component explorer', 'components', () => go('playground')),
      cmd('Component examples', 'grid', () => go('examples')),
      cmd('Workspace controls', 'layout', () => go('workspace-kit')), settings,
      node('hr', ''), cmd('Changelog', 'history', () => go('changelog')),
      cmd('Help', 'info', () => go('guide')))
    return menu(trigger, items, 'account')
  }
  function sidebar() {
    const brand = cmd('Remixxx', null)
    brand.append(icon('chevronDown', 14))
    const title = div('ws-brand', menu(brand, div('ws-list',
      cmd('Component explorer', 'grid', () => go('playground')), cmd('Settings', 'settings', () => go('settings')),
      cmd('Changelog', 'history', () => go('changelog'))), 'summary'), spacer(),
      iconButton('Filter chats', 'filter', () => { navFilter = !navFilter; render() }),
      iconButton('Spotlight', 'search', search))
    const nav = node('nav', 'ws-nav')
    nav.ariaLabel = 'Workspace'
    const row = (name, glyph, onPress, current = false) => {
      const el = ui.navRow(name, prefs.icons ? glyph : undefined, current, onPress)
      nav.append(el)
      return el
    }
    markChanges(row('New chat', 'edit', () => thread(null)), 'workspace')
    row('Spotlight', 'search', search)
    row('Space', 'layers', () => openPanel('New tab'))
    row('Code Review', 'gitBranch', () => send('scene', 'review'))
    row('Component explorer', 'components', () => go('playground'))
    markChanges(row('Component examples', 'grid', () => go('examples')), 'examples')
    nav.append(div('ws-heading', 'Pinned'))
    markChanges(row('Workspace controls', 'layout', () => go('workspace-kit')), 'workspace-kit')
    row('Changelog', 'history', () => go('changelog'))
    row('Get started', 'folder', () => go('guide'))
    nav.append(div('ws-heading', 'Connections'))
    row('Cloud', 'cloud', () => selectLocation('Cloud', true))
    row('Local', 'laptop', () => selectLocation('This computer', true))
    const chatList = div('ws-history')
    function filter(q) {
      const found = threads.filter(t => t.title.toLowerCase().includes(q.toLowerCase()))
      chatList.replaceChildren(...found.map(t => {
        const entry = ui.navRow(t.title, undefined, active === t, () => thread(t))
        if (t.unread) {
          entry.dataset.unread = ''
          entry.ariaLabel = t.title + ', unread'
        }
        return entry
      }))
      if (!found.length) chatList.append(div('ws-heading', 'No matching chats'))
    }
    filter('')
    if (navFilter) nav.append(ui.field('Filter chats', { search: true, placeholder: 'Filter chats', onInput: filter }))
    nav.append(chatList)
    return node('aside', 'ws-side', lights(), title, nav, div('ws-bottom', account(), spacer(),
      iconButton('Bottom panel', 'terminal', toggleBottom),
      iconButton('Settings', 'settings', () => go('settings'))))
  }
  function showSources(file) {
    right.source = file
    openPanel('Sources')
  }
  function sourceImage(file) {
    if (!/^image\/(png|jpeg|gif|webp|avif)$/i.test(file.type)) return icon('paperclip')
    const img = node('img', '')
    img.alt = ''
    const url = URL.createObjectURL(file)
    img.onload = img.onerror = () => URL.revokeObjectURL(url)
    img.src = url
    return img
  }
  function sourceRows(limit = Infinity) {
    const uploads = draft.attachments.slice(0, limit).map(file => {
      const row = cmd('', null, () => showSources(file))
      row.append(sourceImage(file), text(file.name))
      row.ariaPressed = String(file === right.source)
      return row
    })
    return uploads.concat(recent.slice(0, limit - uploads.length).map(name => cmd(name, 'file', () => openFile(name))))
  }
  function sources() {
    const list = div('ws-sources', ...sourceRows())
    const file = right.source
    if (file && draft.attachments.includes(file)) {
      list.prepend(div('ws-source-preview', sourceImage(file), text(file.name), node('small', '', file.size + ' bytes')))
    }
    return list
  }
  function summary() {
    const add = () => {
      if (small()) openPanel(null)
      document.querySelector('.ws-main .r-prompt .rp-add')?.click()
    }
    const group = (title, action) => div('ws-section', title, spacer(), action)
    const tasks = cmd('View local preview', 'sparkles', () => go('workspace-kit'))
    return div('ws-summary-body', group('Outputs', iconButton('Add output', 'plus', () => openPanel('Page'))),
      cmd('Create an output', null, () => openPanel('Page')),
      group('Side chats'), cmd(active?.title || 'New side chat', 'message', () => openPanel('Side chat')),
      group('Subagents'), tasks,
      group('Sources', iconButton('Add source', 'plus', add)),
      ...sourceRows(3), cmd('View all', 'link', () => showSources()))
  }

  function selector(kind) {
    const isHost = kind === 'Work in'
    const selected = isHost ? host : project
    const glyph = name => isHost ? locationIcon(name) : 'folder'
    const trigger = cmd(selected || 'No project', glyph(selected))
    trigger.title = kind
    trigger.ariaLabel = (selected || 'No project') + ' · ' + kind
    const list = div(isHost ? 'ws-list ws-hosts' : 'ws-list')
    const change = value => {
      if (isHost) return selectLocation(value)
      project = value
      refresh()
    }
    const input = ui.field(kind, { placeholder: kind, search: true, onInput: filter })
    function cloudRow(row) {
      const environment = 'Default environment'
      row.append(node('small', '', environment))
      if (selected === 'Cloud') row.append(spacer(), icon('check'))
      const option = cmd(environment, 'cloud', () => change('Cloud'))
      const disclosure = iconButton('Cloud environments', 'chevronRight', event => {
        event.stopPropagation()
        toggle(option.hidden)
      })
      function toggle(open) {
        option.hidden = !open
        disclosure.ariaExpanded = String(open)
        if (open) option.focus()
      }
      option.hidden = true
      disclosure.ariaExpanded = 'false'
      const group = div('ws-cloud', div('ws-cloud-row', row, disclosure), option)
      group.onkeydown = event => {
        if (event.key === 'ArrowRight') toggle(true)
        else if (!option.hidden && ['Escape', 'ArrowLeft'].includes(event.key)) {
          toggle(false)
          disclosure.focus()
        } else return
        event.preventDefault()
        event.stopPropagation()
      }
      return group
    }
    function filter(q) {
      list.replaceChildren()
      const options = isHost ? locations : projects
      for (const name of options.filter(v => v.toLowerCase().includes(q.toLowerCase()))) {
        const row = cmd(name, glyph(name), () => change(name))
        row.ariaPressed = String(name === selected)
        if (isHost && name === 'Cloud') list.append(cloudRow(row))
        else {
          if (name === selected) row.append(spacer(), icon('check'))
          list.append(row)
        }
      }
      if (!isHost) list.append(node('hr', ''), cmd('New project', 'plus', () => {
        const name = input.value.trim() || 'Project ' + (projects.length + 1)
        if (!projects.includes(name)) projects.push(name)
        change(name)
      }), cmd("Don't work in a project", 'close', () => change('')))
      else if (!list.childElementCount) list.append(div('subtle', 'No matching locations'))
    }
    filter('')
    return menu(trigger, div('ws-options', div('ws-query', icon('search', 14), input), list), 'choice')
  }
  function compose() {
    function updateDraft(key, value) {
      // A command can replace the composer before the old form clears its inputs.
      if (!edit.isConnected || key === 'pick') return
      draft[key] = value
      if (key === 'attachments') {
        if (!value.includes(right.source)) delete right.source
        for (const list of document.querySelectorAll('.ws-summary-body')) list.replaceWith(summary())
        document.querySelector('.ws-sources')?.replaceWith(sources())
      }
    }
    const edit = ui.promptBox({ ...prompts, ...draft, home: !active, compact: prefs.density === 'compact',
      onInput: value => { draft.value = value }, onAction: updateDraft, onSend: submit })
    const question = active?.reply != null ? questionCard({
      question: 'Which workspace views should we include in the review? We can compare the light and dark themes side by side, check the width of each panel and inspect the file tree with both the editor and the terminal open. Add a note about any other details you want to check.',
      value: active.reply,
      onInput: value => { active.reply = value },
      onSubmit: finishQuestion,
      onSkip: () => finishQuestion()
    }) : null
    const context = active ? null : div('ws-context', selector('Work in'), selector('Search projects'))
    return div('ws-compose', context, question, edit)
  }
  function intro() {
    const mark = node('img', 'ws-mark')
    mark.src = './aperture.svg'
    mark.alt = ''
    const name = node('button', 'ws-project', project ? project + '?' : '?')
    name.onclick = () => document.querySelector('[title="Search projects"]')?.click()
    return div('ws-intro', mark, node('h1', '', 'What should we work on' + (project ? ' in ' : ''), name))
  }
  function conversation(visible) {
    const top = div('ws-title')
    if (!visible || small()) top.append(lights())
    if (active) {
      const title = cmd('', null, search)
      title.append(text(active.title), icon('chevronDown', 12))
      top.append(title)
    }
    top.append(spacer())
    if (active) top.append(iconButton('Copy conversation', 'copy', () => copy(active.messages.map(m => m[0]).join('\n\n'))))
    if (panel !== 'summary' && (active || panel)) {
      const trigger = iconButton('Summary', 'list', panel ? undefined : toggleSummary)
      top.append(panel ? menu(trigger, summary(), 'summary') : trigger)
    }
    if (panel !== 'workbench') top.append(iconButton('Toggle side panel', 'panelRight', togglePanel))
    const feed = div('ws-feed')
    if (active) {
      const messages = div('ws-messages', ...active.messages.map(([body, role]) => ui.message(body, role)))
      feed.append(messages)
      requestAnimationFrame(() => { feed.scrollTop = feed.scrollHeight })
    } else feed.append(intro())
    const main = node('main', 'ws-main', top, feed, compose())
    main.tabIndex = -1
    return main
  }

  function view(page) {
    if (!small()) drawer = false
    const settings = page === 'settings'
    const visible = small() ? drawer : !hidden
    const hostEl = settings ? ui.preferences({ value: prefs, onChange: save, onBack: back, session, pages: settingsPages, windowControls: true }) : div('ws-root')
    const left = settings || visible ? clamp(dimensions.left ?? sideDefault(), 220, Math.min(600, innerWidth - 460)) : 0
    hostEl.style.setProperty('--workspace-left', left + 'px')
    let fitRight
    function resize(container, name, label, start, min, max, reset, axis = 'x', reverse = false) {
      const prop = '--workspace-' + name
      let current = start
      const set = n => {
        current = dimensions[name] = n
        container.style.setProperty(prop, n + 'px')
        if (name === 'left') fitRight?.()
      }
      container.style.setProperty(prop, start + 'px')
      const handle = splitter({ label, min, max, reset, axis, reverse, get: () => current, set })
      handle.style[axis === 'y' ? 'bottom' : reverse ? 'right' : 'left'] = 'calc(var(' + prop + ') - 4px)'
      container.append(handle)
      return n => {
        const next = clamp(n, min, max())
        current = next
        handle.setAttribute('aria-valuemax', String(max()))
        handle.setAttribute('aria-valuenow', String(next))
        container.style.setProperty(prop, next + 'px')
      }
    }
    const leftLimit = () => Math.min(600, innerWidth - (settings || !panel ? 460 : 560))
    const fitLeft = !small() && left && (settings || !expanded) && resize(hostEl, 'left', 'Sidebar width',
      Math.min(left, Math.max(220, leftLimit())), 220, () => Math.max(220, leftLimit()), sideDefault)
    let fitBottom
    refit = () => {
      if (fitLeft) fitLeft(dimensions.left ?? sideDefault())
      fitRight?.()
      fitBottom?.(dimensions.bottom ?? 240)
    }
    if (settings) return hostEl
    const split = div('ws-split')
    const frame = div('ws-frame', split)
    hostEl.append(frame)
    if (expanded) hostEl.dataset.expanded = ''
    if (visible && !expanded) {
      hostEl.prepend(sidebar())
      if (drawer) {
        frame.inert = true
        const shade = div('ws-shade')
        shade.onclick = toggleLeft
        hostEl.append(shade)
      }
    }
    if (!expanded && (!small() || !panel)) split.append(conversation(visible))
    if (panel) {
      split.dataset.panel = panel
      const wrap = div('ws-right')
      split.append(wrap)
      if (panel === 'summary') wrap.append(div('ws-summary-heading', 'Summary', spacer(),
        iconButton('Close summary', 'list', toggleSummary), iconButton('Toggle side panel', 'panelRight', togglePanel)), summary())
      else {
        right.home = !active
        right.sources = sources
        wrap.append(workbench({ state: right, notify, copy, expanded, onTabChange: () => fitRight?.(), close: () => openPanel(null),
          expand: () => { expanded = !expanded; refresh() } }))
      }
      if (!expanded && !small()) {
        const ideal = () => panel === 'summary' ? 300 : right.tab === 'Files' ? 704 : active ? 523 : Math.round((split.clientWidth || innerWidth - left) * .54225)
        const max = () => Math.max(240, (split.clientWidth || innerWidth - parseFloat(hostEl.style.getPropertyValue('--workspace-left'))) - 320)
        const name = panel === 'summary' ? 'summary' : 'right'
        const sync = resize(split, name, 'Side panel width', clamp(dimensions[name] ?? ideal(), 240, max()), 240, max, ideal, 'x', true)
        fitRight = () => sync(dimensions[name] ?? ideal())
      } else wrap.style.flex = '1'
    }
    if (bottom && !expanded) {
      const tray = div('ws-tray', workbench({ state: lower, notify, copy, expanded: false, close: toggleBottom,
        expand: () => { bottom = false; openPanel(lower.tab) } }))
      frame.append(tray)
      const max = () => Math.max(100, innerHeight - 310)
      fitBottom = resize(frame, 'bottom', 'Bottom panel height', clamp(dimensions.bottom ?? 240, 100, max()), 100, max, 240, 'y', true)
    }
    return hostEl
  }
  return { view, commands, key, openFiles: () => openPanel('Files') }
}
