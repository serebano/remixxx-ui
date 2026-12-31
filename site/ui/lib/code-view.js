import { languageOf, languageName } from './source.js'
// Code view. A file as text with its line numbers, to read, select and copy. The virtual list mounts the lines in
// view (virtual-list.js). The host may colour the lines (colour-lines.js).
// There is no editing: see code-editor.js.
import { dom } from './core.js'
import { LONG, codeWords, lineColours } from './colour-lines.js'
import { inside } from './rows.js'

/** Height of a line in CSS pixels. The same number is --ui-code-row in code-view.css. */
const ROW = 22

function make(self) {
  const inner = inside(self, { role: 'list', count: 0, rowHeight: ROW }), list = inner.e
  let lines = [], seen = {}, marked = 0, goal = 0
  // A reveal may still be waiting for the next commit when the reader moves the scrollbar.
  function manualScroll() {
    if (goal > 0) goal = 0
    self.props.onManualScroll?.()
  }
  // `far`: the last line somebody looked at. The lines are drawn again once the colours have reached it, not after every slice.
  let far = 0
  const colours = lineColours(i => lines[i], () => {
    colours.advance(Math.min(far, lines.length))
    if (!colours.waiting) { list.forget(); self.render() }
  })
  function words(i, h) {
    const line = lines[i]
    if (!colours.on || !line || line.length > LONG) return line
    far = Math.max(far, i)
    if (!colours.waiting) colours.advance(i)
    return codeWords(colours.colour(line, colours.before(i)).words, h)
  }
  function sync(p) {
    if (colours.use(p.highlight, p.language, p.documentId)) list.forget()
    if (p.text !== seen.text || p.documentId !== seen.documentId) {
      const before = lines
      lines = p.text.split(/\r\n|\r|\n/)
      // The end of the last line is not another line.
      if (lines.length > 1 && !lines.at(-1)) lines.pop()
      if (seen.text === undefined || p.documentId !== seen.documentId) { marked = 0; if (seen.text !== undefined) { list.change(0, before.length, lines.length); goal = -1 } }
      colours.keep(far = 0)
      list.forget()
    } else if (p.firstLine !== seen.firstLine || p.wrap !== seen.wrap) list.forget()
    seen = { text: p.text, documentId: p.documentId, firstLine: p.firstLine, wrap: p.wrap }
  }
  return {
    sync, view: h => inner.view(h), digits: p => String(p.firstLine + lines.length - 1).length,
    derive(p, h) {
      inner.props = { ...inner.props, label: p.label, count: lines.length, rowKey: String, measured: p.wrap, overflow: p.wrap ? 'clip' : 'scroll', initialRows: 60,
        renderRow: i => h('div', { className: 'ui-code-line', 'data-marked': marked === i + 1 ? '' : undefined }, h('span', { className: 'ui-code-number', 'aria-hidden': 'true' }, String(p.firstLine + i)), h('span', { className: 'ui-code-text ui-words' }, words(i, h))) }
    },
    attach(root) {
      const stop = list.attach(root.firstElementChild)
      return () => { colours.stop(); stop?.() }
    },
    commit() {
      inner.onManualScroll = self.props.onManualScroll && manualScroll
      list.commit()
      if (goal) { const to = goal; goal = 0; list.handle.scrollToIndex(Math.max(0, to - 1), to < 0 ? 'start' : 'center') }
    },
    handle: {
      revealLine(line) {
        const at = line - self.props.firstLine + 1
        if (!Number.isInteger(at) || at < 1 || at > lines.length) return false
        goal = marked = at
        list.forget()
        self.render()
        return true
      },
    },
  }
}

function view(p, h, self) {
  const e = self.e
  e.sync(p)
  e.derive(p, h)
  return h('div', { ref: self.root, id: p.id, 'data-language': languageName(languageOf(p.language, p.documentId)), className: p.className ? 'ui-code-view ' + p.className : 'ui-code-view', 'data-wrap': p.wrap ? '' : undefined, style: { '--ui-code-digits': e.digits(p) } }, e.view(h))
}

/** The one definition. react-shell.js turns it into the React component. */
export const definition = { view, make, defaults: { wrap: true, firstLine: 1 } }
export const codeView = /* @__PURE__ */ dom(definition)
