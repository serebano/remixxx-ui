#!/usr/bin/env node
// node site/ui-checks/css-lists.mjs [--fix] [folder]   Lists such as :is(.a, .b) at the end of a selector, in the style sheets of the library.
//
// A browser files each rule under the last part of its selector: a class, an attribute or a tag. It then tries only the rules filed
// under what an element has. A list with several entries has no such place, so the rule is tried on every element of the page.
// `.rx2 .a, .rx2 .b` finds its elements at once. Measured with 300 such rules on 6,000 elements: 32 ms of style work against 5 in Chrome,
// 15 against 6 in WebKit. --fix writes the lists out, everything else in the file stays as it is.
//
// The weight of a selector stays the same: :is() weighs as much as its strongest entry, so a weaker entry that is written out
// gets the missing weight back through :not(.z), a class that no element has. :where() weighs nothing and stays around each entry.
// After a merge that brings a list back, run it with --fix again: a file without such lists is not changed.
import { readdirSync, readFileSync, writeFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'

/** The position after the bracket that closes the one at `at`. */
export function closing(text, at) {
  let depth = 0, quote = ''
  for (let i = at; i < text.length; i++) {
    const c = text[i]
    if (quote) { if (c === '\\') i++; else if (c === quote) quote = '' }
    else if (c === '"' || c === "'") quote = c
    else if (c === '(' || c === '[') depth++
    else if ((c === ')' || c === ']') && !--depth) return i + 1
  }
  throw new Error('No closing bracket: ' + text)
}
/** Splits at commas outside of brackets. */
export function entries(text) {
  const out = []
  let from = 0
  for (let i = 0; i < text.length; i++) {
    if (text[i] === '(' || text[i] === '[') i = closing(text, i) - 1
    else if (text[i] === ',') { out.push(text.slice(from, i).trim()); from = i + 1 }
  }
  return [...out, text.slice(from).trim()].filter(Boolean)
}
/** The last compound of a selector and what stands before it, with its combinator. */
function split(selector) {
  let at = 0
  for (let i = 0; i < selector.length; i++) {
    if (selector[i] === '(' || selector[i] === '[') i = closing(selector, i) - 1
    else if (' >+~\n'.includes(selector[i])) at = i + 1
  }
  return [selector.slice(0, at), selector.slice(at)]
}
/** A compound as its simple selectors: ['.a', ':is(.b, .c)', '::after']. */
function simple(compound) {
  const out = []
  for (let i = 0; i < compound.length;) {
    let end = i
    if (compound[i] === '[') end = closing(compound, i)
    else {
      end = i + (compound.startsWith('::', i) ? 2 : 1)
      while (end < compound.length && !'.#[:('.includes(compound[end])) end++
      if (compound[end] === '(') end = closing(compound, end)
    }
    out.push(compound.slice(i, end))
    i = end
  }
  return out
}
const inner = part => part.slice(part.indexOf('(') + 1, -1)
const add = (a, b) => a.map((n, i) => n + b[i])
const compare = (a, b) => a[0] - b[0] || a[1] - b[1] || a[2] - b[2]
const strongest = list => list.map(weight).reduce((a, b) => compare(a, b) < 0 ? b : a, [0, 0, 0])
/** Specificity as [ids, classes, tags]. */
export function weight(selector) {
  let sum = [0, 0, 0]
  for (let rest = selector.trim(); rest;) {
    const [before, last] = split(rest)
    for (const part of simple(last)) {
      const name = part.match(/^:([\w-]+)\(/)?.[1]
      if (part[0] === '#') sum[0]++
      else if (name === 'where' || part === '*' || part === '&') continue
      else if (['is', 'not', 'has'].includes(name)) sum = add(sum, strongest(entries(inner(part).replace(/(^|,)\s*[>+~]\s*/g, '$1'))))
      else if (part.startsWith('::') || !/^[.:[]/.test(part)) sum[2]++
      else sum[1]++
    }
    rest = before.replace(/[\s>+~]+$/, '')
  }
  return sum
}
const isList = part => /^:(is|where)\(/.test(part) && entries(inner(part)).length > 1
/** Whether a rule can be filed under this compound. One entry in :is() or :where() counts like the entry itself. */
const filed = parts => parts.some(part => /^[.#[]|^[a-z]/i.test(part) || (/^:(is|where)\(/.test(part) && !isList(part) && filed(simple(split(inner(part))[1]))))
export function writeOut(selector) {
  const [before, last] = split(selector), parts = simple(last), list = !filed(parts) && parts.find(isList)
  if (!list) {
    // The list may stand at the end of a single entry: :where(.a :is(.b, .c)).
    const one = !filed(parts) && parts.find(part => /^:(is|where)\(/.test(part))
    const within = one ? writeOut(inner(one)) : []
    return within.length > 1 ? within.flatMap(entry => writeOut(before + last.replace(one, () => one.slice(0, one.indexOf('(') + 1) + entry + ')'))) : [selector]
  }
  const others = parts.filter(part => part !== list), elements = others.filter(part => part.startsWith('::')), rest = others.filter(part => !part.startsWith('::'))
  const all = entries(inner(list)), full = strongest(all)
  return all.flatMap(entry => {
    let head = before, body = entry
    if (list.startsWith(':where')) body = `:where(${entry})`
    else {
      const [outer, own] = split(entry)
      // Below any ancestor the entry can stand as it is. After > + ~ it has to describe the same element. The limit: in
      // .a :is(.b .c) the .b may be .a itself or stand around it, in .a .b .c it is inside .a. No part of the library is used that way.
      if (outer && before && !/(^|[^>+~\s])\s+$/.test(before)) body = `:is(${entry})`
      else { head += outer; body = own === '*' && rest.length ? '' : own }
      let missing = add(full, weight(entry).map(n => -n))
      // A tag beside a class has one tag too many: it stands without weight and gets all of it.
      if (missing.some(n => n < 0)) { missing = full; head = before; body = `:where(${entry})` }
      if (missing.some(Boolean)) body += `:not(${'#z'.repeat(missing[0])}${'.z'.repeat(missing[1])}${missing[2] ? ' z' : ''}`.replace(':not( ', ':not(') + ')'
    }
    return writeOut(head + body + rest.join('') + elements.join(''))
  })
}

/** Every selector list of a style sheet, as { from, to, text }. Comments and the steps of @keyframes are left out. */
export function* preludes(css) {
  const open = []
  let from = 0
  for (let i = 0; i < css.length; i++) {
    const c = css[i]
    if (css.startsWith('/*', i)) { i = css.indexOf('*/', i) + 1; if (!css.slice(from, i + 1).replace(/\/\*[\s\S]*?\*\//g, '').trim()) from = i + 1 }
    else if (c === '"' || c === "'") { while (css[++i] !== c) if (css[i] === '\\') i++ }
    else if (c === '(' || c === '[') i = closing(css, i) - 1
    else if (c === ';') from = i + 1
    else if (c === '}') { open.pop(); from = i + 1 }
    else if (c === '{') {
      const text = css.slice(from, i), start = from + text.length - text.trimStart().length
      if (text.trim() && !text.trim().startsWith('@') && !/^@[\w-]*keyframes/.test(open.at(-1))) yield { from: start, to: from + text.trimEnd().length, text: text.trim() }
      open.push(text.trim())
      from = i + 1
    }
  }
}
export function fix(css) {
  let out = '', at = 0
  for (const { from, to, text } of preludes(css)) {
    const old = entries(text), next = old.flatMap(writeOut)
    if (next.join() === old.join()) continue
    const indent = css.slice(css.lastIndexOf('\n', from - 1) + 1, from).match(/^\s*/)[0]
    let line = '', lines = []
    for (const one of next) {
      if (line && line.length + one.length > 130) { lines.push(line); line = '' }
      line += (line ? ' ' : '') + one + ','
    }
    out += css.slice(at, from) + [...lines, line].join('\n' + indent).slice(0, -1)
    at = to
  }
  return out + css.slice(at)
}
/** What is still to be written out, as "line: selector". */
export const lists = css => [...preludes(css)].flatMap(({ from, text }) => entries(text).filter(one => writeOut(one)[0] !== one).map(one => css.slice(0, from).split('\n').length + ': ' + one))

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const args = process.argv.slice(2), repair = args[0] === '--fix' && args.shift(), dir = args[0] || fileURLToPath(new URL('../ui/lib', import.meta.url))
  let found = 0
  // remixxx.css serves the mockups. No sheet of the library loads it.
  for (const file of readdirSync(dir).filter(name => name.endsWith('.css') && name !== 'remixxx.css')) {
    const css = readFileSync(dir + '/' + file, 'utf8'), left = lists(css)
    found += left.length
    for (const one of left) console.log(file + ':' + one)
    if (repair && left.length) writeFileSync(dir + '/' + file, fix(css))
  }
  console.log(found ? found + (repair ? ' written out' : ' to write out, run with --fix') : 'Every rule can be filed by its last part')
  process.exitCode = found && !repair ? 1 : 0
}
