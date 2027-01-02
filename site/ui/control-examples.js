import * as ui from './lib/index.js'
import { spinner } from './lib/spinner.js'
import { buttonGroup, changeTotals, contextMenu, pathGroup, popover, tooltip } from './lib/components.js'

function node(tag, style, ...items) {
  const n = document.createElement(tag)
  n.className = 'ce-' + style
  n.append(...items)
  return n
}
const box = (style, ...items) => node('div', style, ...items)
const demo = (...items) => box('demo', ...items)
const row = (...items) => box('row', ...items)
const field = (name, input) => node('label', 'field', name, input)
const caption = text => node('span', 'caption', text)
const result = text => node('output', 'result', text)
const button = (label, onPress, tone = 'neutral', glyph) => ui.button(label, { onPress, tone, glyph })
const options = names => names.map(label => ({ label, value:label }))
function finish(trigger) {
  trigger.popoverTargetElement.hidePopover()
  trigger.focus()
}
function buttonTones() {
  const out = result('Select a button to inspect its tone.')
  const tones = ['neutral','primary','solid','outline','ghost','danger']
  return demo(box('tiles', ...tones.map(tone => {
    const label = tone[0].toUpperCase() + tone.slice(1)
    return button(label, () => { out.textContent = label + ' button selected' }, tone)
  })), out)
}
function buttonSizes() {
  const out = result('Choose a size to measure the rendered button.')
  const samples = ['small','normal','large'].map(size => {
    const label = size[0].toUpperCase() + size.slice(1)
    const sample = ui.button(label, { size, tone:'solid', onPress() {
      const { width, height } = sample.getBoundingClientRect()
      out.textContent = label + ' · ' + Math.round(width) + ' × ' + Math.round(height) + ' px'
    } })
    return sample
  })
  return demo(box('center', ...samples), out)
}
function buttonStates() {
  const out = result('Pin the note or change the save state.')
  const pin = button('Pin', () => {
    pin.ariaPressed = String(pin.ariaPressed !== 'true')
    out.textContent = pin.ariaPressed === 'true' ? 'Note pinned' : 'Note unpinned'
  }, 'ghost', 'pin')
  pin.ariaPressed = 'true'
  const save = button('Save', () => { out.textContent = 'Draft saved in this preview' }, 'primary', 'check')
  const modes = ui.segmented('Save state', options(['Ready','Disabled','Busy']), 'Disabled', apply)
  function apply(mode) {
    const busy = mode === 'Busy'
    save.disabled = mode !== 'Ready'
    save.setAttribute('aria-busy', String(busy))
    save.firstChild?.dispose?.()
    save.replaceChildren(busy ? spinner({ label: 'Saving', size: 16 }) : ui.icon('check'), busy ? 'Saving…' : 'Save')
    out.textContent = 'Save button · ' + mode.toLowerCase()
  }
  save.disabled = true
  return demo(row(pin,save), modes, out)
}
function buttonIcons() {
  const out = result('Page 1 of 3')
  let page = 1
  const back = ui.iconButton('Previous page', 'chevronLeft', () => go(-1))
  const next = ui.iconButton('Next page', 'chevronRight', () => go(1))
  function go(delta) {
    page += delta
    back.disabled = page === 1
    next.disabled = page === 3
    out.textContent = 'Page ' + page + ' of 3'
  }
  go(0)
  const create = button('First page', () => go(1 - page), 'outline', 'undo')
  const open = button('Open', () => { out.textContent = 'Opened page ' + page }, 'primary')
  open.append(ui.icon('arrowRight'))
  const more = ui.menu(ui.iconButton('Page actions','more'),options(['Bookmark','Show title']), choice => {
    out.textContent = choice === 'Bookmark' ? 'Page ' + page + ' bookmarked' : 'Sample title · Page ' + page
  })
  const say = text => () => { out.textContent = text }
  const apps = ui.menu(ui.iconButton('Other apps', 'chevronDown'), options(['Text editor','Terminal']), choice => say('Opened in ' + choice.toLowerCase())())
  const file = buttonGroup('Open the file', [ui.button('Open', { tone:'ghost', glyph:'external', onPress:say('Opened in the default app') }), apps], { joined:true })
  const turn = ui.button('Last turn', { tone:'ghost', after:'chevronDown', onPress:say('Asked which changes to show') })
  const review = [buttonGroup('Changes shown', [turn, changeTotals(12, 4, '12 lines added, 4 removed')], { joined:true }), buttonGroup('Changes', [ui.iconButton('Options', 'more', say('Asked for options')), ui.iconButton('Find a file', 'fileSearch', say('Asked for a file'))], { joined:true })]
  const find = ui.iconButton('Search in the file', 'search', say('Search opened'), { tone:'capsule' })
  return demo(caption('Leading and trailing icons'),row(create,open),caption('Icon buttons'),buttonGroup('Pages',[back,next,more]),caption('Over a file: a path, buttons joined in a capsule, and one alone'),row(pathGroup('File path',['notes','plans','spring.md'].map(step => ui.button(step, { tone:'ghost', onPress:say('Opened ' + step) }))),file,find),caption('Over changes: a choice with its totals, and equal buttons'),row(...review),out)
}
function inputStates() {
  const name = ui.field('Empty', { placeholder:'Project name' })
  const fixed = ui.field('Read only', { value:'Studio' })
  fixed.readOnly = true
  const archived = ui.field('Disabled', { value:'Previous drafts' })
  archived.disabled = true
  const slug = ui.field('Short name', { value:'d', onInput:validate })
  slug.minLength = 3
  slug.required = true
  const message = result('')
  message.id = 'ce-help-' + crypto.randomUUID()
  slug.setAttribute('aria-describedby', message.id)
  function validate() {
    const valid = slug.value.trim().length >= 3
    slug.setAttribute('aria-invalid', String(!valid))
    message.textContent = valid ? 'Short name accepted' : 'Use at least three characters.'
    message.dataset.invalid = String(!valid)
  }
  validate()
  return demo(field('Empty',name),field('Read only',fixed),field('Disabled',archived),field('Short name',slug),message)
}
function inputTypes() {
  const sample = (label, type, value) => {
    const input = ui.field(label, { value })
    input.type = type
    input.autocomplete = 'off'
    return field(label,input)
  }
  const masked = ui.maskedField('Sample key')
  masked.value = 'example'
  const reveal = ui.iconButton('Show sample key', 'eye', () => {
    masked.type = masked.type === 'password' ? 'text' : 'password'
    reveal.ariaPressed = String(masked.type === 'text')
  })
  reveal.ariaPressed = 'false'
  return demo(box('pairs',
    sample('Email','email','studio@example.test'), sample('URL','url','https://example.test'),
    sample('Phone','tel','+1 202 555 0147'),field('Count',ui.numberField('Count',{min:0,max:99,value:4}))),
    box('field',caption('Masked sample'),box('attached',masked,reveal)),
    caption('Use fictional values. These fields stay in the preview.'))
}
function inputActions() {
  const out = result('')
  const search = ui.field('Filter notes',{search:true,placeholder:'Filter notes',onInput:filter})
  const clear = ui.iconButton('Clear filter','close',()=>{
    search.value = ''
    filter('')
    search.focus()
  })
  function filter(text) {
    clear.disabled = !text
    const matches = ['Planning','Weekly review','Release notes'].filter(s=>s.toLowerCase().includes(text.trim().toLowerCase()))
    out.textContent = matches.join(' · ') || 'No matching notes'
  }
  filter('')
  const amount = ui.field('Reminder delay',{value:'15'})
  amount.type = 'number'
  amount.min = '1'
  amount.max = '120'
  amount.required = true
  const apply = button('Apply',null,'primary')
  apply.type = 'submit'
  const form = node('form','attached',amount,caption('min'),apply)
  form.onsubmit = event => {
    event.preventDefault()
    out.textContent = 'Preview delay · ' + amount.value + ' min'
  }
  return demo(caption('Search and clear'),box('attached',ui.icon('search'),search,clear),
    caption('Unit and action'),form,out)
}
function textVariants() {
  const out = result('')
  const note = ui.textEditor('Notes','Review the draft.',update)
  note.maxLength = 120
  function update(value) { out.textContent = value.length + ' / 120 characters' }
  update(note.value)
  const variants = ['default','form','control'].map(variant=>{
    const label = variant[0].toUpperCase()+variant.slice(1)
    return field(label,ui.field(label,{variant,placeholder:'Project name'}))
  })
  const modes = ui.segmented('Editor mode',options(['Editable','Read only','Disabled']),'Editable',mode=>{
    note.readOnly = mode === 'Read only'
    note.disabled = mode === 'Disabled'
    out.textContent = mode + ' · ' + note.value.length + ' / 120 characters'
  })
  return demo(modes,field('Notes',note),out, ...variants)
}
function menuPopovers() {
  const out = result('Sorted by name')
  const menu = ui.menu(button('Sort by',null,'outline','chevronDown'),[
    ...options(['Name','Modified','Size']), {label:'Owner',value:'Owner',disabled:true}
  ], value=>{ out.textContent = 'Sorted by ' + value.toLowerCase() })
  const notes = contextMenu(button('Note actions',null,'neutral','more'),[
    {label:'Pin note',value:'Note pinned',glyph:'pin'}, {label:'Duplicate',value:'Copy created',glyph:'copy'}
  ], value=>{ out.textContent = value })
  const info = tooltip(ui.iconButton('About sorting','info',()=>{
    out.textContent = 'Sorting changes only this preview.'
  }), 'Choose a sort order for your notes')
  return demo(caption('Menu, context menu and tooltip'),row(menu,notes,info),out)
}
function formPopover() {
  let saved = 'Release notes'
  const out = result(saved)
  const trigger = button('Rename note',null,'outline','edit')
  const name = ui.field('Note title',{value:saved,onInput: text=>{ save.disabled = !text.trim() }})
  name.required = true
  name.maxLength = 64
  const save = button('Save',null,'primary')
  save.type = 'submit'
  const cancel = button('Cancel',()=>finish(trigger),'ghost')
  const form = node('form','form',field('Note title',name),box('actions',cancel,save))
  form.onsubmit = event => {
    event.preventDefault()
    if (!name.value.trim()) return
    saved = out.textContent = name.value.trim()
    finish(trigger)
  }
  const editor = popover(trigger,'Rename note',form)
  const panel = editor.querySelector('[popover]')
  // Filled before it opens: toggle comes a moment later and would wipe what a fast hand has typed by then.
  panel.addEventListener('beforetoggle', event=>{
    if (event.newState !== 'open') return
    name.value = saved
    save.disabled = false
  })
  // The popover gives its focus to what asks for it, as it opens: the first letter typed replaces its text.
  name.dataset.autofocus = ''
  return demo(box('center',editor),out)
}
function nestedMenu() {
  const out = result('Release notes · Inbox')
  const trigger = button('Organize note',null,'outline','folder')
  const folders = button('Move to', null, 'ghost','folderOpen')
  folders.append(ui.icon('chevronRight',14))
  const submenu = ui.menu(folders,options(['Inbox','Design','Engineering']),folder=>{
    out.textContent = 'Release notes · ' + folder
    finish(trigger)
  })
  const child = submenu.querySelector('[popover]')
  folders.onkeydown = event=>{
    if (event.key !== 'ArrowRight' || child.matches(':popover-open')) return
    event.preventDefault()
    folders.click()
  }
  child.addEventListener('keydown',event=>{
    if (!['ArrowLeft','Escape'].includes(event.key)) return
    event.preventDefault()
    event.stopPropagation()
    finish(folders)
  })
  const pin = button('Pin note',()=>{
    out.textContent = 'Release notes pinned'
    finish(trigger)
  },'ghost','pin')
  const outer = popover(trigger,'Note actions',box('branches',submenu,pin))
  return demo(box('center',outer),out)
}
function confirmPopover() {
  const out = result('Draft in workspace')
  const trigger = button('Archive draft',null,'outline','archive')
  const restore = button('Restore draft',()=>{
    out.textContent = 'Draft restored'
    restore.hidden = true
    control.hidden = false
    trigger.focus()
  },'neutral','undo')
  restore.hidden = true
  const submit = button('Archive',()=>{
    finish(trigger)
    out.textContent = 'Draft archived in this preview'
    control.hidden = true
    restore.hidden = false
    restore.focus()
  },'danger')
  const control = popover(trigger,'Archive draft?',box('form',caption('You can restore this sample draft.'),
    box('actions',button('Cancel',()=>finish(trigger),'ghost'),submit)))
  return demo(box('center',control,restore),out)
}

export const controlDemos = {
  buttonTones, buttonSizes, buttonStates, buttonIcons,
  inputStates, inputTypes, inputActions, textVariants,
  menuPopovers, formPopover, nestedMenu, confirmPopover
}
