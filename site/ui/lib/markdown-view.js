import { languageOf, languageName, infer } from './source.js'
import { inlineCode, sourceWords } from './colour-lines.js'
// Markdown view. A Markdown text as a page to read, for a file in a pane: the Markdown of the thread
// (markdown.js) with the type of a document. A block off screen is skipped by layout and paint and stays in
// the document, so find and selection reach it. Styles are in markdown-view.css and markdown.css.
import { dom } from './core.js'
import { glyph } from './glyph.js'
import { parse, render } from './markdown.js'

const mark = (h, flow) => ({
  flow, check: () => glyph(h, 'check', 10),
  inlineCode: text => inlineCode(text, h),
  code(block, key) {
    const id = block.lang ? languageOf(block.lang) : infer(block.text)
    const label = languageName(id)
    return h('pre', { key, 'data-language': label, 'aria-label': label, tabIndex: 0 },
      h('code', { className: 'ui-words' }, sourceWords(block.text, id, h)))
  },
})

function make(self) {
  let el = null, body = null, seen = {}, copied = false, timer = 0
  function onPress(event) {
    if (event.type === 'keydown' && event.key !== 'Enter' && event.key !== ' ') return
    let link = event.target
    while (link && link !== el && link.getAttribute?.('data-href') == null) link = link.parentNode
    // Space scrolls the page unless it presses a link to a file, which is a button.
    if (!link || link === el || (event.key === ' ' && link.getAttribute('data-kind') !== 'file')) return
    event.preventDefault()
    self.props.onOpenLink?.(link.getAttribute('data-href'), link.getAttribute('data-kind'))
  }
  return {
    /** The markup of the text. It is made once for a text, so a change of anything else costs one comparison. */
    blocks(p, h) {
      if (p.text !== seen.text || p.look !== seen.look) body = parse(p.text).map((block, i) => p.look === 'chat' ? render(block, h, mark(h), String(i)) : h('div', { key: i, className: 'ui-md-block', 'data-block': block.t }, render(block, h, mark(h, true), String(i))))
      // Another document starts at its top.
      if (el && p.documentId !== seen.documentId) el.scrollTop = 0
      seen = { text: p.text, look: p.look, documentId: p.documentId }
      return body
    },
    copied: () => copied,
    copy() {
      const { text, onCopy } = self.props
      if (onCopy) onCopy(text)
      else el.ownerDocument.defaultView.navigator.clipboard?.writeText(text).catch(() => {})
      copied = true
      clearTimeout(timer)
      timer = setTimeout(() => { copied = false; self.render() }, 1500)
      self.render()
    },
    attach(root) {
      const stop = new AbortController
      el = root.firstElementChild
      for (const type of ['click', 'keydown']) el.addEventListener(type, onPress, { signal: stop.signal })
      return () => {
        stop.abort()
        clearTimeout(timer)
        el = null
      }
    },
  }
}

function view(p, h, self) {
  const e = self.e, { copy, copied } = p.labels ?? {}
  return h('div', { ref: self.root, id: p.id, 'data-look': p.look, className: p.className ? 'ui-markdown-view ' + p.className : 'ui-markdown-view' },
    h('div', { key: 'page', className: p.look === 'chat' ? 'ui-markdown-page ui-markdown-sheet' : 'ui-markdown-page ui-markdown-file', role: 'region', 'aria-label': p.label, tabIndex: 0 }, h('div', { className: 'ui-md' }, e.blocks(p, h))),
    copy && h('button', { key: 'copy', type: 'button', className: 'ui-markdown-copy', 'aria-label': e.copied() && copied ? copied : copy, title: copy, onClick: e.copy }, glyph(h, e.copied() ? 'check' : 'copy', 16)))
}

/** The one definition. react-shell.js turns it into the React component. */
export const definition = { view, make }
export const markdownView = /* @__PURE__ */ dom(definition)
