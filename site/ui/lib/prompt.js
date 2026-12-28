import './held-key.js'
import { icon } from './icons.js'
import { grows } from './grow.js'

// The + menu of a host without its own. Approvals, levels, models and commands have no defaults: only the host knows them.
const files = [
  { label: 'Files and folders', glyph: 'paperclip', shortcut: '⌘U', pick: 'files', group: 'Add' },
  { label: 'Choose folder', glyph: 'folderOpen', pick: 'folder', group: 'Add' },
]
let boxes = 0

/** Entries that fit the typed words, best first: the label itself, the start of the label, the start of a word, anywhere. */
function fitting(items, query) {
  const plain = text => text.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase()
  const words = plain(query)
  if (!words) return items
  const rank = item => {
    const label = plain(item.label)
    return label === words ? -1 : label.startsWith(words) ? 0 : label.includes(' ' + words) ? 1 : label.includes(words) ? 2
      : plain(item.hint ?? '').includes(words) ? 3 : 4
  }
  return items.map(item => [rank(item), item]).filter(([place]) => place < 4)
    .sort(([a], [b]) => a - b).map(([, item]) => item)
}

function node(tag, cls, ...children) {
  const element = document.createElement(tag)
  element.className = cls
  element.append(...children)
  return element
}
function button(label, click, ...children) {
  const control = node('button', '', ...children)
  control.type = 'button'
  control.ariaLabel = label
  control.title = label
  control.onclick = click
  return control
}

// The host owns the draft. This component never grants permissions or sends files.
export function promptBox(options = {}) {
  let attached = [...(options.attachments ?? [])]
  const choices = options.approvals ?? []
  const models = options.models ?? []
  const efforts = options.levels ?? []
  const at = label => efforts.findIndex(level => level.label === label)
  let model = options.model || models[0]?.label || ''
  let fast = options.fast
  let approval = options.approval || choices.at(-1)?.label
  const initialEffort = at(options.effort) < 0 ? efforts[options.home ? Math.min(1, efforts.length - 1) : efforts.length - 1]?.label ?? '' : options.effort
  let effort = initialEffort
  const form = node('form', 'r-prompt')
  form.dataset.component = 'PromptBox'
  const single = options.compact === 'row'
  if (single) form.dataset.row = ''
  else if (options.compact) form.dataset.compact = ''
  if (options.home) form.dataset.home = ''
  const previews = node('div', 'rp-previews')
  const text = node('textarea', 'rp-draft')
  text.placeholder = text.ariaLabel = options.placeholder ?? (options.home ? 'Describe a task' : 'Work with Remixxx')
  if (options.label) text.ariaLabel = options.label
  text.value = options.value ?? ''
  text.rows = 1
  // Captured: the plus is 24 x 24 device pixels (12 pt) in its button of 28, which is the sign at 16.
  const add = button('Add files and more', () => openMenu('add', add), icon('plus', 16))
  add.className = 'rp-add'
  // Without files nothing picks, takes a drop or takes a pasted file. An entry that picks is left out, and so is a list of nothing else.
  let takesFiles = options.files !== false
  const usable = items => takesFiles ? items : items.filter(item => !item.pick && (!item.items || usable(item.items).length))
  const showAdd = () => { add.hidden = !takesFiles && !usable(options.add ?? files).length }
  showAdd()
  const accessText = node('span', '', approval)
  const access = button('Change permissions', () => openMenu('approval', access), icon('shield'), accessText)
  access.hidden = !choices.length
  access.className = 'rp-access'
  const modelText = node('span', '', model)
  const levelText = node('span', 'rp-level', effort)
  const picker = button('Model and effort', () => openMenu(efforts.length ? 'effort' : 'models', picker), modelText, ...(efforts.length ? [' ', levelText] : []))
  picker.className = 'rp-picker'
  modelText.hidden = !model || Boolean(options.levelOnly && efforts.length)
  if (options.modelNote) {
    picker.dataset.locked = ''
    picker.title = options.modelNote
    picker.prepend(icon('lock', 16))
  }
  const { voice } = options
  // The host's own dictation takes the place of the note. false: no microphone.
  const own = typeof options.dictate === 'function' && options.dictate
  const dictateLabel = options.dictateLabel || 'Dictate'
  const mic = button(dictateLabel, () => own ? own(mic) : openMenu('dictation', mic), icon('mic', 17))
  const waveform = node('span', 'rp-wave', node('i', ''), node('i', ''), node('i', ''), node('i', ''))
  const arrow = icon('arrowUp', 16)
  const send = button('Send', null, arrow)
  send.type = 'submit'
  send.className = 'rp-send'
  let canSend = options.canSend !== false
  // While a reply runs, its Stop stands where Send was. The draft stays and Enter does not send it.
  // Anything but a function means that no reply runs.
  let onStop, stop
  function setStop(next) {
    onStop = typeof next === 'function' ? next : undefined
    if (onStop && !stop) {
      stop = button(options.stopLabel || 'Stop', () => onStop?.(), icon('stop', 16))
      stop.className = 'rp-send'
    }
    return onStop ? stop : send
  }
  const action = setStop(options.onStop)
  const menu = node('div', 'rp-popup')
  menu.popover = 'auto'
  menu.id = 'r-prompt-menu-' + ++boxes
  menu.role = 'group'
  for (const trigger of [add, access, picker, ...(own ? [] : [mic])]) trigger.ariaExpanded = 'false'
  for (const trigger of [access, picker]) trigger.ariaHasPopup = 'menu'
  // The row of promptChips of the host. It only counts here: chips open the two-row form and can be sent alone.
  const chips = options.chips
  const chipped = () => Boolean(chips?.querySelector('.ui-prompt-chip'))
  if (chips) form.append(chips)
  const ends = [options.end].flat().filter(Boolean)
  form.append(previews, text, node('div', 'rp-toolbar', add, ...(options.tools ?? []), access, ...(options.model === false || !model && !efforts.length ? [] : [picker]), ...ends, ...(options.dictate === false ? [] : [mic]), action), menu)
  if (options.rail?.length) {
    const rail = node('div', 'rp-rail', ...options.rail)
    rail.role = 'group'
    rail.ariaLabel = 'Composer utility bar'
    form.append(rail)
  }

  function accessibleNames() {
    access.ariaLabel = 'Change permissions'
    // The name says what the button shows.
    picker.ariaLabel = !efforts.length ? model : options.levelOnly || !model ? 'Effort ' + effort : model + ' ' + effort
  }
  function showEffort() {
    form.dataset.effort = effort
    form.toggleAttribute('data-top', efforts.length > 0 && at(effort) === efforts.length - 1)
  }
  // One row until the text needs a second line or files come. It stays open until the draft is empty again, so it never
  // changes back and forth at the edge. The controls keep their place in both forms; only the text moves.
  function place() {
    const { left, top, width } = text.getBoundingClientRect()
    return { left, width, top: top + (parseFloat(getComputedStyle(text).paddingTop) || 0) }
  }
  // Controls of the host at the end can leave the one row no room for the draft: less than it has without them at 360.
  function crowded(was) {
    if (!ends.length) return false
    form.toggleAttribute('data-row', true)
    size()
    const room = text.clientWidth
    form.toggleAttribute('data-row', was)
    size()
    return room > 0 && room < 144
  }
  // The first form the field takes on the page stands at once: only input or a later width slides to another.
  let stood = false
  function fit() {
    const empty = !text.value && !attached.length && !chipped()
    const was = form.hasAttribute('data-row')
    let row = empty || was && !attached.length && !chipped() && !text.value.includes('\n') &&
      text.scrollHeight <= text.clientHeight + 1
    if (row && crowded(was)) row = false
    if (row === was) return
    const from = place()
    form.toggleAttribute('data-row', row)
    size()
    const to = place()
    if (!stood || !from.width || !text.animate || matchMedia('(prefers-reduced-motion: reduce)').matches) return
    const slide = text.animate([{ transform: `translate(${from.left - to.left}px, ${from.top - to.top}px)` }, { transform: 'none' }], { duration: 160, easing: 'ease-out' })
    // On its way the wide field reaches past the box, and the page would scroll sideways for that moment.
    form.style.overflowX = 'clip'
    slide.onfinish = slide.oncancel = () => { form.style.overflowX = '' }
  }
  // One row has its height from the style sheet.
  const size = grows(text, form, () => form.hasAttribute('data-row'))
  function update() {
    accessibleNames()
    const empty = !text.value.trim() && !attached.length && !chipped()
    // Without a microphone there is no note to open: only a voice mode of the host talks then.
    const talk = Boolean((options.home || voice) && empty && (options.dictate !== false || voice?.onStart))
    // The host can hold Send back, as while no model is chosen. The button of a talk is not Send.
    send.disabled = talk ? Boolean(voice?.disabled) : empty || !canSend
    send.type = talk ? 'button' : 'submit'
    send.ariaLabel = send.title = talk ? voice?.label ?? 'Voice mode' : 'Send'
    send.onclick = talk ? () => voice?.onStart ? voice.onStart() : own ? own(send) : openMenu('dictation', send) : null
    if (talk !== !!waveform.parentNode) send.replaceChildren(talk ? waveform : arrow)
    if (!talk) send.removeAttribute('aria-expanded')
    showEffort()
    access.dataset.full = String(choices.find(({ label }) => label === approval)?.tone === 'warning')
    if (single) fit()
    size()
  }
  text.oninput = () => {
    stood = true
    update()
    suggest()
    options.onInput?.(text.value)
  }
  let tab = false
  // Letting go ends the press, and so does leaving the field: the key is then let go somewhere else.
  text.addEventListener('keyup', event => { if (event.key === 'Tab') tab = false })
  text.addEventListener('blur', () => { tab = false })
  text.onkeydown = event => {
    // The Tab that chose an entry stays one press until it is let go: its repeats do not leave the field. Any other Tab does.
    if (!event.repeat) tab = false
    else if (tab && event.key === 'Tab') return event.preventDefault()
    if (suggesting() && panelKey(event)) {
      tab = event.key === 'Tab'
      return
    }
    if (chips?.fieldKey?.(event)) return
    if (event.key === 'Enter' && !event.shiftKey && !event.isComposing) {
      event.preventDefault()
      // A key held down is one press: the one that chose an entry does not send as well.
      if (!event.repeat && !onStop && !send.disabled && send.type === 'submit') form.requestSubmit()
    }
  }
  form.onsubmit = event => {
    event.preventDefault()
    if (onStop || send.disabled || send.type !== 'submit' || !options.onSend) return
    options.onSend(text.value)
    text.value = ''
    if (attached.length) setFiles([])
    text.oninput()
    text.focus()
  }
  function setFiles(next) {
    attached = next
    drawFiles()
    update()
    options.onAction?.('attachments', [...attached])
  }
  function drawFiles() {
    previews.replaceChildren()
    attached.forEach((file, index) => {
      const tile = node('div', 'rp-preview', icon('file', 22), node('span', '', file.name))
      tile.title = file.name
      if (/^image\/(png|jpeg|gif|webp|avif)$/i.test(file.type)) {
        const image = node('img', '')
        image.alt = file.name
        const url = URL.createObjectURL(file)
        image.onload = image.onerror = () => URL.revokeObjectURL(url)
        image.src = url
        tile.append(image)
      }
      tile.append(button('Remove ' + file.name, () => {
        setFiles(attached.filter((_, i) => i !== index))
        text.focus()
      }, icon('close', 14)))
      previews.append(tile)
    })
  }
  function chooseFiles(folder = false) {
    if (!takesFiles) return
    menu.hidePopover()
    const input = node('input', '')
    input.type = 'file'
    input.multiple = true
    if (folder) input.setAttribute('webkitdirectory', '')
    input.onchange = () => {
      // The picker may still be open when files are switched off.
      if (!takesFiles) return
      setFiles([...attached, ...input.files])
      text.focus()
    }
    input.click()
  }
  form.ondragover = event => {
    if (!event.dataTransfer.types.includes('Files')) return
    event.preventDefault()
    if (!takesFiles) event.dataTransfer.dropEffect = 'none'
  }
  form.ondrop = form.onpaste = event => {
    if (!takesFiles) {
      // Left to the browser, a dropped file is opened: the page goes away and the draft with it.
      if (event.dataTransfer?.types.includes('Files')) event.preventDefault()
      return
    }
    const incoming = (event.dataTransfer ?? event.clipboardData).files
    if (incoming.length) {
      event.preventDefault()
      setFiles([...attached, ...incoming])
    }
  }
  // WebKit shows the focus ring for every focus that code sets, also after a click on the button that opened the menu:
  // until the first key it is left out.
  // Send and Stop take each other's place, often between the two clicks of a double click. The one that has just come
  // does not take a later click of a sequence that began on the other.
  let swapped = false
  form.addEventListener('click', event => {
    menu.toggleAttribute('data-pointer', event.detail > 0)
    if (!swapped || !(onStop ? stop : send).contains(event.target)) return
    if (event.detail < 2) return void (swapped = false)
    event.preventDefault()
    event.stopPropagation()
  }, true)
  form.addEventListener('keydown', event => { if (!['Shift', 'Control', 'Alt', 'Meta'].includes(event.key)) menu.removeAttribute('data-pointer') }, true)
  form.onkeydown = event => {
    if (takesFiles && (event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 'u') {
      event.preventDefault()
      chooseFiles()
    }
  }

  let trigger
  function position() {
    const kind = menu.dataset.kind
    const anchor = (kind === 'add' ? form : trigger).getBoundingClientRect()
    const gap = kind === 'add' || kind === 'approval' ? 4 : 8
    const above = anchor.top - gap - 8
    const below = innerHeight - anchor.bottom - gap - 8
    const width = Math.min(({ add: anchor.width, approval: 422, effort: options.modelLimit && 280 })[kind] || 254, innerWidth - 16)
    // The panel stands 1 px inside the outer edge of its trigger, the + menu on the edge of the composer.
    const left = kind === 'add' ? anchor.left : kind === 'approval' ? anchor.left + 1 : anchor.right - width - (kind === 'effort' && options.modelLimit ? .5 : 1)
    menu.style.width = width + 'px'
    // On whole device pixels: a composer in the middle of a pane can stand between two, and the text of the panel would blur.
    const pixel = globalThis.devicePixelRatio || 1, whole = n => Math.round(n * pixel) / pixel + 'px'
    menu.style.left = whole(Math.max(8, Math.min(left, innerWidth - width - 8)))
    // In the middle of a pane the panel opens over the empty half below.
    const lower = above < 320 && below > above || below >= 320 && Boolean(form.closest('[data-place=middle]'))
    menu.style.maxHeight = Math.min(320, lower ? below : above) + 'px'
    menu.style.bottom = lower ? 'auto' : whole(innerHeight - anchor.top + gap)
    menu.style.top = lower ? whole(anchor.bottom + gap) : 'auto'
  }
  const resize = new ResizeObserver(() => {
    if (menu.matches(':popover-open')) position()
  })
  menu.onbeforetoggle = event => {
    if (trigger !== text) trigger.ariaExpanded = String(event.newState === 'open')
    else if (event.newState !== 'open') {
      text.removeAttribute('aria-activedescendant')
      text.removeAttribute('aria-controls')
      sign = undefined
    }
    // A composer in the middle of a pane moves without a new size of its own, so what it stands in is watched too.
    if (event.newState === 'open') for (let at = form; at; at = at.parentElement) resize.observe(at)
    else resize.disconnect()
  }
  function openMenu(kind, source, found) {
    if (!found && menu.matches(':popover-open') && trigger === source && menu.dataset.kind === kind) return menu.hidePopover()
    if (trigger && trigger !== source && trigger !== text) trigger.ariaExpanded = 'false'
    trigger = source
    if (!found) sign = undefined
    menu.role = found ? 'listbox' : 'group'
    menu.dataset.kind = kind
    menu.toggleAttribute('data-attach', Boolean(found) && sign === '@')
    menu.ariaLabel = found ? 'Suggestions' : source.ariaLabel
    menu.replaceChildren()
    menu.removeAttribute('aria-describedby')
    if (kind === 'add') entries(found ?? options.add ?? files)
    if (kind === 'approval') approvalMenu()
    if (kind === 'effort') effortMenu()
    if (kind === 'models') modelMenu()
    if (!menu.matches(':popover-open')) mouse = undefined
    if (kind === 'dictation') menu.append(node('p', '', options.dictationNote ?? 'Use system dictation in the message field.'))
    position()
    if (!menu.matches(':popover-open')) menu.showPopover({ source })
    menu.scrollTop = 0
    if (found) return text.setAttribute('aria-controls', menu.id)
    source.ariaExpanded = 'true'
    // A locked slider takes no focus: what the host offers there comes first.
    const initial = menu.querySelector('.rp-limit :is(button, a[href]):not(:disabled)') ?? menu.querySelector('input:enabled, [aria-pressed="true"]') ?? menu.querySelector('button.rp-item')
    // With nothing to choose the menu itself takes it, so that its message is read. A click on its empty area does not.
    if (!initial) menu.tabIndex = -1
    ;(initial ?? menu).focus({ preventScroll: true })
    if (initial && initial.offsetTop + initial.offsetHeight > menu.clientHeight) {
      menu.scrollTop = initial.offsetTop + initial.offsetHeight - menu.clientHeight
    }
  }
  // Not when the window alone loses the focus: it comes back to the menu then.
  menu.addEventListener('blur', () => { if (document.activeElement !== menu) menu.removeAttribute('tabindex') })
  menu.onkeydown = event => {
    if (event.key === 'Escape') {
      event.preventDefault()
      event.stopPropagation()
      menu.hidePopover()
      trigger.focus()
      return
    }
    if (!event.target.classList.contains('rp-item')) return
    const items = [...menu.querySelectorAll('.rp-item')]
    const index = items.indexOf(event.target)
    const next = { ArrowDown: index + 1, ArrowUp: index - 1, Home: 0, End: items.length - 1 }[event.key]
    if (next == null) return
    event.preventDefault()
    items[(next + items.length) % items.length].focus()
  }
  function row(label, action, ...parts) {
    const item = button(label, action, ...parts)
    item.className = 'rp-item'
    item.removeAttribute('title')
    menu.append(item)
    return item
  }
  // The panel over the composer. The + button lists `add`; a typed sign lists its entries and the text keeps the focus.
  let sign, word = '', turn = 0, mouse
  const suggesting = () => sign && menu.matches(':popover-open') && menu.dataset.kind === 'add'
  function entries(items) {
    const list = node('div', 'rp-list')
    list.role = 'presentation'
    menu.append(list)
    let group
    for (const item of usable(items)) {
      if (item.group !== group) {
        group = item.group
        if (group) list.append(node('div', 'rp-heading', group))
      }
      if (item.note) {
        list.append(node('div', 'rp-note', item.label))
        continue
      }
      const glyph = item.glyph?.nodeType ? item.glyph : icon(item.glyph ?? 'box')
      if (item.color) glyph.style.color = item.color
      const entry = row(item.label, () => pick(item), glyph, node('span', 'rp-name', item.label))
      // Its texts name it, with the description and the shortcut.
      entry.removeAttribute('aria-label')
      list.append(entry)
      if (item.hint) entry.append(node('span', 'rp-hint', item.hint))
      if (item.detail) entry.append(node('span', 'rp-detail', item.detail))
      if (item.shortcut) entry.append(node('kbd', '', item.shortcut))
      if (item.items) entry.append(icon('chevronRight', 12))
      if (item.checked) entry.append(icon('check'))
      entry.disabled = Boolean(item.disabled)
      if (!sign) continue
      entry.role = 'option'
      entry.tabIndex = -1
      entry.id = menu.id + '-' + list.children.length
      entry.onpointerdown = event => event.preventDefault()
    }
  }
  function pick(item) {
    if (item.items) {
      menu.replaceChildren()
      entries(item.items)
      menu.ariaLabel = item.label
      position()
      return sign ? mark(0) : menu.querySelector('.rp-item:enabled')?.focus()
    }
    const typed = sign ? sign.length + word.length : 0
    menu.hidePopover()
    if (item.pick) {
      if (typed) replace(typed, '')
      return chooseFiles(item.pick === 'folder')
    }
    if (typed || item.insert) replace(typed, item.insert ?? '')
    text.focus()
    options.onAction?.('pick', item)
  }
  function replace(typed, words) {
    text.setRangeText(words, text.selectionStart - typed, text.selectionEnd, 'end')
    text.oninput()
  }
  async function suggest() {
    const now = ++turn
    const before = text.value.slice(0, text.selectionStart)
    const [, start, words] = before.match(/(?:^|\s)([^\s\p{L}\p{N}])(\S*)$/u) ?? []
    const source = Object.hasOwn(options.suggest ?? {}, start) && options.suggest[start]
    let found = !source ? [] : typeof source === 'function' ? source(words) : fitting(source, words)
    // Only a source that has to wait gives up the frame.
    if (typeof found.then === 'function') found = await found
    if (now !== turn) return
    found = usable(found)
    if (!found.length) {
      if (suggesting()) menu.hidePopover()
      return
    }
    sign = start
    word = words
    openMenu('add', text, found)
    // The commands open without a mark, until a word narrows them or an arrow moves. The other lists mark their first entry at once.
    if (start === '/' && !words) text.removeAttribute('aria-activedescendant')
    else mark(0)
  }
  function mark(index, scroll = true) {
    const rows = [...menu.querySelectorAll('.rp-item:enabled')]
    if (!rows.length) return text.removeAttribute('aria-activedescendant')
    const next = rows[(index + rows.length) % rows.length]
    menu.querySelector('[aria-selected=true]')?.removeAttribute('aria-selected')
    next.ariaSelected = 'true'
    text.setAttribute('aria-activedescendant', next.id)
    if (scroll) next.scrollIntoView({ block: 'nearest' })
  }
  // A mouse that moves marks the entry under it, so the list never shows two. A browser also sends the event when the list opens,
  // changes or scrolls under a mouse at rest: the first one, and one from the same place, only say where it is.
  menu.addEventListener('pointermove', event => {
    if (!suggesting() || event.pointerType === 'touch') return
    const from = mouse
    mouse = [event.clientX, event.clientY]
    if (!from || from[0] === mouse[0] && from[1] === mouse[1]) return
    const item = event.target.closest('.rp-item:enabled')
    if (item && item.ariaSelected !== 'true') mark([...menu.querySelectorAll('.rp-item:enabled')].indexOf(item), false)
  })
  function panelKey(event) {
    const rows = [...menu.querySelectorAll('.rp-item:enabled')]
    const index = rows.findIndex(item => item.ariaSelected === 'true')
    if (event.isComposing) return false
    if (event.key === 'ArrowDown') mark(index + 1)
    else if (event.key === 'ArrowUp') mark(index < 0 ? -1 : index - 1)
    else if (event.key === 'Escape') menu.hidePopover()
    else if ((event.key === 'Enter' && !event.shiftKey || event.key === 'Tab') && rows.length) {
      // Without a mark nothing is chosen, and nothing is sent. A key held down is one press: it does not choose in the list it opened.
      if (!event.repeat) rows[index]?.click()
    }
    else return false
    event.preventDefault()
    event.stopPropagation()
    return true
  }
  function option(label, hint, selected, action, tone) {
    const copy = node('span', '', label)
    if (hint) copy.append(node('small', '', hint))
    const item = row(label, action, copy)
    item.ariaPressed = String(selected)
    if (tone) item.dataset.tone = tone
    if (selected) item.append(icon('check'))
  }
  function approvalMenu() {
    const heading = node('div', 'rp-heading', options.approvalHeading ?? 'Approvals')
    if (options.approvalLink) heading.append(button(options.approvalLink.label, () => {
      menu.hidePopover()
      options.approvalLink.onSelect()
    }, options.approvalLink.label))
    menu.append(heading)
    for (const { label, hint, tone } of choices) option(label, hint, label === approval, () => {
      approval = accessText.textContent = label
      update()
      menu.hidePopover()
      text.focus()
      options.onAction?.('approval', approval)
    }, tone)
  }
  function modelMenu() {
    menu.append(node('div', 'rp-heading', 'Select model'))
    for (const { label, hint } of models) option(label, hint, label === model, () => {
      model = modelText.textContent = label
      accessibleNames()
      if (efforts.length) openMenu('effort', picker)
      else {
        menu.hidePopover()
        text.focus()
      }
      options.onAction?.('model', model)
    })
  }
  function effortMenu() {
    const title = node('span', 'rp-level', effort)
    const description = node('div', 'rp-caption')
    if (options.modelLimit) {
      const message = node('span', '', options.modelLimit.text)
      message.id = menu.id + '-limit'
      menu.setAttribute('aria-describedby', message.id)
      menu.append(node('div', 'rp-limit', message, node('div', '', ...(options.modelLimit.actions ?? []))))
    }
    const range = node('input', 'rp-range')
    range.type = 'range'
    range.ariaLabel = 'Effort'
    range.min = '0'
    range.max = String(efforts.length - 1)
    range.style.setProperty('--rp-steps', Math.max(1, efforts.length - 1))
    function select(index, notify = true) {
      range.value = String(index)
      range.style.setProperty('--rp-at', index / Math.max(1, efforts.length - 1))
      range.ariaValueText = title.textContent = levelText.textContent = effort = efforts[index].label
      showEffort()
      description.textContent = efforts[index].hint ?? ''
      accessibleNames()
      if (notify) options.onAction?.('effort', effort)
    }
    range.oninput = () => select(range.valueAsNumber)
    select(at(effort), false)
    const head = node('div', 'rp-level-head', title, button('Reset effort', () => select(at(initialEffort)), icon('reset', 15)))
    if (fast != null) {
      const speed = button('Fast', () => {
        speed.ariaPressed = String(fast = !fast)
        options.onAction?.('fast', fast)
      }, icon('lightning', 15))
      speed.ariaPressed = String(fast)
      head.prepend(speed)
    }
    menu.append(head, ...(models.length > 1 ? [button('Select model', () => openMenu('models', picker), model, icon('chevronRight', 10))] : []), description, range)
    if (options.modelLimit) {
      // The slider shows where it stands and cannot move. Its lock stands on the thumb.
      range.disabled = true
      range.setAttribute('aria-describedby', menu.id + '-limit')
      const lock = node('div', 'rp-range-lock')
      range.replaceWith(lock)
      lock.style.setProperty('--rp-at', range.style.getPropertyValue('--rp-at'))
      lock.append(range, icon('lock', 18))
      head.lastElementChild.disabled = true
    }
  }
  // A reply starts and ends while the draft is written: only the button changes, in its place.
  function setReply(next) {
    const from = onStop ? stop : send
    const to = setStop(next)
    if (from === to) return
    const active = from.getRootNode().activeElement
    // The note of the voice button leaves with its button.
    const noted = trigger === from && menu.matches(':popover-open')
    const focused = active === from || noted && menu.contains(active)
    if (noted) menu.hidePopover()
    from.replaceWith(to)
    swapped = true
    if (!focused) return
    // A Send with nothing to send takes no focus: the draft does.
    ;(to.disabled ? text : to).focus({ preventScroll: true })
  }
  // The model can change under a draft, and with it what the message can carry. Files already attached stay.
  function setTakesFiles(next) {
    if (next === takesFiles) return
    const active = add.getRootNode().activeElement
    takesFiles = next
    showAdd()
    // The + gives or takes room in the one row.
    if (single) fit()
    // An open list closes at once, for it is no longer true, and typed words are asked anew: a source can be slow.
    const listed = menu.matches(':popover-open') && menu.dataset.kind === 'add'
    if (listed && sign) {
      menu.hidePopover()
      return void suggest()
    }
    const inside = listed && (active === add || menu.contains(active))
    if (listed) menu.hidePopover()
    if (inside || active === add && add.hidden) (add.hidden ? text : add).focus({ preventScroll: true })
  }
  function setCanSend(next) {
    if (next === canSend) return
    const focused = send.getRootNode().activeElement === send
    canSend = next
    update()
    // A button that goes off would drop the focus: the draft takes it.
    if (focused && send.disabled) text.focus({ preventScroll: true })
  }
  form.update = next => {
    if (!next) return
    if (next.files !== undefined) setTakesFiles(next.files !== false)
    if (next.canSend !== undefined) setCanSend(next.canSend !== false)
    if ('onStop' in next) setReply(next.onStop)
  }
  drawFiles()
  update()
  if (chips) new MutationObserver(update).observe(chips, { childList: true })
  // A width that no longer holds the text, and the first layout of a given draft.
  // In the next frame: the other form has another size, and one set while the observer reports is a change it cannot deliver,
  // which the engine reports as an error of the page.
  if (single) new ResizeObserver(() => requestAnimationFrame(() => {
    fit()
    stood ||= text.clientWidth > 0
  })).observe(text)
  return form
}
