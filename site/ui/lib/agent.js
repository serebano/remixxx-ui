// Agent UI is presentation only. Hosts supply content and own all side effects.
import './held-key.js'
import {
  badge, button, composer, disclosure, icon, iconButton, message, navRow, select, setting, toggle,
} from './index.js'

const defaults = {
  allow: 'Allow', decline: 'Decline', allowed: 'Allowed', declined: 'Declined', retry: 'Reset',
  pending: 'Pending', changes: 'Changes', keep: 'Keep', discard: 'Discard', kept: 'Kept', discarded: 'Discarded',
  sources: 'Sources', chooseSource: 'Choose a source', dictation: 'Dictation', insert: 'Insert',
  transcript: 'Transcript', inserted: 'Inserted', draft: 'Draft', remove: 'Remove', attach: 'Attach',
  removed: 'File removed', profile: 'Profile', write: 'Describe a change', submitted: 'Submitted',
  conversations: 'Conversations', budget: 'Project budget', used: 'Spent', local: 'Continue locally',
  fallback: 'Use the local model at the limit', halt: 'Stop at the limit',
  done: 'Done', current: 'Current', queued: 'Queued', next: 'Continue',
  command: 'Choose a command', search: 'Find a command', noMatch: 'No matches',
  target: 'Run on', project: 'Current project', selected: 'Selected', effort: 'Reasoning effort',
  results: 'Choose a result', appearance: 'Appearance', system: 'System', light: 'Light', dark: 'Dark',
  section: 'Section heading', label: 'Label', reference: 'Reference values',
  typeHint: '500 and 600 for text, 13 px for code', tab: 'New tab', chooseTab: 'Choose a tab type',
  files: 'Files', chooseFile: 'Choose a file',
}
function labels(options) {
  return { ...defaults, ...options.labels }
}
function el(tag, cls, ...children) {
  const element = document.createElement(tag)
  element.className = cls
  element.append(...children)
  return element
}
const stack = (...children) => el('div', 'ra-stack', ...children)
const row = (...children) => el('div', 'ra-row', ...children)
const spacer = () => el('span', 'ra-spacer')
const text = value => el('span', 'ra-text', value)
const note = value => el('small', '', value)
const code = (value, cls = 'ra-file') => el('code', cls, value)
const action = (name, onPress, glyph) => button(name, { onPress, glyph, tone: 'outline' })
function status(value) {
  const result = note(value)
  result.setAttribute('role', 'status')
  return result
}
function part(name, ...children) {
  const root = stack(...children)
  root.classList.add('ra-agent')
  root.dataset.component = name
  return root
}
function options(items) {
  return items.map((label, i) => ({ label, value: String(i) }))
}
function indexIn(items, index) {
  if (!Number.isInteger(index) || index < 0 || index >= items.length) throw new RangeError('Invalid selection')
  return index
}

// Keep the selected button and its keyboard focus in the DOM.
function picker(items, index, glyph, onChange) {
  const list = stack()
  if (!items.length) return list
  indexIn(items, index)
  const buttons = items.map((name, i) => {
    const button = navRow(name, glyph(i, i === index), false, () => {
      selectIndex(i)
      onChange(i)
    })
    return button
  })
  function selectIndex(i) {
    buttons.forEach((button, j) => {
      button.setAttribute('aria-pressed', String(j === i))
      button.querySelector('svg').replaceWith(icon(glyph(j, i === j)))
    })
  }
  list.append(...buttons)
  selectIndex(index)
  return list
}

export function toolConsent(options) {
  const { title, path, scope = '', decide, resettable = false } = options
  const l = labels(options)
  const root = part('ToolConsent')
  let answered = false
  function render() {
    answered = false
    const decline = action(l.decline, () => choose(false))
    const allow = button(l.allow, { tone: 'solid', onPress: () => choose(true) })
    root.replaceChildren(row(icon('shield'), el('strong', '', title)),
      ...(scope ? [note(scope)] : []), code(path), row(spacer(), decline, allow))
    function choose(value) {
      if (answered || !root.contains(allow)) return
      answered = true
      const receipt = row(icon('shield'), text(title), spacer(),
        badge(value ? l.allowed : l.declined, value ? 'success' : 'warning'))
      receipt.setAttribute('role', 'status')
      receipt.tabIndex = -1
      root.replaceChildren(receipt)
      if (resettable) root.append(action(l.retry, () => { render(); root.querySelector('button').focus() }, 'undo'))
      receipt.focus({ preventScroll: true })
      decide?.(value)
    }
  }
  render()
  return root
}

export function changeReview(options) {
  const { file, before, after, decide } = options
  const l = labels(options)
  const state = status(l.pending)
  const lines = stack(code('−  ' + before, 'ra-del'), code('+  ' + after, 'ra-add'))
  const mark = value => {
    state.textContent = value ? l.kept : l.discarded
    decide?.(value)
  }
  return part('ChangeReview', row(icon('diff'), text(file), spacer(),
    badge('+' + after.split('\n').length, 'success'), badge('−' + before.split('\n').length, 'error')),
  disclosure(l.changes, lines, true), row(state, spacer(), action(l.discard, () => mark(false)), action(l.keep, () => mark(true), 'check')))
}

export function sourceAnswer(options) {
  const { answer, sources, open } = options
  const l = labels(options)
  const state = status(l.chooseSource)
  const shelf = stack(...sources.map((name, i) => action(name, () => {
    state.textContent = name
    open?.(i)
  }, 'file')))
  return part('SourceAnswer', message(answer), ...(sources.length ? [disclosure(sources.length + ' ' + l.sources, shelf, true), state] : []))
}

export function voiceDraft(options) {
  const { levels = [], duration, draft, use } = options
  const l = labels(options)
  const wave = row(...levels.map(value => {
    const bar = el('i', '')
    bar.style.height = Math.max(2, Math.min(value, 32)) + 'px'
    return bar
  }))
  wave.classList.add('ra-wave')
  wave.setAttribute('aria-hidden', 'true')
  const state = status(l.transcript)
  const insert = action(l.insert, () => {
    state.textContent = l.inserted
    use?.(draft)
  }, 'arrowDown')
  insert.disabled = !draft.trim()
  return part('VoiceDraft', row(icon('mic'), text(l.dictation), spacer(), badge(duration)),
    wave, message(draft, 'user'), state, insert)
}

export function modelComposer(config) {
  const { models, file, submit, onInput, onModelChange, onAttachmentChange } = config
  const l = labels(config)
  let model = indexIn(models, config.selected ?? 0)
  const state = status(l.draft)
  const toggleFile = included => {
    attachment.hidden = !included
    state.textContent = included ? file : l.removed
    if (!included) attach.focus()
    onAttachmentChange?.(included ? file : null)
  }
  const attachment = row(icon('file'), text(file ?? ''), spacer(),
    iconButton(l.remove + ' ' + (file ?? ''), 'close', () => toggleFile(false)))
  attachment.hidden = !file
  const attach = iconButton(l.attach, 'paperclip', () => toggleFile(attachment.hidden))
  const profile = select(l.profile, options(models), String(model), value => {
    model = Number(value)
    state.textContent = models[model]
    onModelChange?.(model)
  })
  const box = composer({
    value: config.value, placeholder: l.write, onInput,
    actions: file ? [attach, profile] : [profile],
    onSend(value) {
      state.textContent = l.submitted
      submit?.(value, { index: model, model: models[model], file: attachment.hidden ? null : file })
    },
  })
  return part('ModelComposer', attachment, box, state)
}

export function threadFamily(options) {
  const { project, threads, activate, selected = 0 } = options
  const state = status(threads[selected] ?? '')
  const list = picker(threads, selected, i => i ? 'gitBranch' : 'message', i => {
    state.textContent = threads[i]
    activate?.(i)
  })
  list.append(state)
  return part('ThreadFamily', row(icon('folder'), text(project), spacer(), badge(String(threads.length))),
    disclosure(labels(options).conversations, list, true))
}

export function spendPolicy(options) {
  const { amount, budget, currency, local = false, onChange } = options
  if (!Number.isFinite(amount) || amount < 0 || !Number.isFinite(budget) || budget <= 0) {
    throw new RangeError('Expected a non-negative spend and positive budget')
  }
  const l = labels(options)
  const meter = el('progress', '')
  meter.max = budget
  meter.value = Math.min(amount, budget)
  meter.setAttribute('aria-label', l.used)
  const state = status(local ? l.fallback : l.halt)
  return part('SpendPolicy', row(icon('sliders'), text(l.budget), spacer(), text(amount + ' / ' + budget + ' ' + currency)),
    meter, setting(l.local, toggle(l.local, local, value => {
      state.textContent = value ? l.fallback : l.halt
      onChange?.(value)
    })), state)
}

export function agentSteps(options) {
  const { steps, change, current = 0 } = options
  if (!Number.isInteger(current) || current < 0 || current > steps.length) throw new RangeError('Invalid current step')
  const l = labels(options)
  const root = part('AgentSteps')
  let n = current
  function render() {
    const next = action(n < steps.length ? l.next : l.retry, () => {
      n = (n + 1) % (steps.length + 1)
      render()
      root.querySelector('button').focus({ preventScroll: true })
      change?.(n)
    }, 'arrowRight')
    next.disabled = !steps.length
    root.replaceChildren(...steps.map((name, i) =>
      row(icon(i < n ? 'circleCheck' : i === n ? 'play' : 'clock'), text(name), spacer(),
        note(i < n ? l.done : i === n ? l.current : l.queued))), next)
  }
  render()
  return root
}

export function commandPicker(options) {
  const { items, run } = options
  const l = labels(options)
  const state = status(l.command)
  const list = stack()
  const search = el('input', 'r-field')
  search.type = 'search'
  search.placeholder = l.search
  search.setAttribute('aria-label', l.search)
  function render() {
    const term = search.value.trim().toLocaleLowerCase()
    const matches = items.filter(item => item.toLocaleLowerCase().includes(term))
    list.replaceChildren(...matches.map(name => navRow(name, 'command', false, () => {
      state.textContent = name
      run?.(name)
    })))
    if (!matches.length) list.append(note(l.noMatch))
  }
  search.addEventListener('input', render)
  search.addEventListener('keydown', event => {
    if (event.isComposing || !['ArrowDown', 'Enter'].includes(event.key)) return
    event.preventDefault()
    const first = list.querySelector('button')
    if (event.key === 'Enter') first?.click()
    else first?.focus()
  })
  render()
  return part('CommandPicker', search, list, state)
}

function locationPicker(name, title, glyph, items, itemGlyph, {selected = 0, change, choose}) {
  const state = status(items[selected] ?? '')
  const list = picker(items, selected, itemGlyph, index => {
    state.textContent = items[index]
    change?.(index)
    choose?.(items[index])
  })
  return part(name, row(icon(glyph), text(title), spacer(), state), list)
}
export function executionTarget(options) {
  return locationPicker('ExecutionTarget', labels(options).target, 'globe', options.hosts,
    i => options.glyphs?.[i] ?? 'globe', options)
}
export function projectPicker(options) {
  return locationPicker('ProjectPicker', labels(options).project, 'folderOpen', options.projects, () => 'folder', options)
}

export function attachmentTray(options) {
  const {files, onChange} = options
  const l = labels(options)
  const tray = stack()
  const state = status('')
  let selected = [...files]
  const reset = action(l.retry, () => {
    selected = [...files]
    show()
    onChange?.([...selected])
  }, 'refresh')
  function show() {
    tray.replaceChildren(...selected.map((file, i) => row(
      icon(/\.(png|jpe?g|webp|gif|avif)$/i.test(file) ? 'image' : 'fileCode'), text(file), spacer(),
      iconButton(l.remove + ' ' + file, 'close', () => {
        selected.splice(i, 1)
        show()
        const buttons = tray.querySelectorAll('button')
        const next = buttons[i] ?? buttons[i - 1] ?? reset
        next.focus()
        onChange?.([...selected])
      }))))
    state.textContent = l.selected + ' · ' + selected.length + ' / ' + files.length
  }
  show()
  return part('AttachmentTray', tray, row(state, spacer(), reset))
}

export function reasoningPicker(options) {
  const { levels, selected = 0, selectLevel } = options
  return locationPicker('ReasoningPicker', labels(options).effort, 'sliders', levels,
    (_, active) => active ? 'check' : 'clock', {selected, choose: selectLevel})
}

export function projectFiles(options) {
  const { folder, files, selected = 0, open } = options
  const preview = code(files[selected]?.[1] ?? '')
  const list = picker(files.map(([name]) => name), selected, () => 'fileCode', i => {
    preview.textContent = files[i][1]
    open?.(files[i][0])
  })
  return part('ProjectFiles', disclosure(row(icon('folderOpen'), text(folder)), list, true), preview)
}

function shortcuts({items, glyphs, choose}, state, prefix = '') {
  return items.map((label, i) => navRow(label, glyphs?.[i] ?? 'arrowRight', false, () => {
    state.textContent = prefix + label
    choose?.(label)
  }))
}
export function accountMenu(options) {
  const {name, plan, entries, glyphs, choose} = options
  const state = status(plan)
  return part('AccountMenu', row(icon('laptop'), text(name), spacer(), state),
    ...shortcuts({items: entries, glyphs, choose}, state))
}

export function resultShelf(options) {
  const {results, choose} = options
  const l = labels(options)
  const state = status(l.results)
  return part('ResultShelf', ...results.map(([name, file]) =>
    row(icon('file'), text(name), spacer(), action(file, () => {
      state.textContent = l.selected + ' · ' + file
      choose?.(file)
    }))), state)
}

export function themePreview(config = {}) {
  const l = labels(config)
  const sample = el('div', 'ra-sample', el('b', '', l.section), text(l.label), code(config.sample ?? 'let gap = 8', ''))
  const themes = ['system', 'light', 'dark']
  const menu = select(l.appearance, options([l.system, l.light, l.dark]), '0', value => {
    const theme = themes[Number(value)]
    sample.style.colorScheme = theme === 'system' ? 'inherit' : theme
    config.choose?.(theme)
  })
  const reference = toggle(l.reference, false, enabled => {
    sample.classList.toggle('ra-reference', enabled)
    config.onReference?.(enabled)
  })
  return part('ThemePreview', row(icon('palette'), text(l.appearance), spacer(), menu),
    sample, setting(l.reference, reference, l.typeHint))
}
/** A button of the launcher: a tile, or a row of a section. */
function choice(cls, {name, glyph = 'arrowRight', detail, disabled}, press, end) {
  const label = el('span', 'ra-choice-name', name)
  label.title = name
  const root = el('button', cls, icon(glyph), el('span', 'ra-choice', label, ...(detail ? [note(detail)] : [])), ...(end ? [end] : []))
  root.type = 'button'
  root.disabled = Boolean(disabled)
  root.addEventListener('click', press)
  return root
}
/** A caption with rows under it, or a node of the host as it is. */
function launcherSection(section) {
  if (section.nodeType) return section
  const rows = section.rows.map(row => choice('ra-launch-row', row, () => row.activate?.(), row.end ?? icon('chevronRight', 14)))
  const root = el('section', 'ra-launch-section', ...(section.title ? [el('h2', '', section.title)] : []), ...rows)
  if (section.title) root.ariaLabel = section.title
  return root
}
function launcherPage({title, search, tools, details, disabled, before = [], foot, place}, names, glyphs, pick, state) {
  const tiles = el('div', 'ra-tiles', ...names.map((name, i) =>
    choice('ra-tile', {name, glyph: glyphs?.[i], detail: details?.[i], disabled: disabled?.[i]}, () => pick(name))))
  tiles.setAttribute('role', 'group')
  tiles.ariaLabel = title
  const start = () => [...before.map(launcherSection), el('div', 'ra-tiles-head', el('h2', '', title), ...[tools ?? []].flat()), tiles]
  const list = el('div', 'ra-launch-list', ...start())
  const middle = el('div', 'ra-launch-middle', ...(search ? [search] : []), list)
  const root = part('TabLauncher', middle, ...(foot ? [el('div', 'ra-launch-foot', foot)] : []), state)
  root.dataset.page = place ?? ''
  const field = search && (search.localName === 'input' ? search : search.querySelector('input'))
  const choices = () => [...list.querySelectorAll('.ra-tile, .ra-launch-row')].filter(item => !item.disabled)
  // While the cursor is in the field, the first choice is the one that Return opens.
  let next
  const mark = on => {
    next?.removeAttribute('data-next')
    next = on ? choices()[0] : undefined
    next?.setAttribute('data-next', '')
  }
  field?.addEventListener('focus', () => mark(true))
  field?.addEventListener('blur', () => mark(false))
  root.addEventListener('keydown', event => {
    // WebKit ends an input method before the key that ended it arrives: only the code 229 tells that key apart.
    if (event.defaultPrevented || event.isComposing || event.keyCode === 229 || event.metaKey || event.ctrlKey || event.altKey) return
    const {key, target} = event
    if (target === field) {
      const first = choices()[0]
      if (!first || key !== 'ArrowDown' && key !== 'Enter') return
      event.preventDefault()
      // The Return that opened this page may still be held down.
      if (key === 'ArrowDown') first.focus()
      else if (!event.repeat) first.click()
      return
    }
    const items = choices(), at = items.indexOf(target)
    if (at < 0) return
    // A letter goes back to the field, and the browser types it there.
    if (key.length === 1 && key !== ' ') { field?.focus(); return }
    let to
    if (key === 'Home') to = items[0]
    else if (key === 'End') to = items[items.length - 1]
    else if (key === 'ArrowLeft' || key === 'ArrowRight') {
      if (!target.classList.contains('ra-tile')) return
      const step = (key === 'ArrowRight') === (getComputedStyle(root).direction !== 'rtl') ? 1 : -1
      to = items[at + step]
      if (!to?.classList.contains('ra-tile')) to = undefined
    } else if (key === 'ArrowUp' || key === 'ArrowDown') {
      // The next line up or down, and in it the choice that is nearest to the middle of this one.
      const down = key === 'ArrowDown', from = target.getBoundingClientRect(), middleOf = box => box.left + box.width / 2
      const boxes = items.map(item => [item, item.getBoundingClientRect()]).filter(([, box]) => down ? box.top >= from.bottom - 1 : box.bottom <= from.top + 1)
      const edge = down ? Math.min(...boxes.map(([, box]) => box.top)) : Math.max(...boxes.map(([, box]) => box.bottom))
      const away = box => Math.abs(middleOf(box) - middleOf(from))
      to = boxes.filter(([, box]) => Math.abs((down ? box.top : box.bottom) - edge) < 2).sort(([, a], [, b]) => away(a) - away(b))[0]?.[0]
      if (!to && !down) to = field
    } else return
    event.preventDefault()
    to?.focus()
  })
  root.show = sections => {
    const words = item => item.querySelector('.ra-choice')?.textContent
    const held = list.contains(document.activeElement), chosen = held && words(document.activeElement)
    list.replaceChildren(...(sections ? sections.map(launcherSection) : start()))
    // Results that arrive late leave the person on the same choice, if it is still there.
    const items = choices()
    if (held) (items.find(item => words(item) === chosen) ?? field ?? items[0])?.focus()
    mark(field && document.activeElement === field)
    // Spoken: the choice that Return opens now.
    state.textContent = (sections && next?.querySelector('.ra-choice-name').textContent) || ''
  }
  return root
}
export function tabLauncher(options) {
  const l = labels(options)
  const state = status(l.chooseTab)
  const {names, glyphs, activate, page} = options
  if (page) return launcherPage(page, names, glyphs, name => {
    state.textContent = l.tab + ' · ' + name
    activate?.(name)
  }, state)
  return part('TabLauncher', ...shortcuts({items: names, glyphs, choose: activate}, state, l.tab + ' · '), state)
}

export function changeSummary(options) {
  const {files, open} = options
  const l = labels(options)
  const state = status(l.chooseFile)
  const added = files.reduce((sum, [, count]) => sum + count, 0)
  const removed = files.reduce((sum, [,, count]) => sum + count, 0)
  return part('ChangeSummary',
    row(icon('diff'), text(l.files + ' · ' + files.length), spacer(),
      badge('+' + added, 'success'), badge('−' + removed, 'error')),
    ...files.map(([name, a, d]) => row(action(name, () => {
      state.textContent = name
      open?.(name)
    }), spacer(), text('+' + a + '  −' + d))), state)
}
