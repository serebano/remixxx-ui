import { languageOf, languageName, sourceLine } from './source.js'
// Parts of the conversation thread that most replies do not have: the card of a diff, the card of the changed
// files and the rail with the messages of the user. thread.js fetches this module when a thread first needs one
// of them, and hands over what they share with it. Styles are in thread.css.
import { dom } from './core.js'
import { parse, render } from './markdown.js'
import { DIFF_ROW, colourHunk, diffLine, diffRows } from './diff-lines.js'

// A row of a long diff in the DOM form. In React the list renders the same markup itself.
const diffRow = /* @__PURE__ */ dom({ view: (p, h) => diffLine(p.row, h, p.labels) })

export function make({ self, s, glyph, counts, lined, plain, base, copy }) {
  function diff(st, h) {
    const file = st.src.file, L = self.props.labels.diff, by = self.props.highlightLine
    const language = languageOf(file.language, file.path)
    const rows = st.rows ||= diffRows(file.hunks === true ? [] : by || language
      ? file.hunks.map(hunk => colourHunk(hunk, by || sourceLine, by ? file.language : language)) : file.hunks)
    const list = !file.image && lined(h, st, rows.length, DIFF_ROW, false, file.path, i => self.dom ? diffRow({ row: st.rows[i], labels: L }) : diffLine(st.rows[i], h, L))
    return h('div', { key: st.id, className: 'ui-diff', 'data-language': file.image ? undefined : languageName(language) },
      h('div', { className: 'ui-diff-head' },
        h('span', { className: 'ui-diff-name', title: file.path }, base(file.path)),
        file.change && file.change !== 'modified' && h('span', { className: 'ui-diff-change' }, file.change === 'added' ? L.newFile : L.deletedFile),
        counts(h, file, L),
        rows.length > 0 && self.props.labels.copyDiff && copy(h, st, st.id, undefined, self.props.labels.copyDiff)),
      file.image ? h('img', { className: 'ui-diff-image', src: file.image.src, alt: file.image.label })
        : rows.length > 0 && h('div', { className: 'ui-diff-body', 'data-big': st.big ? '' : undefined },
          list || h('div', { className: 'ui-diff-rows' }, plain(st, rows).map((row, i) => diffLine(row, h, L, i)))))
  }

  function files(st, h) {
    const p = st.src, L = self.props.labels.diff
    let added = 0, removed = 0
    for (const file of p.files) { added += file.added; removed += file.removed }
    return h('div', { key: st.id, className: 'ui-files' },
      h('div', { className: 'ui-files-head' },
        h('span', { className: 'ui-files-mark' }, glyph(h, 'changes', 24)),
        h('div', { className: 'ui-files-title' }, h('span', null, p.label), counts(h, { added, removed }, L)),
        p.actions?.map(a => h('button', { key: a.id, type: 'button', className: 'ui-files-action', 'data-do': 'action', 'data-of': st.id, 'data-id': a.id, 'data-tone': a.tone, 'aria-disabled': a.disabled ? 'true' : undefined, tabIndex: 0 }, a.label, a.glyph && glyph(h, a.glyph, 14)))),
      p.files.map(file => {
        const name = base(file.path)
        return h('div', { key: file.path, className: 'ui-files-row', role: 'button', tabIndex: 0, 'data-href': file.path, 'data-kind': 'file', title: file.path, 'aria-label': file.path + ' ' + L.totals(file.added, file.removed) },
          h('span', { className: 'ui-files-path' }, h('span', null, file.path.slice(0, -name.length)), h('b', null, name)), counts(h, file, L))
      }))
  }

  const first = st => st.parts.find(x => x.kind === 'text' || x.kind === 'markdown')?.text ?? ''
  function rail(users, h) {
    const at = s.peek == null ? -1 : s.list.findIndex(st => st.id === s.peek), user = s.list[at]
    // The answer is the last text before the next message of the user: what comes first is often only the work on it.
    let answer = ''
    const act = self.props.railAction, quiet = act ? 'true' : undefined
    for (let i = at + 1; user && s.list[i]?.from === 'assistant'; i++) answer = s.list[i].parts.findLast(x => x.kind === 'markdown' || x.kind === 'text')?.text || answer
    return h('div', { key: 'rail', className: 'ui-thread-rail' },
      h('div', { className: 'ui-thread-ticks' }, users.map((st, i) => h('button', { key: st.id, type: 'button', 'data-do': 'jump', 'data-id': st.id, 'data-on': s.on.has(st.id) ? '' : undefined, 'aria-label': self.props.labels.toMessage(i + 1), tabIndex: 0 }))),
      user && h('div', { key: 'peek', className: 'ui-thread-peek', 'aria-hidden': act ? undefined : 'true', 'data-act': act ? '' : undefined, style: { top: s.peekTop + 'px' } },
        h('div', { className: 'ui-thread-peek-title', 'aria-hidden': quiet }, first(user).slice(0, 200)),
        act && h('button', { type: 'button', className: 'ui-thread-peek-act', 'data-do': 'mark', 'data-id': user.id, 'aria-label': act.label, title: act.label, 'aria-pressed': act.pressed ? String(!!act.pressed(user.id)) : undefined, tabIndex: 0 }, glyph(h, act.glyph, 16)),
        answer && h('div', { className: 'ui-thread-peek-text ui-md', 'aria-hidden': quiet }, parse(answer.slice(0, 400)).slice(0, 3).map((block, i) => h('div', { key: i }, render(block, h))))))
  }
  return { diff, files, rail }
}
