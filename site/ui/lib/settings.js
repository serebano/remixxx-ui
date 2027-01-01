// Settings page, its header bar, section, row and text. One definition each on core.js, so the DOM factory and
// the React component are the same markup. They draw the classes that settingsPage, settingsSection and setting
// of the main entry draw too; those keep their positional form. Styles: ui.css, then settings.css.
import { headingHint } from './heading-hint.js'
import { dom } from './core.js'
import { glyph } from './glyph.js'
import { labels } from './labels.js'
import { CONTROLS, describe, resultLine } from './result-line.js'
import { cls, rootRef, spin } from './spinner.js'

const list = content => content == null || content === false || content === '' ? [] : Array.isArray(content) ? content : [content]
const slot = (h, key, className, content, tag = 'div') => list(content).length ? h(tag, { key, className }, ...list(content)) : null

// The browser scrolls a control that takes the focus into the page, but not out from under tabs or a bar that stay in view.
function clearBar({ target: el }) {
  if (!el.matches(':focus-visible') || el.closest('.pf-top, .pf-head, .pf-tabs, .pf-bar')) return
  requestAnimationFrame(() => {
    const page = el.closest('.pf-main'), bar = page?.querySelector('.pf-bar') || page?.querySelector('.pf-tabs')
    const under = bar ? bar.getBoundingClientRect().bottom + 8 - el.getBoundingClientRect().top : 0
    if (under > 0) page.scrollTop -= under
  })
}

function pageView(p, h, self) {
  const headed = [p.title, p.hint, p.status, p.actions].some(slot => list(slot).length)
  return h('div', {
    ref: rootRef(p, self), id: p.id, className: cls('pf-main', p), 'data-component': 'SettingsPage',
    'data-rows': p.rows, 'data-spacing': p.spacing, 'data-width': p.width, tabIndex: 0, role: 'region', 'aria-label': p.label || (typeof p.title === 'string' ? p.title : undefined),
    onFocus: list(p.tabs).length || list(p.bar).length ? clearBar : undefined,
  },
    slot(h, 'header', 'pf-top', p.header),
    h('div', { key: 'content', className: 'pf-content' },
      headed ? h('header', { key: 'head', className: 'pf-head' },
        h('div', { key: 'text', className: 'pf-head-text' },
          slot(h, 'title', undefined, p.title, 'h' + p.level),
          slot(h, 'hint', undefined, p.hint, 'p'),
          slot(h, 'status', 'pf-head-status', p.status)),
        slot(h, 'tools', 'pf-tools', p.actions)) : null,
      slot(h, 'tabs', 'pf-tabs', p.tabs),
      slot(h, 'bar', 'pf-bar', p.bar),
      ...list(p.content)))
}

function headerView(p, h, self) {
  const trail = p.trail || [], last = trail.length - 1, only = last > 0, name = p.backLabel || labels().back
  const back = p.onBack ? h('button', {
    key: 'back', type: 'button', tabIndex: 0, className: only ? 'r-button r-only' : 'r-button', 'data-tone': 'ghost', onClick: p.onBack,
    'aria-label': only ? name : undefined, title: only ? name : undefined,
  }, glyph(h, 'arrowLeft', 14), only ? null : name) : null
  return h('div', { ref: rootRef(p, self), id: p.id, className: cls('pf-crumbs', p), 'data-component': 'SettingsHeader' },
    back,
    trail.length ? h('nav', { key: 'trail', 'aria-label': p.label || labels().breadcrumb }, h('ol', null, trail.map((step, i) => h('li', { key: step.id },
      i ? glyph(h, 'chevronRight', 16) : null,
      i < last ? step.href != null ? h('a', { href: step.href, tabIndex: 0, className: 'r-button', 'data-tone': 'ghost' }, step.label)
        : h('button', { type: 'button', tabIndex: 0, className: 'r-button', 'data-tone': 'ghost', onClick: () => p.onTrail?.(step.id) }, step.label) : h('span', { 'aria-current': 'page' }, step.label))))) : null,
    slot(h, 'tools', 'pf-tools', p.actions))
}

function sectionView(p, h, self) {
  const titled = list(p.title).length > 0
  return h('section', {
    ref: rootRef(p, self), id: p.id, className: cls('pf-section', p), 'data-component': 'SettingsSection', 'data-large': p.large ? '' : undefined, 'data-small': p.small ? '' : undefined, 'data-spacing': p.spacing, 'data-rows': p.rows, 'aria-label': titled ? undefined : p.label,
  },
    titled ? h('div', { key: 'head', className: 'pf-section-head', 'data-hint': list(p.hint).length ? '' : undefined, 'data-rule': p.rule && !p.small ? '' : undefined },
      h('div', { key: 'text', className: 'pf-section-text' },
        h('h' + p.level, { key: 'title' }, p.title),
        slot(h, 'hint', undefined, p.hint, 'p')),
      slot(h, 'tools', 'pf-tools', p.actions)) : null,
    ...list(p.content))
}

// Rows under a heading that opens and closes. The host owns `open`, or the group keeps it itself. Closing hides the
// rows, so what they hold stays: typed text, a group inside. React draws them at the first opening.
// What opens: the group itself, or with `at` a part of the options.
function groupEngine(self, at = p => p) {
  let open = !!at(self.props).defaultOpen, drawn = self.dom
  return {
    open: p => at(p).open ?? open,
    rows: p => list((drawn ||= at(p).open ?? open) ? at(p).content : null),
    toggle() {
      const p = at(self.props), next = !(p.open ?? open)
      if (p.open === undefined) { open = next; self.render() }
      p.onOpenChange?.(next)
    },
  }
}
const foldButton = (h, self, id, open, ...inner) => h('button', { type: 'button', tabIndex: 0, 'aria-expanded': open ? 'true' : 'false', 'aria-controls': id + '-b', onClick: self.e.toggle }, ...inner)
function groupView(p, h, self) {
  const id = self.id, open = self.e.open(p)
  return h('div', { ref: self.root, id: p.id, className: cls('pf-fold', p), 'data-component': 'SettingsGroup', 'data-open': open ? '' : undefined },
    h('h' + p.level, { key: 'head', className: 'pf-fold-head' }, foldButton(h, self, id, open,
      h('span', { key: 'title' }, p.title), glyph(h, 'chevronDown', 16))),
    h('div', { key: 'body', id: id + '-b', className: 'pf-fold-body', hidden: !open }, ...self.e.rows(p)))
}

// The controls of a row are the host's. The engine only tells them that the result of the row describes them.
function rowEngine(self) {
  let tied = false
  const tie = () => {
    const on = !!self.props.result
    if (!self.el || !on && !tied) return
    tied = on
    for (const el of self.el.querySelectorAll(':scope > :not(.pf-press, .r-setting-label) :is(' + CONTROLS + ')')) describe(el, self.id + '-r', on)
  }
  return {
    commit: tie,
    // A control may write its own descriptions anew, as a field with an error does, or come later: tied again when it is reached.
    attach(el) {
      el.addEventListener('focusin', tie)
      return () => el.removeEventListener('focusin', tie)
    },
  }
}

const part = (h, key, label, content) => h('div', { key, className: 'pf-control-part', role: label ? 'group' : undefined, 'aria-label': label }, ...list(content))

function rowView(p, h, self) {
  const link = p.href != null, press = link || !!p.onPress, lines = p.lines?.length ? p.lines : null
  // Inside a button or a link only phrasing content is valid, so its boxes are spans.
  const box = press ? 'span' : 'div'
  const lead = p.child ? h('span', { key: 'lead', className: 'pf-elbow', 'aria-hidden': 'true' }) : slot(h, 'lead', 'pf-lead', p.lead, 'span')
  const text = h(box, { key: 'text', className: 'r-setting-label' },
    p.caution ? h('span', { key: 'caution', className: 'pf-caution' }, glyph(h, 'shieldAlert', 16), p.caution) : null,
    p.truncate ? h('span', { key: 'title', className: 'pf-cut' }, p.title) : p.title,
    // A result lies over the hint, in the same small element: the rules for a row with a hint stay those of the row.
    p.result !== undefined
      ? h('small', { key: 'hint', className: 'ui-under', 'data-wait': p.result || list(p.hint).length ? undefined : '' }, list(p.hint).length ? h('span', { key: 't', className: 'ui-under-text', 'data-covered': p.result ? '' : undefined }, ...list(p.hint)) : null, resultLine(h, p.result, self.id + '-r', 'span'))
      : p.state
        // Without a description the word itself is the description, and the dot is decoration.
        ? h('small', { key: 'hint', className: 'pf-stated' }, h('span', { key: 'state', className: 'pf-state', 'data-tone': p.state.tone || 'neutral', ...(list(p.hint).length ? { role: 'img', 'aria-label': p.state.label } : { 'aria-hidden': 'true' }) }), h('span', { key: 't' }, ...(list(p.hint).length ? list(p.hint) : [p.state.label])))
        : slot(h, 'hint', undefined, p.hint, 'small'))
  const control = lines
    ? h('div', { key: 'lines', className: 'pf-lines-column' }, lines.map(line => h('div', { key: line.id, className: 'pf-line' }, ...list(line.content), slot(h, 'end', 'pf-line-end', line.end))))
    // Two controls, the second under the first. Each part can carry a name: a field under a dropdown has no label to show.
    : p.controlBelow !== undefined ? h('div', { key: 'control', className: 'pf-control', 'data-stack': '' },
      part(h, 'a', p.controlLabel, p.control), list(p.controlBelow).length ? part(h, 'b', p.controlBelowLabel, p.controlBelow) : null)
    : slot(h, 'control', 'pf-control', p.control)
  return h('div', { ref: rootRef(p, self), id: p.id, className: cls('r-setting', p), 'data-component': 'Setting', 'data-lines': lines ? '' : undefined, 'data-wide': p.wide ? '' : undefined,
    style: p.controlWidth ? { '--pf-control': p.controlWidth + 'px' } : undefined, 'data-control': p.controlWidth ? '' : undefined },
    // A row that opens something is one link or button over its text. A control stays beside it, with its own name.
    press ? h(link ? 'a' : 'button', {
      key: 'press', className: 'pf-press', tabIndex: 0, href: p.href, target: p.target, rel: p.target === '_blank' ? 'noreferrer' : undefined,
      type: link ? undefined : 'button', disabled: !link && p.disabled ? true : undefined, onClick: p.onPress,
    }, lead, text, control ? null : h('span', { key: 'go', className: 'pf-go', 'aria-hidden': 'true' }, glyph(h, 'chevronRight', 16))) : [lead, text],
    control)
}

function textView(p, h, self) {
  const busy = p.tone === 'loading', root = { ref: rootRef(p, self), id: p.id }, text = { 'data-tone': p.tone, role: p.live || busy ? 'status' : undefined }
  const words = busy ? [spin(h), h('span', { key: 'words' }, ...list(p.content))] : list(p.content)
  return list(p.actions).length
    ? h('div', { ...root, className: cls('pf-note', p) }, h('p', { key: 'text', className: 'pf-text', ...text }, ...words), slot(h, 'tools', 'pf-tools', p.actions))
    : h('p', { ...root, className: cls('pf-text', p), ...text }, ...words)
}

const wide = (column, i) => column.width || (i ? 174 : 192), total = columns => columns.reduce((sum, column, i) => sum + wide(column, i), 0), ARROWS = 56

// A framed table with a first column that stays, and arrows for the columns that do not fit.
function tableEngine(self) {
  let box = null, size = null, seen = ''
  const e = {
    over: false, first: true, last: false,
    box(node) { box = node },
    size(node) { size = node },
    // Only a change of these three facts draws again, not every scroll event. The column with the arrows does not count.
    measure() {
      if (!box?.clientWidth) return // not in the page yet, or hidden
      const columns = self.props.columns, lead = parseFloat(getComputedStyle(box).scrollPaddingInlineStart) || wide(columns[0], 0)
      const max = box.scrollWidth - box.clientWidth, x = Math.abs(box.scrollLeft), over = lead + total(columns) - wide(columns[0], 0) > box.clientWidth + 1, first = x < 1, last = x > max - 8 // the padding of a cell: nothing is hidden behind the arrows any more
      if (over === e.over && first === e.first && last === e.last) return
      Object.assign(e, { over, first, last })
      self.render()
    },
    go(way) {
      if (way < 0 ? e.first : e.last) return
      const style = getComputedStyle(box), rtl = style.direction === 'rtl', lead = parseFloat(style.scrollPaddingInlineStart), frame = box.getBoundingClientRect()
      const page = box.clientWidth - lead - parseFloat(style.scrollPaddingInlineEnd)
      // How far each column in this direction is from the place behind the first one, the nearest first.
      const steps = [...box.querySelectorAll('thead th')].slice(1).map(cell => cell.getBoundingClientRect())
        .map(cell => way * (rtl ? frame.right - lead - cell.right : cell.left - frame.left - lead)).filter(step => step > 1).sort((a, b) => a - b)
      box.scrollBy({ left: way * (rtl ? -1 : 1) * (steps.findLast(step => step <= page + 1) || steps[0] || page), behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' })
    },
    attach() {
      // Only the width counts. The column with the arrows can wrap a cell and so change the height, and an observer
      // of the box itself would then report an error to the window. This element has a width and no height.
      const observer = new ResizeObserver(e.measure)
      observer.observe(size)
      return () => observer.disconnect()
    },
    // Other columns, or the arrows, change what fits without a change of that width.
    commit() {
      const { columns } = self.props, now = [wide(columns[0], 0), total(columns), e.over].join()
      if (now === seen) return
      seen = now
      e.measure()
    },
  }
  return e
}
function tableView(p, h, self) {
  const e = self.e
  const arrow = (key, icon, name, off, way) => h('button', { key, type: 'button', tabIndex: 0, className: 'r-button r-only', 'data-tone': 'ghost', 'aria-label': name, title: name, 'aria-disabled': off ? 'true' : undefined, onClick: () => e.go(way) }, glyph(h, icon, 16))
  return h('div', { ref: self.root, id: p.id, className: cls('pf-table', p), 'data-component': 'SettingsTable', 'data-plain': p.plain ? '' : undefined, 'data-over': e.over ? '' : undefined, 'data-control': p.controlWidth ? '' : undefined, style: { '--pf-first': 'min(' + wide(p.columns[0], 0) + 'px, 30cqi)', ...(p.controlWidth && { '--pf-control': p.controlWidth + 'px' }) } },
    h('span', { key: 'size', ref: e.size, className: 'pf-table-size', 'aria-hidden': 'true' }),
    h('div', { key: 'scroll', ref: e.box, className: 'pf-table-scroll', role: 'region', 'aria-label': p.label, tabIndex: e.over ? 0 : undefined, onScroll: e.measure },
      h('table', { 'aria-label': p.label, style: { minWidth: 'calc(var(--pf-first) + ' + (total(p.columns) - wide(p.columns[0], 0) + (e.over ? ARROWS : 0)) + 'px)' } },
        h('thead', { key: 'head' }, h('tr', null, p.columns.map((column, i) => h('th', { key: column.id, scope: 'col', style: { width: i ? wide(column, i) + 'px' : 'var(--pf-first)' } }, column.tooltip ? h('span', headingHint(column.tooltip), column.title) : column.title)),
          e.over ? h('td', { key: 'arrows', className: 'pf-table-end', style: { width: ARROWS + 'px' } }, h('div', null,
            arrow('previous', 'chevronLeft', labels().previousColumns, e.first, -1),
            arrow('next', 'chevronRight', labels().nextColumns, e.last, 1))) : null)),
        h('tbody', { key: 'body' }, p.rows.map(row => h('tr', { key: row.id }, p.columns.map((column, i) => h(i ? 'td' : 'th', { key: column.id, scope: i ? undefined : 'row' }, ...list(row.cells[i]))),
          e.over ? h('td', { key: 'arrows', className: 'pf-table-end', 'aria-hidden': 'true' }) : null))))))
}

// What takes how much: one bar, and under it the parts with their colors.
// Rows beside a picture. The picture goes under them where both do not fit.
function splitView(p, h, self) {
  return h('div', { ref: rootRef(p, self), id: p.id, className: cls('pf-split', p), 'data-component': 'SettingsSplit', style: p.mediaWidth ? { '--pf-media': p.mediaWidth + 'px' } : undefined },
    slot(h, 'content', 'pf-split-main', p.content),
    slot(h, 'media', 'pf-split-media', p.media))
}

// What a page is about: a text with its button beside a picture. Without a text the picture has the whole width.
function introView(p, h, self) {
  const words = [p.title, p.text].some(slot => list(slot).length), buttons = slot(h, 'actions', 'pf-intro-actions', p.actions)
  return h('div', { ref: rootRef(p, self), id: p.id, className: cls('pf-intro', p), 'data-component': 'SettingsIntro', 'data-wide': words ? undefined : '' },
    words ? h('div', { key: 'text', className: 'pf-intro-text' },
      slot(h, 'title', undefined, p.title, 'h' + p.level),
      list(p.text).map((part, i) => h('p', { key: i }, part)),
      buttons) : null,
    slot(h, 'media', 'pf-intro-media', p.media),
    words ? null : buttons)
}

function usageView(p, h, self) {
  const parts = p.parts.filter(part => part.value > 0), sum = +parts.reduce((all, part) => all + part.value, 0).toPrecision(15), rest = Math.max(0, (p.total || 0) - sum) // 0.1 + 0.2 is 0.3
  const share = value => value / (sum + rest) * 100 + ' 1 0%', color = (part, i) => part.color || 'var(--pf-part-' + (i % 4 + 1) + ')'
  const card = p.look === 'card', full = p.total ?? sum, over = sum > full, max = full > 0 ? full : 1
  // More than there is: a meter cannot stand above its end, so the words carry the amount.
  const says = p.text || (over ? sum + ' / ' + full : undefined)
  const bar = h('div', { key: 'bar', className: 'pf-usage-bar', ...card ? { role: 'meter', 'aria-label': p.label, 'aria-valuemin': 0, 'aria-valuemax': max, 'aria-valuenow': over ? max : sum, 'aria-valuetext': says } : { 'aria-hidden': 'true' } },
    parts.map((part, i) => h('span', { key: part.id, className: 'pf-usage-part', style: { flex: share(part.value), background: card && parts.length < 2 && !part.color ? 'var(--ui-send)' : color(part, i) } })),
    rest ? h('span', { key: 'rest', style: { flex: share(rest) } }) : null)
  if (card) return h('div', { ref: rootRef(p, self), id: p.id, className: cls('pf-usage', p), 'data-component': 'SettingsUsage', 'data-look': 'card' },
    h('div', { key: 'head', className: 'pf-usage-head' }, h('strong', { key: 'title' }, p.title ?? p.label), slot(h, 'tools', 'pf-tools', p.actions)),
    p.hint || p.text ? h('div', { key: 'line', className: 'pf-usage-line' }, h('span', { key: 'hint' }, p.hint), h('span', { key: 'text', className: 'pf-usage-text' }, p.text)) : null,
    bar)
  return h('div', { ref: rootRef(p, self), id: p.id, className: cls('pf-usage', p), 'data-component': 'SettingsUsage' },
    p.title || list(p.actions).length ? h('div', { key: 'head', className: 'pf-usage-head' }, h('strong', { key: 'title' }, p.title), slot(h, 'tools', 'pf-tools', p.actions)) : null,
    bar,
    h('ul', { key: 'legend', 'aria-label': p.label }, parts.map((part, i) => h('li', { key: part.id },
      h('span', { key: 'name', className: 'pf-usage-name' }, h('span', { 'aria-hidden': 'true', style: { background: color(part, i) } }), part.label),
      part.text ? h('small', { key: 'text' }, part.text) : null))),
    p.details ? usageDetails(p.details, h, self, self.e.open(p)) : null)
}
const usageDetails = (d, h, self, open) => h('div', { key: 'details', className: 'pf-usage-details', 'data-open': open ? '' : undefined },
  foldButton(h, self, self.id, open, h('span', { key: 'mark', className: 'pf-usage-mark', 'aria-hidden': 'true' }), d.label),
  h('ul', { key: 'body', id: self.id + '-b', 'aria-label': d.label, hidden: !open }, d.items.map(item => h('li', { key: item.id }, h('span', { key: 'name' }, item.label), h('span', { key: 'text' }, item.text)))))

// What a check or a command returned, in its own type, with a sentence and buttons under it.
function outputEngine(self) {
  let timer = 0, gone = false, was = null, pieces = []
  const e = {
    said: '',
    // Text that grows at its end becomes one more text node: what the reader has selected before it stays selected.
    pieces(text) {
      if (text !== was) pieces = was && text?.startsWith(was) ? [...pieces, text.slice(was.length)] : [text]
      was = text
      return pieces
    },
    copy() {
      const p = self.props, note = text => { if (gone) return; clearTimeout(timer); e.said = text; self.render(); timer = text && setTimeout(() => note(''), 2000) }
      new Promise(done => done(p.onCopy ? p.onCopy(p.text) : navigator.clipboard.writeText(p.text))).then(() => note(labels().copied), () => note(labels().failed))
    },
    attach() {
      gone = false
      return () => { gone = true; e.said = ''; clearTimeout(timer) }
    },
  }
  return e
}
function outputView(p, h, self) {
  const e = self.e, L = labels(), done = e.said === L.copied, name = done ? L.copied : L.copyText, error = p.tone === 'error'
  return h('div', { ref: self.root, id: p.id, className: cls('pf-output', p), 'data-component': 'SettingsOutput', role: 'group', 'aria-label': p.label },
    h('div', { key: 'code', className: 'pf-output-code' },
      h('pre', { key: 'text' }, h('span', null, e.pieces(p.text))), // in a span, a parser keeps a first line that is empty
      h('button', { key: 'copy', type: 'button', tabIndex: 0, className: 'r-button r-only', 'data-tone': 'ghost', 'aria-label': name, title: name, onClick: e.copy }, glyph(h, done ? 'check' : e.said ? 'alert' : 'copy', 16)),
      h('span', { key: 'said', className: 'pf-output-said', role: 'status' }, e.said || null)),
    list(p.message).length || list(p.actions).length ? h('div', { key: 'foot', className: 'pf-output-foot' },
      h('span', { key: 'message', className: 'pf-output-text', 'data-tone': p.tone, role: error ? 'alert' : 'status' }, ...list(p.message)),
      slot(h, 'tools', 'pf-tools', p.actions)) : null)
}

export const pageDefinition = { view: pageView, defaults: { level: 2 } }
export const headerDefinition = { view: headerView }
export const sectionDefinition = { view: sectionView, defaults: { level: 3, large: false, rule: true } }
export const rowDefinition = { make: rowEngine, view: rowView }
export const textDefinition = { view: textView, defaults: { tone: 'body' } }
export const tableDefinition = { make: tableEngine, view: tableView }
export const splitDefinition = { view: splitView }
export const introDefinition = { view: introView, defaults: { level: 3 } }
export const usageDefinition = { make: self => groupEngine(self, p => p.details || {}), view: usageView }
export const groupDefinition = { make: groupEngine, view: groupView, defaults: { level: 4 } }
export const outputDefinition = { make: outputEngine, view: outputView }
export const settingsPage = /* @__PURE__ */ dom(pageDefinition)
export const settingsHeader = /* @__PURE__ */ dom(headerDefinition)
export const settingsSection = /* @__PURE__ */ dom(sectionDefinition)
export const settingsRow = /* @__PURE__ */ dom(rowDefinition)
export const settingsText = /* @__PURE__ */ dom(textDefinition)
export const settingsTable = /* @__PURE__ */ dom(tableDefinition)
export const settingsSplit = /* @__PURE__ */ dom(splitDefinition)
export const settingsIntro = /* @__PURE__ */ dom(introDefinition)
export const settingsUsage = /* @__PURE__ */ dom(usageDefinition)
export const settingsGroup = /* @__PURE__ */ dom(groupDefinition)
export const settingsOutput = /* @__PURE__ */ dom(outputDefinition)
