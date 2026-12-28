// Directory: a page of things to browse and open, such as plugins, skills or templates. Its page frame, the head
// of one entry, a titled section, the list of entries and a strip of example prompts. One definition each on
// core.js, so the DOM factory and the React component are the same markup. Styles are in directory.css.
import { dom } from './core.js'
import { glyph } from './glyph.js'
import { cls, rootRef } from './spinner.js'

const list = content => content == null || content === false || content === '' ? [] : Array.isArray(content) ? content : [content]
const slot = (h, key, className, content, tag = 'div') => list(content).length ? h(tag, { key, className }, ...list(content)) : null
// The picture of an entry is decoration: the name beside it says what it is.
const tile = (h, picture) => picture == null ? null : h('span', { key: 'picture', className: 'ui-dir-tile', 'aria-hidden': 'true' }, picture)
const text = (h, tag, title, hint, level) => h(tag, { key: 'text', className: 'ui-dir-text' },
  h(level ? 'h' + level : 'span', { key: 'title', className: 'ui-dir-name' }, title),
  slot(h, 'hint', 'ui-dir-hint', hint, level ? 'p' : 'span'))

const head = (p, h, root) => h('header', { ...root, className: root ? cls('ui-dir-head', p) : 'ui-dir-head', 'data-picture': p.picture == null ? undefined : '', 'data-size': p.size },
  tile(h, p.picture), text(h, 'div', p.title, p.hint, p.level || 2), slot(h, 'tools', 'ui-dir-tools', p.actions))

function headView(p, h, self) {
  return head(p, h, { ref: rootRef(p, self), id: p.id })
}

function pageView(p, h, self) {
  const bar = list(p.tabs).length || list(p.tools).length
  return h('div', {
    ref: rootRef(p, self), id: p.id, className: cls('ui-dir-page', p), 'data-component': 'DirectoryPage', 'data-width': p.width, 'data-apart': p.apart,
    tabIndex: 0, role: 'region', 'aria-label': p.label || (typeof p.title === 'string' ? p.title : undefined),
  }, h('div', { key: 'column', className: 'ui-dir-column' },
    list(p.title).length ? head({ ...p, size: p.picture == null ? 'page' : undefined, key: 'head' }, h, { key: 'head' }) : null,
    bar ? h('div', { key: 'bar', className: 'ui-dir-bar' }, ...list(p.tabs), slot(h, 'tools', 'ui-dir-tools', p.tools)) : null,
    ...list(p.content)))
}

function sectionView(p, h, self) {
  const link = p.href != null, press = link || !!p.onPress
  const title = press ? h(link ? 'a' : 'button', { key: 'open', className: 'ui-dir-open', tabIndex: 0, href: p.href, type: link ? undefined : 'button', onClick: p.onPress },
    p.title, glyph(h, 'chevronRight', 16)) : p.title
  return h('section', { ref: rootRef(p, self), id: p.id, className: cls('ui-dir-section', p), 'data-component': 'DirectorySection', 'data-rule': p.rule ? '' : undefined, 'data-spacing': p.spacing, 'aria-label': list(p.title).length ? undefined : p.label },
    list(p.title).length ? h('h' + p.level, { key: 'title', className: 'ui-dir-section-title' }, title,
      p.count == null ? null : h('span', { key: 'count', className: 'ui-dir-count' }, p.count)) : null,
    ...list(p.content))
}

function listView(p, h, self) {
  return h('ul', { ref: rootRef(p, self), id: p.id, className: cls('ui-dir-list', p), 'data-component': 'DirectoryList', role: 'list', 'aria-label': p.label, 'data-columns': p.columns, 'data-size': p.size },
    p.items.map(item => {
      const link = item.href != null, press = link || !!item.onPress || !!p.onSelect
      const inner = [tile(h, item.picture), text(h, press ? 'span' : 'div', item.label, item.hint)]
      // An entry that opens is one link or button over its picture and text. Its control stays beside it, with its own name.
      return h('li', { key: item.id, className: 'ui-dir-item' },
        press ? h(link ? 'a' : 'button', {
          key: 'press', className: 'ui-dir-press', tabIndex: 0, href: item.href, type: link ? undefined : 'button', 'aria-label': item.name,
          disabled: !link && item.disabled ? true : undefined, onClick: item.onPress || (p.onSelect && !link ? () => p.onSelect(item.id) : undefined),
        }, ...inner) : h('div', { key: 'press', className: 'ui-dir-press' }, ...inner),
        slot(h, 'control', 'ui-dir-control', item.control, 'span'))
    }))
}

function promptsView(p, h, self) {
  return h('div', { ref: rootRef(p, self), id: p.id, className: cls('ui-dir-prompts', p), 'data-component': 'DirectoryPrompts', role: 'group', 'aria-label': p.label },
    slot(h, 'picture', 'ui-dir-prompts-picture', p.picture),
    h('ul', { key: 'list', role: 'list' }, p.items.map(item => h('li', { key: item.id },
      h('button', { type: 'button', className: 'ui-dir-prompt', tabIndex: 0, 'aria-label': item.name, onClick: () => p.onSelect?.(item.id) },
        h('span', { key: 'text', className: 'ui-dir-prompt-text' },
          item.lead == null ? null : h('span', { key: 'lead', className: 'ui-dir-prompt-lead' }, ...list(item.picture), item.lead), item.lead == null ? item.text : ' ' + item.text),
        h('span', { key: 'go', className: 'ui-dir-prompt-go', 'aria-hidden': 'true' }, glyph(h, 'arrowRight', 16)))))))
}

export const pageDefinition = { view: pageView, defaults: { level: 1 } }
export const headDefinition = { view: headView, defaults: { level: 2 } }
export const sectionDefinition = { view: sectionView, defaults: { level: 2, rule: false } }
export const listDefinition = { view: listView, defaults: { items: [] } }
export const promptsDefinition = { view: promptsView, defaults: { items: [] } }
export const directoryPage = /* @__PURE__ */ dom(pageDefinition)
export const directoryHead = /* @__PURE__ */ dom(headDefinition)
export const directorySection = /* @__PURE__ */ dom(sectionDefinition)
export const directoryList = /* @__PURE__ */ dom(listDefinition)
export const directoryPrompts = /* @__PURE__ */ dom(promptsDefinition)
