import { accordion, carousel, contextMenu, drawer, popover, tooltip, pagination, treeView, toast, announcement } from './lib/components.js'
import * as ui from './lib/index.js'
function el(tag, className, ...children) {
  const node = document.createElement(tag)
  node.className = className
  node.append(...children.filter(child => child != null))
  return node
}
const div = (classes, ...children) => el('div', classes, ...children)
function label(node, text) {
  node.setAttribute('aria-label', text)
  return node
}
function control(text, glyph, click, only = false) {
  const node = el('button', only ? 'rs-btn rs-icon' : 'rs-btn', glyph && ui.icon(glyph), only ? null : text)
  node.type = 'button'
  if (only) label(node, text)
  if (click) node.addEventListener('click', click)
  return node
}

function stack(...parts) { return div('rs-root rs-stack', ...parts) }
function status(text) {
  const node = div('rs-status', text)
  node.setAttribute('role', 'status')
  return node
}
function check(text, checked) {
  const input = el('input', '')
  input.type = 'checkbox'
  input.checked = checked
  return el('label', 'rs-check', input, text)
}

export const surfaceDemos = {
  accordion: () => accordion([
    { label: 'Workspace', expanded: true, content: 'Choose a project to keep its files and conversations together.' },
    { label: 'Side panel', content: 'Open a page beside the conversation to take notes as you work.' },
    { label: 'Keyboard shortcuts', content: 'Press ⌘ K to find a file or run a command.' }
  ], { label: 'Workspace help' }),

  carousel: () => carousel([
    { label: 'Start a conversation', content: 'Choose a project and ask a question about its files.' },
    { label: 'See the changes', content: 'Review the edited lines in the side panel before applying them.' },
    { label: 'Save a summary', content: 'Add the decisions and next steps to a page for your team.' }
  ], { label: 'Project workflow' }),

  context: () => {
    const result = status('Right-click or press ⇧ F10')
    return stack(contextMenu(control('Project notes', 'file'), [
      { label: 'Pin to top', glyph: 'pin', value: 'Notes pinned' },
      { label: 'Duplicate', glyph: 'copy', value: 'Copy created' },
      { label: 'Archive', glyph: 'archive', value: 'Notes archived' }
    ], value => { result.textContent = value }), result)
  },

  drawer: () => drawer(control('Panel settings', 'panelRight'), 'Panel settings',
    div('rs-settings', check('Show file icons', true), check('Wrap long lines', true), check('Show line numbers', false))),

  popover: () => popover(control('View options', 'sliders'), 'Show in sidebar',
    div('rs-settings', check('Pinned chats', true), check('Recent files', false))),

  tooltip: () => {
    const trigger = control('Pin current tab', 'pin', null, true)
    trigger.setAttribute('aria-pressed', 'false')
    trigger.onclick = () => trigger.setAttribute('aria-pressed', String(trigger.getAttribute('aria-pressed') !== 'true'))
    return tooltip(trigger, 'Keep this tab at the top')
  },

  pagination: () => {
    const title = status('Page 1 of 20')
    const pages = pagination({ total: 20, onChange: page => { title.textContent = 'Page ' + page + ' of 20'; short.update({ page }) } })
    // The same pages in words, for a narrow place. Both follow each other through update().
    const short = pagination({ total: 20, compact: true, label: 'Pages, compact', onChange: page => { title.textContent = 'Page ' + page + ' of 20'; pages.update({ page }) } })
    return stack(pages, short, title)
  },

  tree: () => {
    const result = status('Select a file or folder')
    const tree = treeView([
      { label: 'Workspace', value: 'Workspace', expanded: true, children: [
        { label: 'Notes', value: 'Notes', expanded: true, children: [
          { label: 'Overview.md', value: 'Notes / Overview.md' },
          { label: 'Decisions.md', value: 'Notes / Decisions.md' }
        ] },
        { label: 'Preview.css', value: 'Preview.css', glyph: 'fileCode' }
      ] }
    ], { label: 'Project files', onSelect: value => { result.textContent = value } })
    return stack(tree, result)
  },

  toast: () => {
    const result = status('Ready to save')
    const note = toast('Snapshot saved', { action: { label: 'Undo', run: () => { result.textContent = 'Save undone' } } })
    const trigger = control('Save snapshot', 'download', () => {
      if (note.matches(':popover-open')) note.hidePopover()
      result.textContent = 'Snapshot saved'
      note.showPopover({ source: trigger })
    })
    return stack(trigger, result, note)
  },

  announcement: () => {
    const restore = control('Restore announcement', 'undo', () => {
      restore.hidden = true
      banner.hidden = false
      banner.querySelector('button').focus()
    })
    restore.hidden = true
    const banner = announcement('A new workspace layout is available.', {
      onDismiss: () => { restore.hidden = false; restore.focus() }
    })
    return stack(banner, restore)
  }
}
