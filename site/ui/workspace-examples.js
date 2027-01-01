import { fieldExample } from './agent-field-example.js'
import * as ui from './lib/index.js'
import * as prompts from './prompt-data.js'
import { popover } from './lib/components.js'
import { workbench } from './workbench.js'

function el(tag, className, ...children) {
  const result = document.createElement(tag)
  result.className = className
  result.append(...children)
  return result
}
const stack = (...items) => el('div', 'gx-stack', ...items)
const line = (...items) => el('div', 'gx-row', ...items)
const caption = text => el('small', '', text)
const status = () => el('output', 'gx-result')
const link = (title, id, glyph) => {
  const a = el('a', 'gx-link', ui.icon(glyph), title, ui.icon('chevronRight', 14))
  a.href = '#' + id
  return a
}

function prompt(kind) {
  const out = status()
  const box = ui.promptBox({
    ...prompts,
    home: kind === 'compact', compact: kind === 'compact',
    value: kind === 'draft' ? 'Review the updated controls.\nCheck the narrow layout and keyboard navigation.' : '',
    attachments: kind === 'draft' ? [new File(['Layout'], 'Review.md'), new File(['{}'], 'Themes.json')] : [],
    onAction(key, value) {
      out.textContent = key === 'attachments' ? value.length + ' files in this draft' : value.label ?? value
    },
    // Show the result after the composer has cleared its file list.
    onSend: text => queueMicrotask(() => {
      out.textContent = text ? 'Local draft · ' + text : 'Cleared attachments'
    })
  })
  const action = {
    add: ['Open Add menu', '.rp-add', 'plus'],
    approval: ['Choose approval mode', '.rp-access', 'shield'],
    model: ['Choose model', '.rp-picker', 'cpu'],
    effort: ['Adjust effort', '.rp-picker', 'sliders']
  }[kind]
  const root = stack(box, out)
  if (action) root.prepend(line(ui.button(action[0], {
    glyph: action[2], tone: 'outline', onPress() {
      if (box.querySelector(':popover-open')) box.querySelector(':popover-open').hidePopover()
      box.querySelector(action[1]).click()
      if (kind === 'model') box.querySelector('[aria-label="Select model"]').click()
    }
  })))
  return root
}

let questionId = 0

// The host keeps the draft and decides which view to show after a reply.
export function questionCard({ question, value = '', onInput, onSubmit, onSkip }) {
  const prompt = el('div', 'ws-question-text', question)
  prompt.id = 'ws-question-' + (++questionId)
  const symbol = ui.icon('message')
  symbol.querySelector('path').setAttribute('d',
    'M5.5 18.5A9 8.5 0 1 1 9 20l-5 .7ZM10 9.5a2.2 2.2 0 1 1 3.2 2L12 12.3v1M12 16h.01')
  const heading = el('div', 'ws-question-head', el('span', '', symbol, 'Question'),
    ui.iconButton('Dismiss question', 'close', () => onSkip?.('dismiss')))
  const send = ui.button('Send', { tone: 'solid', disabled: !value.trim() })
  send.type = 'submit'
  const input = ui.field('Reply', { value, placeholder: 'Reply…', onInput(raw) {
    send.disabled = !raw.trim()
    onInput?.(raw)
  } })
  input.setAttribute('aria-describedby', prompt.id)
  const pencil = ui.icon('edit')
  pencil.querySelector('path').setAttribute('d',
    'M4 20l1-5L16 4a2.8 2.8 0 0 1 4 4L9 19ZM14 6l4 4')
  const reply = el('label', 'ws-question-field', pencil, input)
  const help = popover(ui.iconButton('Reply dictation help', 'mic'), 'Dictation',
    el('p', '', 'Focus the reply field and start dictation on your device. This preview does not record audio.'))
  const skip = ui.button('Skip', { tone: 'outline', onPress: () => onSkip?.('skip') })
  const form = el('form', 'gx-reply', reply, help, skip, send)
  form.onsubmit = event => {
    event.preventDefault()
    const answer = input.value.trim()
    if (answer) onSubmit?.(answer)
  }
  const card = el('section', 'ws-question', heading, prompt, form)
  card.setAttribute('aria-label', 'Question')
  card.addEventListener('keydown', event => {
    if (event.key !== 'Escape' || event.isComposing || card.querySelector(':popover-open')) return
    event.preventDefault()
    event.stopPropagation()
    onSkip?.('dismiss')
  })
  return card
}

function question() {
  const root = stack()
  function draw() {
    function finish(value) {
      const again = ui.button('Ask again', { onPress: () => { draw(); root.querySelector('.gx-reply input').focus() } })
      root.replaceChildren(ui.message(value, 'user'), line(again))
      again.focus()
    }
    const card = questionCard({
      question: 'Which views should be included in the review? I can compare the layout of the file browser, the side panel and the new tab in both light and dark themes. I can also check how the toolbar and the reply field adapt when the window gets narrower. Where should I start?',
      onSubmit: finish,
      onSkip: reason => finish(reason === 'dismiss' ? 'Dismissed' : 'Skipped')
    })
    root.replaceChildren(card, ui.promptBox({ ...prompts, placeholder: 'Continue the conversation', onSend: text => finish(text || 'Sent attachments') }))
  }
  draw()
  return root
}

function summary() {
  return popover(ui.button('Summary', { glyph:'list' }), 'Summary',
    stack(caption('Outputs'), link('Create an output', 154, 'file'),
      caption('Side chats'), link('Layout review', 155, 'message'),
      caption('Subagents'), link('Activity',65,'activity'),
      caption('Sources'), link('Project files',151,'folderOpen')))
}

function profile() {
  const out = status()
  const themes = ['System','Light','Dark']
  const name = ui.field('Display name',{value:'Demo account'})
  const form = ui.dialog('Profile',line('Display name', name))
  const account = popover(ui.button('Demo account', {glyph:'user'}), 'Personal account',
    stack(ui.button('Profile',{glyph:'user', tone:'ghost',onPress:()=>form.showModal()}),
      ui.button('Settings',{glyph:'settings',tone:'ghost',onPress:()=>{ location.hash='76' }}),
      caption('Sample preference'), ui.select('Appearance',themes.map(label=>({label,value:label})), 'System', v=>{out.textContent='Selected · '+v})))
  form.onclose = () => { out.textContent = name.value.trim() || 'Demo account' }
  const row = line(account), demo = stack(row, out, form)
  demo.classList.add('gx-account')
  const trigger = account.querySelector('button'), card = account.querySelector('.rs-card')
  const field = card.querySelector('select'), list = card.querySelector('.r-options')

  // Top-layer popovers don't size the grid. Reserve their measured height in
  // the trigger row so the output and Related examples always follow both.
  function place() {
    if (!card.matches(':popover-open')) return
    const rect = trigger.getBoundingClientRect()
    card.style.maxWidth = row.clientWidth + 'px'
    card.style.left = rect.left + (rect.width - card.offsetWidth) / 2 + 'px'
    card.style.top = rect.bottom + 4 + 'px'
    let bottom = card.getBoundingClientRect().bottom
    if (list?.matches(':popover-open')) {
      const control = field.getBoundingClientRect()
      list.style.setProperty('--gx-options-top', bottom + 4 + 'px')
      list.style.setProperty('--gx-options-left', control.left + 'px')
      list.style.setProperty('--gx-options-width', control.width + 'px')
      bottom = Math.max(bottom, list.getBoundingClientRect().bottom)
    }
    row.style.paddingBottom = Math.ceil(bottom - rect.bottom) + 'px'
  }
  function reveal() {
    place()
    row.scrollIntoView({ block: row.getBoundingClientRect().bottom > innerHeight ? 'end' : 'nearest' })
    place()
  }
  list?.addEventListener('toggle', e => e.newState === 'open' ? reveal() : place())
  card.addEventListener('toggle', () => {
    if (!card.matches(':popover-open')) return
    const events = new AbortController()
    const observer = new ResizeObserver(() => {
      if (card.isConnected) place()
      else stop()
    })
    function stop() {
      observer.disconnect()
      events.abort()
      row.style.paddingBottom = ''
    }
    card.addEventListener('beforetoggle', stop, { once:true, signal:events.signal })
    window.addEventListener('resize', place, { signal:events.signal })
    document.addEventListener('scroll', place, { capture:true, signal:events.signal })
    for (const item of [row, card, list]) if (item) observer.observe(item)
    reveal()
  })
  return demo
}

function pane(tab, diff = false) {
  const out = status(), wrap = stack(), shell = el('div','gx-workbench')
  const state = { tab, diff }
  let expanded = false
  function draw() {
    shell.classList.toggle('gx-expanded', expanded)
    shell.replaceChildren(workbench({
      state, expanded,
      close() {
        const reopen = ui.button('Reopen panel', { glyph:'panelRight', onPress:draw })
        shell.replaceChildren(reopen)
        reopen.focus()
      },
      expand() { expanded = !expanded; draw() },
      notify(text) { out.textContent = text },
      async copy(text) {
        try { await navigator.clipboard.writeText(text); out.textContent = 'Copied' }
        catch { out.textContent = 'Clipboard unavailable' }
      }
    }))
    // The demo mounts after draw. Only scroll the code, never the explorer.
    if (state.diff) queueMicrotask(() => {
      const code = shell.querySelector('.wb-code')
      if (code?.querySelector('.wb-changed')) code.scrollTop = code.scrollHeight
    })
  }
  draw()
  wrap.append(shell, out)
  return wrap
}

function conversation() {
  const thread = stack(ui.message('Review the selected files.', 'user'), ui.message('I found two pending changes.'))
  const draft = ui.composer({onSend:text=>{
    thread.append(ui.message(text,'user'), ui.message('Added to the local review.'))
  }})
  const activity = stack()
  function run(active) {
    const toggle = ui.button(active?'Stop':'Retry', {glyph:active?'stop':'refresh', onPress:()=>{run(!active); activity.querySelector('button').focus()}})
    activity.replaceChildren(line(active?ui.statusPill('Working','active'):ui.statusPill('Paused','neutral'),toggle))
  }
  run(true)
  return stack(thread, activity, draft)
}

export const workspaceDemos = {
  agentField: fieldExample,
  addMenu:()=>prompt('add'), accessMenu:()=>prompt('approval'), modelMenu:()=>prompt('model'),
  effortMenu:()=>prompt('effort'), compactPrompt:()=>prompt('compact'), draft:()=>prompt('draft'),
  question, summary, profile, launch:()=>pane('New tab'), files:()=>pane('Files'),
  changes:()=>pane('Files',true), terminal:()=>pane('Terminal'), page:()=>pane('Page'),
  sideChat:()=>pane('Side chat'), slides:()=>pane('Slides'), conversation
}
