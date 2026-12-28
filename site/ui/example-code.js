// The explorer loads a map only for code that is actually requested. Plain text is ready before the chunk.
import { codeBlock, disclosure } from './lib/index.js'
import { languageName, languageOf, sourceLine } from './lib/source.js'
import { syntax } from './syntax.mjs'

export function exampleCode(id, source, title, copy) {
  const language = id.startsWith('react/') ? 'tsx' : id === 'review/sidebar' ? 'css' : id === 'guide/index.html' ? 'html' : 'js'
  return codeBlock(source, title, copy, { language, diff: id === 'review/sidebar', tokens: syntax(id, source) })
}

export function codeDisclosure(label, id, source, title, copy) {
  const details = disclosure(label, null)
  // Activation (including Enter and Space) precedes the native toggle task, which can fall
  // after the next paint. Keep toggle for programmatic opening and assistive technology.
  const summary = details.firstElementChild
  function show(event) {
    if (event.defaultPrevented || (event.type === 'toggle' && !details.open)) return
    summary.removeEventListener('click', show)
    details.removeEventListener('toggle', show)
    details.append(exampleCode(id, source, title, copy))
  }
  summary.addEventListener('click', show)
  details.addEventListener('toggle', show)
  return details
}

// One state per file, shared by the line-numbered examples and compact import paths.
export function sourceRows(file) {
  const language = languageOf(undefined, file)
  let state
  return line => {
    const code = document.createElement('code')
    code.className = 'ui-words'
    code.title = code.dataset.language = languageName(language)
    const next = sourceLine(line, language, state)
    state = next.state
    for (const word of next.words) {
      if (typeof word === 'string') code.append(word)
      else {
        const span = document.createElement('span')
        span.dataset.code = word.kind
        span.textContent = word.text
        code.append(span)
      }
    }
    return code
  }
}
