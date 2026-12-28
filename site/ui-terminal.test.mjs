// The terminal, without a browser: node --test site/ui-terminal.test.mjs
// First the screen (terminal-screen.js: no page, no timers), then the surface in a small document. The React test needs
// React 19 and react-dom: see the head of ui-shell.test.mjs. Real layout, the selection, the pointer and input methods
// need a browser.
import test from 'node:test'
import assert from 'node:assert/strict'
import { createRequire } from 'node:module'
import { existsSync, readFileSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { tinyDom } from './ui-checks/tiny-dom.mjs'
import { BOLD, INDEXED, INVERSE, RGB, screen, UNDERLINE, width } from './ui/lib/terminal-screen.js'
import { definition, keyText, pasteText, terminal } from './ui/lib/terminal.js'

const here = fileURLToPath(new URL('.', import.meta.url))
const deps = [process.env.UI_DEPS, join(here, 'node_modules'), resolve(here, '../node_modules')].find(dir => dir && existsSync(join(dir, 'react-dom/package.json')))
const make = (cols = 20, rows = 5, scrollback = 100) => screen({ cols, rows, scrollback })
const write = (s, text) => { let i = 0, turns = 0; while (i < text.length) { const to = s.feed(text, i); assert.ok(to > i, 'every slice goes on'); i = to; turns++ } return turns }
const text = n => s => s.line(n)
const packed = (s, n) => { const line = text(n)(s); return line.c ? s.pack(line) : line }
const lines = s => Array.from({ length: s.above + s.rows }, (_, i) => packed(s, s.first + i).t)
const view = s => lines(s).slice(s.above)
const shows = (output, want, cols, rows) => { const s = make(cols, rows); write(s, output); const all = view(s); while (all.length && !all.at(-1)) all.pop(); assert.deepEqual(all, want, JSON.stringify(output)); return s }

test('screen: text, line ends, tabs and the end of the line', () => {
  shows('one\r\ntwo\n three\rTHREE', ['one', 'two', 'THREEhree'])
  shows('a\tb\tc', ['a       b       c'])
  const s = shows('12345678901234567890', ['12345678901234567890'])
  assert.deepEqual([s.x, s.y], [19, 0], 'the cursor waits at the edge')
  write(s, 'x')
  assert.deepEqual([view(s)[1], s.x, s.y], ['x', 1, 1])
  assert.equal(packed(s, 0).w, true, 'the row goes on in the next one')
  shows('\x1b[?7l12345678901234567890xyz', ['1234567890123456789z'])
  shows('ab\x1b7\r\ncd\x1b8X', ['abX', 'cd'])
})

test('screen: the cursor, erasing, putting in and taking out', () => {
  shows('\x1b[2;3Hx\x1b[1;1Hy\x1b[3Bz\x1b[2Dw', ['y', '  x', '', 'wz'].map(row => row))
  shows('abcdef\x1b[3D\x1b[K', ['abc'])
  shows('abcdef\x1b[3D\x1b[1K', ['    ef'])
  shows('a\r\nb\r\nc\x1b[2;1H\x1b[J', ['a'])
  shows('abcdef\x1b[1;3H\x1b[2@', ['ab  cdef'])
  shows('abcdef\x1b[1;3H\x1b[2P', ['abef'])
  shows('abcdef\x1b[1;3H\x1b[2X', ['ab  ef'])
  shows('a\r\nb\r\nc\x1b[2;1H\x1b[L', ['a', '', 'b', 'c'])
  shows('a\r\nb\r\nc\x1b[2;1H\x1b[M', ['a', 'c'])
  shows('\x1b[4habc\rX', ['Xabc'])
  shows('=\x1b[5b', ['======'])
})

test('screen: a scroll region keeps the rows around it, and only rows from the top are kept', () => {
  const s = shows('1\r\n2\r\n3\r\n4\r\n5\x1b[2;4r\x1b[4;1H\n\nx', ['1', '4', '', 'x', '5'])
  assert.equal(s.above, 0)
  write(s, '\x1b[2;1H\x1bM')
  assert.deepEqual(view(s), ['1', '', '4', '', '5'])
  const long = make(20, 5, 3)
  write(long, Array.from({ length: 12 }, (_, i) => 'line ' + i).join('\r\n'))
  assert.deepEqual([long.above, long.first, lines(long)[0], view(long).at(-1)], [3, 4, 'line 4', 'line 11'])
  long.limit(1)
  assert.deepEqual([long.above, lines(long)[0]], [1, 'line 6'])
  write(long, '\x1b[3J')
  assert.equal(long.above, 0)
})

test('screen: the full-screen programs have their own screen', () => {
  const s = make()
  write(s, 'shell\r\n% vim\x1b[?1049h\x1b[Hfile\x1b[31m')
  assert.deepEqual([s.alternate, view(s)[0], s.above], [true, 'file', 0])
  write(s, '\r\n'.repeat(20))
  assert.equal(s.above, 0, 'nothing of it is kept')
  write(s, '\x1b[?1049l done')
  assert.deepEqual([s.alternate, view(s).slice(0, 2)], [false, ['shell', '% vim done']])
  assert.equal(packed(s, 1).r, null, 'the style comes back too')
})

test('screen: styles and colours', () => {
  const runs = output => { const s = make(); write(s, output); return packed(s, 0).r && [...packed(s, 0).r] }
  assert.equal(runs('plain'), null)
  assert.deepEqual(runs('\x1b[1;31ma\x1b[0mb'), [1, BOLD, INDEXED | 1, 0, 2, 0, 0, 0])
  assert.deepEqual(runs('\x1b[94;103ma'), [1, 0, INDEXED | 12, INDEXED | 11])
  assert.deepEqual(runs('\x1b[38;5;208ma'), [1, 0, INDEXED | 208, 0])
  assert.deepEqual(runs('\x1b[38;2;1;2;3;4ma'), [1, UNDERLINE, RGB | 0x010203, 0], 'what follows a colour is read')
  assert.deepEqual(runs('\x1b[48:2::1:2:3;7ma'), [1, INVERSE, 0, RGB | 0x010203])
  assert.deepEqual(runs('\x1b[4:3ma\x1b[4:0mb'), [1, UNDERLINE, 0, 0, 2, 0, 0, 0])
  assert.deepEqual(runs('\x1b[58;5;9;1ma'), [1, BOLD, 0, 0])
  assert.deepEqual(runs('\x1b[42m\x1b[K'), [20, 0, 0, INDEXED | 2], 'erasing takes the colour behind the text')
  const s = make()
  write(s, 'a\x1b[8msecret\x1b[28mb')
  assert.equal(view(s)[0], 'a      b', 'hidden text cannot be copied')
})

test('screen: wide characters, marks and characters of several parts', () => {
  assert.deepEqual(['a', 'é', '日', '😀', '\u0301', '\u200d', '\u202e', '─', '한'].map(c => width(c.codePointAt(0))), [1, 1, 2, 2, 0, 0, 3, 1, 2])
  const s = shows('日本e\u0301x', ['日本e\u0301x'])
  assert.equal(s.x, 6)
  shows('1234567890123456789日', ['1234567890123456789', '日'])
  shows('日本\x1b[1;2Hx', [' x本'])
  shows('日本\x1b[1;3Hx', ['日x'])
  shows('日本\x1b[1;1H\x1b[P', [' 本'])
  for (const one of ['👩‍💻', '👍🏽', '🇷🇴']) { const t = shows(one + 'x', [one + 'x']); assert.equal(t.x, 3, one + ' has two cells') }
  shows('🇷🇴🇫🇷', ['🇷🇴🇫🇷'])
  shows('a\u202ebc\u2066d', ['abcd'])
  shows('a\u00adb', ['a-b'])
  shows('\x1b(0lqk\x1b(B', ['┌─┐'])
  shows('😀'.slice(0, 1), [])
  const cut = make()
  write(cut, '😀'.slice(0, 1))
  write(cut, '😀'.slice(1) + '!')
  assert.equal(view(cut)[0], '😀!', 'a character cut between two texts')
})

test('screen: answers hold nothing the output chose, and titles, links and the clipboard are dropped', () => {
  const s = make()
  write(s, 'ab\x1b[6n\x1b[5n\x1b[c\x1b[>c\x1b[18t\x1b[?2004h\x1b[?2004$p\x1b[?9999$p')
  assert.equal(s.answers(), '\x1b[1;3R\x1b[0n\x1b[?62;22c\x1b[>0;0;0c\x1b[8;5;20t\x1b[?2004;1$y\x1b[?9999;0$y')
  assert.equal(s.answers(), '')
  for (const quiet of ['\x1b]0;title\x07', '\x1b]52;c;aGk=\x1b\\', '\x1b]8;;https://example.com\x07', '\x1b]11;?\x07', '\x1bP$qm\x1b\\', '\x1bP+q544e\x1b\\', '\x1b_x\x1b\\', '\x1b^x\x1b\\', '\x1b[21t', '\x1b[>q', '\x05']) {
    const one = make()
    write(one, 'a' + quiet + 'b')
    assert.deepEqual([view(one)[0], one.answers()], ['ab', ''], JSON.stringify(quiet))
  }
  write(s, '\x1b[6n'.repeat(100000))
  assert.ok(s.answers().length <= 4096, 'answers do not pile up')
})

test('screen: a sequence may be cut anywhere', () => {
  const output = 'a\x1b[1;31mred\x1b[0m\x1b]0;t\x1b\\\x1b[2;2H日\u0301\x1b[?25l\x1b(0q\x1b(B😀'
  const whole = make(), parts = make()
  write(whole, output)
  for (let i = 0; i < output.length; i++) write(parts, output[i])
  assert.deepEqual([view(parts), parts.x, parts.y, parts.mode], [view(whole), whole.x, whole.y, whole.mode])
  shows('a\x1b[31\x18mb', ['amb'])
  shows('a\x1b]0;never\x1b[1;1Hb', ['b'], 20, 5)
})

test('screen: hostile output costs little time and memory', () => {
  const many = (part, size = 300000) => part.repeat(Math.ceil(size / part.length))
  const cases = { digits: '\x1b[' + many('9'), numbers: '\x1b[' + many('1;') + 'm', text: '\x1b]52;c;' + many('A'), scroll: many('\x1b[99999S', 60000), insert: many('\x1b[99999L\x1b[99999@', 60000), repeat: many('x\x1b[99999b', 60000), marks: 'a' + many('\u0301'), move: many('\x1b[99999;99999H\x1b[99999A\x1b[99999C'), tabs: many('\x1b[99999I\x1b[99999Z', 60000), reset: many('\x1bc', 20000) }
  for (const [name, output] of Object.entries(cases)) {
    const s = make(80, 24, 50), at = performance.now()
    write(s, output)
    assert.ok(performance.now() - at < 5000, name)
    assert.ok(s.above <= 50, name)
    for (const row of lines(s)) assert.ok(row.length <= 80 * 16, name)
  }
  const s = make(10, 2, 0)
  for (let i = 0; i < 20000; i++) write(s, '\r' + String.fromCharCode(97 + i % 26) + String.fromCodePoint(0x300 + i % 80, 0x300 + (i >> 5) % 80) + 'é\u0302')
  assert.match(view(s)[0], /^.\p{M}\p{M}é\u0302$/u, 'the table of long characters is cleaned and what is shown stays')
})

test('screen: another size cuts long lines again and loses no text', () => {
  const s = make(10, 4)
  write(s, 'abcdefghijklmnopqrstuvwxyz\r\n\x1b[32m日本日本日本\x1b[0m end\r\nshort\r\n% ')
  const all = () => lines(s).join('|').replace(/\|+$/, '')
  assert.equal(all(), 'abcdefghij|klmnopqrst|uvwxyz|日本日本日|本 end|short|% ')
  s.resize(26, 4)
  assert.equal(all(), 'abcdefghijklmnopqrstuvwxyz|日本日本日本 end|short|% ')
  assert.deepEqual([...packed(s, s.first + 1).r], [6, 0, INDEXED | 2, 0, 10, 0, 0, 0], 'the colours stay with their text')
  assert.deepEqual([s.x, view(s)[s.y]], [2, '% '])
  s.resize(5, 4)
  assert.equal(all(), 'abcde|fghij|klmno|pqrst|uvwxy|z|日本|日本|日本 |end|short|% ')
  s.resize(10, 4)
  assert.equal(all(), 'abcdefghij|klmnopqrst|uvwxyz|日本日本日|本 end|short|% ')
  s.resize(10, 2)
  assert.deepEqual([view(s), s.y], [['short', '% '], 1])
  s.resize(10, 5)
  assert.equal(view(s).at(-1), '% ', 'a full screen that grows takes lines back')
  const top = make(10, 5)
  write(top, '1\r\n2\r\n3\r\n4\r\n5\r\n6\x1b[H\x1b[2J% ')
  top.resize(10, 8)
  assert.deepEqual([view(top)[0], top.y], ['% ', 0], 'an emptied screen stays empty')
  const edge = make(4, 2)
  write(edge, 'abcd')
  edge.resize(8, 2)
  write(edge, 'e')
  assert.equal(view(edge)[0], 'abcde', 'the cursor at the edge goes on behind the text')
  const both = make(10, 4)
  write(both, 'shell\r\n% \x1b[?1049hfull')
  both.resize(6, 3)
  write(both, '\x1b[?1049lx')
  assert.deepEqual(view(both).slice(0, 2), ['shell', '% x'])
})

test('screen: a size that changes while a full-screen program runs brings the cursor back to its line', () => {
  for (const [cols, rows] of [[20, 10], [20, 3], [8, 5], [40, 9]]) {
    const s = make(20, 5)
    write(s, Array.from({ length: 12 }, (_, i) => 'line ' + i).join('\r\n') + '\r\n% vim\x1b[?1049hfull')
    s.resize(cols, rows)
    write(s, '\x1b[?1049lX')
    assert.deepEqual([view(s)[s.y], lines(s).filter(row => row.includes('X')).length], ['% vimX', 1], cols + ' by ' + rows)
  }
  const s = make(20, 5)
  write(s, 'a'.repeat(30) + '\r\n% \x1b7')
  s.resize(10, 5)
  write(s, '\x1b8X')
  assert.equal(view(s)[s.y], '% X', 'also a cursor the program saved itself')
})

test('screen: queries of old output are not answered', () => {
  const s = make(), old = text => { for (let i = 0; i < text.length;) i = s.feed(text, i, true) }
  old('a\x1b[6n\x1b[c\x1b[5n\x1b[18t\x1b[?2004$p')
  assert.equal(s.answers(), '')
  old('\x1b[6')
  write(s, 'n')
  assert.equal(s.answers(), '', 'the end of a sequence that began in it')
  write(s, '\x1b[6')
  old('n')
  assert.equal(s.answers(), '\x1b[1;2R')
  old('\x1b]0;title\x1b')
  write(s, '[6n\x1b[5n')
  assert.equal(s.answers(), '\x1b[0n')
})

test('screen: clear keeps the prompt, and ends a sequence that never ended', () => {
  const s = make()
  write(s, 'a\r\nb\r\n'.repeat(9) + '% ls\x1b]0;')
  s.clear(true)
  write(s, 'x')
  assert.deepEqual([s.above, view(s), s.x, s.y], [0, ['% lsx', '', '', '', ''], 5, 0])
  s.clear(false)
  assert.deepEqual([view(s).join(''), s.x, s.y], ['', 0, 0])
})

test('keys and pastes', () => {
  const key = (name, more) => keyText({ key: name, ...more })
  const ctrl = { ctrlKey: true }, shift = { shiftKey: true }, alt = { altKey: true }
  assert.deepEqual(['Enter', 'Tab', 'Escape', 'Backspace', 'ArrowUp', 'Home', 'F1', 'F5', 'Delete', 'PageUp'].map(name => key(name)), ['\r', '\t', '\x1b', '\x7f', '\x1b[A', '\x1b[H', '\x1bOP', '\x1b[15~', '\x1b[3~', '\x1b[5~'])
  assert.deepEqual([key('c', ctrl), key('C', ctrl), key(' ', ctrl), key('[', ctrl), key('_', ctrl), key('/', ctrl), key('с', { ...ctrl, code: 'KeyC' })], ['\x03', '\x03', '\0', '\x1b', '\x1f', '\x1f', '\x03'])
  assert.deepEqual([key('Tab', shift), key('ArrowLeft', shift), key('ArrowRight', ctrl), key('ArrowLeft', alt), key('Backspace', alt), key('F5', shift)], ['\x1b[Z', '\x1b[1;2D', '\x1b[1;5C', '\x1bb', '\x1b\x7f', '\x1b[15;2~'])
  assert.equal(keyText({ key: 'ArrowUp' }, true), '\x1bOA')
  assert.equal(keyText({ key: 'ArrowUp', shiftKey: true }, true), '\x1b[1;2A')
  for (const [name, more] of [['a'], ['æ', alt], ['Dead'], ['Shift'], ['Tab', ctrl], ['k', { metaKey: true }], ['Backspace', { metaKey: true }]]) assert.equal(key(name, more), null, name)
  assert.equal(pasteText('a\r\nb\nc\td'), 'a\rb\rc\td')
  assert.equal(pasteText('a\x03\x1b[201~b\x9b', true), '\x1b[200~a[201~b\x1b[201~')
})

const all = (node, name, out = []) => { for (const kid of node.children) { if ((kid.getAttribute('class') ?? kid.className ?? '').split(' ').includes(name)) out.push(kid); all(kid, name, out) } return out }
function page() {
  const env = tinyDom()
  globalThis.document = env.document
  return env
}
const wait = ms => new Promise(done => setTimeout(done, ms))
// A slice of reading ends after 8 ms of the clock. A Mac under load may take that long for a few letters, so a test of what
// happens at once has a clock that stands still until the test moves it. The real one comes back after the test.
const still = test => { let at = performance.now(); test.mock.method(performance, 'now', () => at); return ms => { at += ms } }
const base = { label: 'Terminal', scrollback: 100, labels: { exitHint: 'Press Control+Shift+Tab to leave the terminal' } }
function mounted(env, more = {}) {
  const sent = [], sizes = [], el = terminal({ ...base, onInput: data => sent.push(data), onResize: (cols, rows) => sizes.push([cols, rows]), ...more })
  env.document.body.append(el)
  const probe = all(el, 'ui-term-probe')[0], port = all(el, 'ui-term-view')[0]
  const size = (width, height) => { env.resize([probe, 17, 700], [port, height, width]); env.frame() }
  return { el, sent, sizes, size, input: all(el, 'ui-term-input')[0], rows: () => all(el, 'ui-term-row').map(row => row.textContent), cursor: all(el, 'ui-term-cursor')[0] }
}

test('surface: the size is told when it changed, never while hidden and never below the least', () => {
  const env = page(), t = mounted(env, { minCols: 24, minRows: 2 })
  t.size(0, 0)
  assert.deepEqual(t.sizes, [], 'hidden')
  t.size(700, 170)
  assert.deepEqual(t.sizes, [[100, 10]])
  t.size(703, 175)
  t.size(0, 0)
  t.size(703, 175)
  assert.equal(t.sizes.length, 1)
  t.size(70, 17)
  assert.deepEqual(t.sizes.at(-1), [24, 2])
  t.el.dispose()
})

test('surface: a small piece is read at once and drawn in the next frame, only where it changed', async test => {
  still(test)
  const env = page(), t = mounted(env)
  t.size(700, 170)
  let done = 0
  const bytes = new TextEncoder().encode('caf\u00e9 \x1b[1;31mred\x1b[0m')
  t.el.write(bytes.subarray(0, 4), () => done++)
  t.el.write(bytes.subarray(4), () => done++)
  assert.equal(done, 2)
  env.frame()
  assert.equal(t.rows()[0], 'café red', 'a character cut between two chunks')
  assert.equal(env.count.frames.length, 0, 'nothing is drawn while nothing happens')
  t.el.write('\r\nsecond')
  env.count.created = 0
  env.frame()
  assert.equal(env.count.created, 0, 'no element is made for a changed row')
  assert.deepEqual(t.rows().slice(0, 2), ['café red', 'second'])
  t.el.dispose()
  assert.equal(env.observers.size, 0)
  t.el.write('late', () => done++)
  assert.equal(done, 2, 'nothing after dispose')
})

test('surface: a lot is read in slices without frames, in order, and the host hears when', async () => {
  const env = page(), t = mounted(env)
  t.size(700, 170)
  const order = [], chunk = 'a line of the build\r\n'.repeat(20000)
  for (let i = 0; i < 6; i++) t.el.write(chunk, () => order.push(i))
  t.el.clear()
  t.el.write('end', () => order.push('end'))
  const until = performance.now() + 20000
  while (order.length < 7 && performance.now() < until) await wait(5)
  assert.deepEqual(order, [0, 1, 2, 3, 4, 5, 'end'])
  assert.ok(env.count.frames.filter(Boolean).length <= 1, 'one frame is asked for')
  env.frame()
  assert.deepEqual(t.rows().filter(Boolean), ['end'], 'clear stands at its place among the output')
  t.el.dispose()
})

test('surface: a host that writes in onInput or in done does not go around in circles', async () => {
  const env = page()
  let t, left = 500
  t = mounted(env, { onInput: data => t.el.write(data === '\x1b[1;1R' ? 'asked ' : data) })
  t.size(700, 170)
  t.el.write('\x1b[6n')
  const more = () => { if (left--) t.el.write('.', more) }
  t.el.write('go', more)
  while (left > 0) await wait(1)
  env.frame()
  assert.match(t.rows().join(''), /^asked go\.{500}$/)
  t.el.dispose()
})

test('surface: old output written again gets no answers, and keys still pass', test => {
  still(test)
  const env = page(), t = mounted(env)
  t.size(700, 170)
  let done = 0
  t.el.write('old\x1b[6n\x1b[c', () => done++, { replay: true })
  t.el.write(new TextEncoder().encode('\x1b[5n\x1b['), () => done++, { replay: true })
  t.input.value = 'x'
  t.input.dispatchEvent({ type: 'input' })
  t.el.write('6n')
  assert.deepEqual([t.sent, done], [['x'], 2])
  t.el.write('\x1b[6n')
  assert.deepEqual(t.sent, ['x', '\x1b[1;4R'])
  t.el.dispose()
})

test('surface: a long paste comes in pieces of at most 4 KB, never cut in a character or in its wrapping', () => {
  const env = page(), t = mounted(env)
  t.size(700, 170)
  t.el.write('\x1b[?2004h')
  for (const text of ['a'.repeat(4096 * 2 - 9), 'a'.repeat(4096 - 8), '日😀é'.repeat(3000), 'short']) {
    t.sent.length = 0
    t.el.dispatchEvent({ type: 'paste', clipboardData: { getData: () => text }, preventDefault() {} })
    assert.equal(t.sent.join(''), '\x1b[200~' + text + '\x1b[201~')
    for (const part of t.sent) assert.ok(Buffer.byteLength(part) <= 4096 && part.isWellFormed())
    assert.ok(t.sent.at(-1).endsWith('\x1b[201~'))
  }
  t.el.dispose()
})

test('surface: scrolling while output arrives, and a terminal put at another place', test => {
  still(test)
  const env = page(), t = mounted(env), port = all(t.el, 'ui-term-view')[0], more = n => t.el.write('line\r\n'.repeat(n))
  t.size(700, 170)
  more(50)
  env.frame()
  const end = port.scrollTop
  port.scrollTop = 100
  port.dispatchEvent({ type: 'scroll' })
  env.frame()
  port.dispatchEvent({ type: 'animationstart', animationName: 'ui-term-blink' })
  port.scrollTop = 0
  port.dispatchEvent({ type: 'animationstart', animationName: 'ui-term-placed' })
  assert.equal(port.scrollTop, 100, 'the place is put back')
  // The end the reader reaches is the one that is drawn. Two more lines were read since then.
  more(2)
  port.scrollTop = end
  port.dispatchEvent({ type: 'scroll' })
  env.frame()
  assert.equal(port.scrollTop, end + 2 * 17, 'it goes on with the output')
  t.el.dispose()
})

test('surface: text without a colour can be read on the first 16 colours in both schemes', () => {
  const env = page(), t = mounted(env)
  t.size(700, 170)
  t.el.write('\x1b[40ma\x1b[47mb\x1b[103mc\x1b[48;5;200md\x1b[31;40me')
  env.frame()
  const looks = all(t.el, 'ui-term-fill').map(one => /^color:([^;]*);/.exec(one.style.cssText)?.[1])
  assert.deepEqual(looks, ['var(--ui-term-fill-15)', 'var(--ui-term-fill-0)', 'var(--ui-term-fill-0)', undefined, 'var(--ui-term-1)'])
  t.el.dispose()
})

test('surface: Undo and Redo send nothing', () => {
  const env = page(), t = mounted(env)
  t.size(700, 170)
  t.input.value = 'ls'
  t.input.dispatchEvent({ type: 'input', inputType: 'historyRedo' })
  assert.deepEqual([t.sent, t.input.value], [[], ''])
  t.el.dispose()
})

test('surface: names, the way out, and the end of the session', async () => {
  const env = page(), t = mounted(env)
  t.size(700, 170)
  const hint = all(t.el, 'ui-term-hint')[0]
  assert.deepEqual([t.input.getAttribute('aria-label'), t.input.getAttribute('aria-describedby'), hint.textContent], ['Terminal', hint.id, base.labels.exitHint])
  assert.equal(t.cursor.getAttribute('data-shape'), 'block')
  t.el.write('\x1b[5 q')
  env.frame()
  assert.deepEqual([t.cursor.getAttribute('data-shape'), t.cursor.getAttribute('data-blink')], ['bar', 'true'])
  t.input.value = 'ls'
  t.input.dispatchEvent({ type: 'input' })
  assert.deepEqual([t.sent, t.input.value], [['ls'], ''])
  t.el.update({ readOnly: true })
  await wait(0)
  t.el.write('\x1b[6n')
  t.input.value = 'x'
  t.input.dispatchEvent({ type: 'input' })
  env.frame()
  assert.deepEqual([t.sent, t.cursor.getAttribute('data-shape'), t.input.getAttribute('aria-describedby')], [['ls'], 'none', null])
  t.el.dispose()
})

test('surface: a drawing the program announced is shown when it is finished', async test => {
  const pass = still(test)
  const env = page(), t = mounted(env)
  t.size(700, 170)
  t.el.write('\x1b[?2026hhalf')
  env.frame()
  assert.equal(t.rows()[0], '')
  t.el.write(' done\x1b[?2026l')
  env.frame()
  assert.equal(t.rows()[0], 'half done')
  t.el.write('\x1b[?2026h never')
  env.frame()
  pass(170)
  env.frame()
  assert.equal(t.rows()[0], 'half done never', 'but it is not waited for without end')
  t.el.dispose()
})

test('surface: a program that announces one drawing after the other is still drawn', async () => {
  const env = page(), t = mounted(env)
  t.size(700, 170)
  let seen = 0
  for (let i = 0; i < 30; i++) {
    t.el.write('\x1b[?2026l\x1b[?2026h\x1b[Hpicture ' + i)
    env.frame()
    if (t.rows()[0] !== '') seen++
    await wait(12)
  }
  assert.ok(seen > 0, 'the end of one and the start of the next came in one piece')
  t.el.dispose()
})

test('React: the server gives the frame of the terminal', { skip: deps ? false : 'react-dom is not installed' }, async () => {
  const need = createRequire(join(deps, 'x.js')), React = need('react'), { renderToStaticMarkup } = need('react-dom/server')
  const { react } = await import('./ui/lib/core.js')
  const html = renderToStaticMarkup(React.createElement(react(definition, React), { ...base, onInput() {}, onResize() {}, className: 'mine', id: 't' }))
  assert.match(html, /^<div id="t" class="ui-terminal mine" role="group" aria-label="Terminal">/)
  assert.match(html, /<textarea[^>]*aria-describedby="[^"]+-hint"/)
  assert.match(html, /Press Control\+Shift\+Tab to leave the terminal/)
})

test('rows stay in the flow: else a double click in WebKit takes the first word of the next line too', () => {
  const css = readFileSync(new URL('./ui/lib/terminal.css', import.meta.url), 'utf8')
  assert.match(css, /\.ui-term-row \{ position: relative;/)
})

test('the screen needs no page, and nothing of the output is ever read as HTML', () => {
  const read = file => readFileSync(new URL('./ui/lib/' + file, import.meta.url), 'utf8').replace(/^\s*\/\/.*$/gm, '')
  assert.doesNotMatch(read('terminal-screen.js'), /\bdocument\b|\bwindow\b|setTimeout|performance|requestAnimationFrame/)
  assert.doesNotMatch(read('terminal.js'), /innerHTML|insertAdjacentHTML|clipboard\.write/)
})
