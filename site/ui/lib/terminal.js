// Terminal. The surface of a process: it draws its output, and turns keys, pastes and the pointer into its input.
// terminal-screen.js reads the output and keeps the lines. This file feeds it in slices of time, draws the rows in
// view once per frame, and holds what needs a page. One definition on core.js. Styles are in terminal.css.
import { dom } from './core.js'
import { cls } from './spinner.js'
import { BOLD, characters, DIM, INDEXED, INVERSE, ITALIC, RGB, sameLine, screen, steady, STRIKE, UNDERLINE } from './terminal-screen.js'

// Milliseconds of reading before the page gets its turn, bytes decoded at once, letters in the measured text, the longest
// wait for the end of a drawing the program announced, the wait before new output is spoken, the most lines spoken and the most bytes sent at once.
const SLICE = 8, PIECE = 32768, PROBE = 100, HELD = 150, SPEAK = 500, SPOKEN = 12, MOST = 4096
const LEVELS = [0, 95, 135, 175, 215, 255]
const SHAPES = ['block', 'block', 'block', 'line', 'line', 'bar', 'bar']
const TABBABLE = 'a[href], button, input, select, textarea, summary, iframe, [tabindex], [contenteditable]'
const now = () => performance.now()

/** What a key sends, or null for a key that types text or is not for the process. */
export function keyText(event, arrows = false) {
  const { key, shiftKey: shift, altKey: alt, ctrlKey: ctrl } = event, held = 1 + (shift ? 1 : 0) + (alt ? 2 : 0) + (ctrl ? 4 : 0)
  if (event.metaKey) return null
  if (key.length === 1) {
    if (!ctrl || alt) return null
    // With a layout of other letters Control still means the key at its place.
    const letter = key.charCodeAt(0) < 128 ? key.toUpperCase() : /^Key[A-Z]$/.test(event.code) ? event.code[3] : ''
    if (letter === ' ' || letter === '2') return '\0'
    if (letter === '/' || letter === '-') return '\x1f'
    return letter >= '@' && letter <= '_' ? String.fromCharCode(letter.charCodeAt(0) & 31) : null
  }
  const direct = { Enter: '\r', Tab: ctrl ? null : shift ? '\x1b[Z' : '\t', Escape: '\x1b', Backspace: ctrl ? '\b' : '\x7f' }[key]
  if (direct !== undefined) return direct && alt ? '\x1b' + direct : direct
  if (alt && held === 3 && (key === 'ArrowLeft' || key === 'ArrowRight')) return key === 'ArrowLeft' ? '\x1bb' : '\x1bf'
  const letter = { ArrowUp: 'A', ArrowDown: 'B', ArrowRight: 'C', ArrowLeft: 'D', Home: 'H', End: 'F', F1: 'P', F2: 'Q', F3: 'R', F4: 'S' }[key]
  if (letter) return held > 1 ? '\x1b[1;' + held + letter : (arrows || letter > 'O' ? '\x1bO' : '\x1b[') + letter
  const number = { Insert: 2, Delete: 3, PageUp: 5, PageDown: 6, F5: 15, F6: 17, F7: 18, F8: 19, F9: 20, F10: 21, F11: 23, F12: 24 }[key]
  return number ? '\x1b[' + number + (held > 1 ? ';' + held : '') + '~' : null
}
/** Pasted text as keys would send it. Control characters are taken out, so a paste can neither press keys nor end itself. */
export const pasteText = (text, wrapped) => {
  const clean = text.replace(/\r\n?|\n/g, '\r').replace(/[\0-\x08\x0a-\x0c\x0e-\x1f\x7f-\x9f]/g, '')
  return wrapped ? '\x1b[200~' + clean + '\x1b[201~' : clean
}

// The first 16 colours are tokens. Black and white on a colour of their own stay black and white in both schemes.
function colour(value, fill, on) {
  if (value & RGB) return 'rgb(' + (value >> 16 & 255) + ' ' + (value >> 8 & 255) + ' ' + (value & 255) + ')'
  const i = value & 255
  if (i < 16) return 'var(--ui-term-' + (fill || (on && (i === 0 || i === 7 || i === 15)) ? 'fill-' : '') + i + ')'
  if (i > 231) { const grey = (i - 232) * 10 + 8; return 'rgb(' + grey + ' ' + grey + ' ' + grey + ')' }
  return 'rgb(' + LEVELS[Math.floor((i - 16) / 36)] + ' ' + LEVELS[Math.floor((i - 16) / 6) % 6] + ' ' + LEVELS[(i - 16) % 6] + ')'
}
function css(style, fg, bg) {
  let text = '', front = fg ? colour(fg, false, bg) : '', back = bg ? colour(bg, true) : ''
  if (style & INVERSE) {
    front = bg ? colour(bg, false, true) : 'var(--ui-term-ground)'
    back = fg ? colour(fg, true) : 'var(--ui-term-ink)'
  }
  // Text without a colour of its own, on one of the first 16: they are the same in both schemes, and so is black or white on them.
  else if (!fg && bg & INDEXED && (bg & 255) < 16) front = 'var(--ui-term-fill-' + ((bg & 255) === 7 || (bg & 255) > 8 ? 0 : 15) + ')'
  if (style & DIM) front = 'color-mix(in srgb, ' + (front || 'var(--ui-term-ink)') + ' var(--ui-term-dim), transparent)'
  if (front) text += 'color:' + front + ';'
  if (back) text += 'background-color:' + back + ';'
  if (style & BOLD) text += 'font-weight:700;'
  if (style & ITALIC) text += 'font-style:italic;'
  if (style & (UNDERLINE | STRIKE)) text += 'text-decoration-line:' + (style & UNDERLINE ? 'underline' : '') + (style & STRIKE ? ' line-through' : '')
  return text
}
/** Draws a packed line into its row: text, and spans where the style changes or the font has no letter of one cell. */
function paint(el, line) {
  const doc = el.ownerDocument, text = line.t
  if (!line.r && !line.odd) {
    const kid = el.firstChild
    if (kid && kid.nodeType === 3 && !kid.nextSibling) kid.data = text
    else el.replaceChildren(doc.createTextNode(text))
    return
  }
  const runs = line.r ?? [text.length, 0, 0, 0], out = []
  let from = 0, kind = '', k = 0
  const put = (to, wide) => {
    if (to <= from) return
    const look = css(runs[k + 1], runs[k + 2], runs[k + 3]), node = doc.createTextNode(text.slice(from, to))
    from = to
    if (!look && !kind) return void out.push(node)
    const span = doc.createElement('span'), fill = runs[k + 3] || runs[k + 1] & INVERSE
    if (kind || fill) span.className = (kind + (fill ? ' ui-term-fill' : '')).trim()
    span.style.cssText = look + (wide === 2 ? ';inline-size:calc(var(--ui-term-cell) * 2)' : '')
    span.appendChild(node)
    out.push(span)
  }
  const next = at => { while (k + 4 < runs.length && runs[k] <= at) { put(runs[k], 1); k += 4 } }
  if (!line.odd) next(text.length - 1)
  else characters(text, (start, end, wide) => {
    next(start)
    const cp = text.codePointAt(start), whole = end - start === 1
    const now = whole && steady(cp) ? '' : whole && cp >= 0x2500 && cp <= 0x259f ? 'ui-term-box' : 'ui-term-char'
    if (now !== kind || now === 'ui-term-char') { put(start, 1); kind = now }
    if (now === 'ui-term-char') { put(end, wide); kind = '' }
  })
  put(text.length, 1)
  el.replaceChildren(...out)
}

export function make(self) {
  const s = screen({ cols: 80, rows: 24, scrollback: self.props.scrollback })
  // What waits to be read, and what is known of the page. top and the sizes are kept here, so a frame reads no layout.
  let queue = [], next = 0, busy = false, posted = false, turn = 0, spent = 0, dead = false
  let el = null, view = null, size = null, list = null, caret = null, cursor = null, input = null, live = null, doc = null
  let cell = 0, high = 0, wide = 0, tall = 0, pad = 0, shown = false, reported = '', known = {}
  let rows = [], origin = 0, first = 0, generation = 0, stick = true, top = 0, end = 0, frame = 0, extra = null
  let dragging = false, pressed = -1, turned = 0, wheeling = false, held = 0, drawn = {}
  let timer = 0, typed = false, mark = { n: 0, x: 0, generation: 0 }
  const decoder = new TextDecoder

  // Reading. A small piece is read at once, so what is typed is on the screen in the next frame. More is read in slices,
  // and a message brings the next one: unlike frames and timers it also arrives while the window is hidden.
  function read(until) {
    busy = true
    try {
      while (next < queue.length && !dead) {
        const it = queue[next]
        if (it.clear) s.clear(!self.props.readOnly)
        else if (it.i < it.text.length) { it.i = s.feed(it.text, it.i, it.old); answer() }
        else if (it.bytes && it.at < it.bytes.length) { it.text = decoder.decode(it.bytes.subarray(it.at, it.at += PIECE), { stream: true }); it.i = 0; continue }
        if (it.clear || (it.i >= it.text.length && !(it.bytes && it.at < it.bytes.length))) {
          queue[next++] = null
          if (next > 256 && next * 2 > queue.length) { queue = queue.slice(next); next = 0 }
          it.done?.()
        }
        if (now() >= until) break
      }
    } finally {
      busy = false
      if (next === queue.length) { queue = []; next = 0 } else later()
      change()
      if (el && !timer) timer = setTimeout(speak, SPEAK)
    }
  }
  function later() {
    if (posted || dead) return
    posted = true
    const { port1, port2 } = new MessageChannel
    port1.onmessage = () => { port1.close(); posted = false; read(now() + SLICE) }
    port2.postMessage(0)
  }
  function add(it) {
    if (dead) return
    queue.push(it)
    if (busy || posted) return
    const at = now()
    if (at - turn > 16) { turn = at; spent = 0 }
    if (spent >= SLICE) return later()
    read(at + SLICE - spent)
    spent += now() - at
  }
  function answer() {
    const text = s.answers()
    if (text) send(text)
  }
  // In pieces of at most 4 KB. A character stays whole, and so does the sequence at the end of a paste.
  function send(text) {
    for (let from = 0, to; from < text.length && !self.props.readOnly; from = to) {
      to = text.length
      if ((to - from) * 3 > MOST) {
        let size = 0
        for (to = from; to < text.length; to += text.codePointAt(to) > 0xffff ? 2 : 1) {
          const cp = text.codePointAt(to)
          size += cp < 0x80 ? 1 : cp < 0x800 ? 2 : cp < 0x10000 ? 3 : 4
          if (size > MOST) break
        }
        const last = text.lastIndexOf('\x1b', to - 1)
        if (to < text.length && last > from && to - last < 8) to = last
      }
      self.props.onInput(text.slice(from, to))
    }
  }
  // At once and not in the next frame: a browser also scrolls to the caret of the field, and that would win.
  function toEnd() { stick = true; if (view && shown) view.scrollTop = s.above * high }
  // Text of the user: the view goes to the end, and the echo of the letters is not spoken.
  function type(text) {
    if (!text || self.props.readOnly) return
    toEnd()
    typed = true
    if (text.includes('\r')) { mark = here(); typed = false }
    send(text)
    change()
  }

  const change = () => { if (view && shown && !frame) frame = doc.defaultView.requestAnimationFrame(draw) }
  const rowOf = node => rows.find(row => row.el.contains(node))
  const packed = n => { const line = s.line(n); return line.c ? s.pack(line) : line }

  function draw() {
    frame = 0
    if (!view || !shown) return
    // Counted from the first frame that waited: a program that announces one drawing after the other is drawn too.
    if (s.mode.sync) {
      held ||= now()
      if (now() - held < HELD) return change()
    }
    held = 0
    const moved = s.first - first, above = s.above, count = above + s.rows, follow = stick && !dragging
    first = s.first
    if (generation !== s.generation) {
      generation = s.generation
      for (const row of rows) row.el.remove()
      rows = []
      origin = first
      if (!follow) top = Math.min(top, above * high)
    } else if (moved && !follow) top = Math.max(0, top - moved * high)
    if (first - origin > 100000) { origin = first; for (const row of rows) row.el.style.top = (row.n - origin) * high + 'px' }
    end = above * high
    put('size', tall + end + 'px', value => { size.style.height = value })
    put('list', (origin - first) * high + 'px', value => { list.style.top = value })
    if (follow) top = above * high
    if (follow || moved) put('top', top, value => { view.scrollTop = value })

    // The rows in view, some around them while the user scrolls, and both ends of the selection.
    const over = follow ? 0 : s.rows, a = first + Math.max(0, Math.floor(top / high) - over), b = first + Math.min(count, Math.ceil((top + tall) / high) + over)
    const want = new Set(extra), chosen = rows.length && (rows[0].n < a || rows[rows.length - 1].n >= b) && doc.getSelection()
    if (chosen && !chosen.isCollapsed) for (const node of [chosen.anchorNode, chosen.focusNode]) { const row = node && rowOf(node); if (row && row.n >= first) want.add(row.n) }
    for (let n = a; n < b; n++) want.add(n)
    extra = null
    const old = new Map
    for (const row of rows) want.has(row.n) && row.n < first + count ? old.set(row.n, row) : row.el.remove()
    let place = list.firstChild
    rows = [...want].sort((x, y) => x - y).map(n => {
      let row = old.get(n)
      if (!row) {
        row = { n, el: doc.createElement('div'), line: null, v: 0, p: null }
        row.el.className = 'ui-term-row'
        row.el.style.top = (n - origin) * high + 'px'
      }
      const line = s.line(n)
      if (row.line !== line || row.v !== line.v) {
        const p = line.c ? s.pack(line) : line
        if (!row.p || !sameLine(row.p, p)) paint(row.el, p)
        row.line = line; row.v = line.v; row.p = p
      }
      if (row.el === place) place = place.nextSibling
      else list.insertBefore(row.el, place)
      return row
    })

    const { text, cells } = s.under, mode = s.mode, on = mode.cursor && !self.props.readOnly
    put('caret', 'translate(' + s.x * cell + 'px, ' + (above + s.y) * high + 'px)', value => { 
      caret.style.transform = value
      // A cursor that moves is seen: its blinking starts again.
      // After twenty seconds without a move it stands still; the next move starts it once more.
      if (cursor.getAttribute('data-blink') !== 'true' || !el.hasAttribute('data-focus')) return
      const blink = cursor.getAnimations()[0]
      if (blink) blink.currentTime = 0
      else { cursor.style.animationName = 'none'; void cursor.offsetWidth; cursor.style.animationName = '' }
    })
    put('under', on ? text : '', value => cursor.replaceChildren(doc.createTextNode(value)))
    put('cells', cells, value => { cursor.style.inlineSize = 'calc(var(--ui-term-cell) * ' + value + ')' })
    put('shape', on ? SHAPES[mode.shape] : 'none', value => cursor.setAttribute('data-shape', value))
    put('blink', mode.shape % 2 === 1, value => cursor.setAttribute('data-blink', String(value)))
    listenWheel()
  }
  function put(key, value, write) { if (drawn[key] !== value) { drawn[key] = value; write(value) } }

  // Speech. What was written since the last time, unless it is a lot, a full-screen program or the echo of letters.
  const here = () => ({ n: s.first + s.above + s.y, x: s.x, generation: s.generation })
  function speak() {
    timer = 0
    const from = mark, to = mark = here(), echo = typed
    typed = false
    if (!live || !shown || s.alternate || from.generation !== to.generation || from.n < s.first || to.n < from.n || to.n - from.n > SPOKEN || (echo && to.n === from.n)) return
    let text = ''
    for (let n = from.n; n <= to.n; n++) {
      const line = packed(n), at = cells => { let i = 0, used = 0; if (!line.odd) return cells; characters(line.t, (start, end, wide) => { if (used < cells) { used += wide; i = end } }); return i }
      text += line.t.slice(n === from.n ? at(from.x) : 0, n === to.n ? at(to.x) : undefined) + (line.w ? '' : '\n')
    }
    text = text.trim()
    if (text) live.replaceChildren(doc.createTextNode(text))
  }

  // Size. The numbers come with the notice of the browser, which arrives at most once per frame.
  function measure() {
    shown = wide > 0 && tall > 0 && cell > 0
    if (!shown) return
    const p = self.props, cols = Math.max(p.minCols, Math.floor(wide / cell + .001)), lines = Math.max(p.minRows, Math.floor(tall / high + .001))
    el.style.setProperty('--ui-term-cell', cell + 'px')
    size.style.minWidth = list.style.minWidth = cols * cell > wide + 1 ? cols * cell + 'px' : ''
    if (cols !== s.cols || lines !== s.rows) { s.resize(cols, lines); mark = here() }
    if (reported !== cols + 'x' + lines) { reported = cols + 'x' + lines; p.onResize(cols, lines) }
    change()
  }
  function sized(entries) {
    const was = high
    for (const { target, contentRect: box } of entries) {
      if (target === view) { wide = box.width; tall = box.height; pad = box.left || 0 }
      else if (box.width) { cell = box.width / PROBE; high = box.height }
    }
    if (was && was !== high) { for (const row of rows) row.el.remove(); rows = [] }
    drawn = {}
    measure()
  }

  // The selection as text of the lines, so also of the rows between its ends that are not drawn.
  function point(node, offset) {
    if (node === list) return offset < rows.length ? { n: rows[offset].n, x: 0 } : { n: rows[rows.length - 1].n, x: Infinity }
    const row = rowOf(node)
    if (!row) return null
    const range = doc.createRange()
    range.setStart(row.el, 0)
    range.setEnd(node, offset)
    return { n: row.n, x: range.toString().length }
  }
  function chosenText() {
    const chosen = doc.getSelection()
    if (!chosen?.rangeCount || chosen.isCollapsed) return null
    const range = chosen.getRangeAt(0), a = point(range.startContainer, range.startOffset), b = point(range.endContainer, range.endOffset)
    if (!a || !b) return null
    let text = ''
    for (let n = Math.max(a.n, s.first); n <= b.n; n++) {
      if (n === b.n && !b.x && n > a.n) break
      const line = packed(n), part = line.t.slice(n === a.n ? a.x : 0, n === b.n ? b.x : undefined)
      text += line.w ? part : part.trimEnd() + (n < b.n ? '\n' : '')
    }
    return text
  }
  function chooseAll() {
    extra = [s.first, s.first + s.above + s.rows - 1]
    doc.defaultView.cancelAnimationFrame(frame)
    draw()
    view.focus({ preventScroll: true })
    const range = doc.createRange(), chosen = doc.getSelection()
    range.setStart(rows[0].el, 0)
    range.setEnd(rows[rows.length - 1].el, rows[rows.length - 1].el.childNodes.length)
    chosen.removeAllRanges()
    chosen.addRange(range)
  }

  // To the tab this terminal is in, else to the control before it, else to the one after it.
  function leave() {
    const panel = el.closest('[role=tabpanel]'), tab = panel && doc.getElementById(panel.getAttribute('aria-labelledby') || ' ')
    const all = tab ? [] : [...doc.querySelectorAll(TABBABLE)].filter(one => one.tabIndex >= 0 && !one.disabled && !el.contains(one) && !one.closest('[inert]') && one.getClientRects().length)
    const before = all.filter(one => one.compareDocumentPosition(el) & 4)
    const to = tab || before[before.length - 1] || all[0]
    to ? to.focus() : doc.activeElement?.blur()
  }
  const focus = options => input?.focus({ preventScroll: true, ...options })
  function scrollTo(value) { view.scrollTop = value }

  function keydown(event) {
    if (event.defaultPrevented || event.isComposing || event.keyCode === 229) return
    const { key, shiftKey: shift } = event, ended = self.props.readOnly
    if (event.metaKey) {
      if (key === 'a' && !event.ctrlKey && !event.altKey) { event.preventDefault(); chooseAll() }
      else if (key === 'v') focus()
      return
    }
    if (key === 'Tab' && shift && event.ctrlKey) { event.preventDefault(); return leave() }
    if ((shift || ended) && !s.alternate) {
      const to = { PageUp: top - tall + high, PageDown: top + tall - high, Home: 0, End: s.above * high, ...(ended ? { ArrowUp: top - high, ArrowDown: top + high } : null) }[key]
      if (to !== undefined) { event.preventDefault(); return scrollTo(to) }
    }
    if (ended) return
    const text = keyText(event, s.mode.arrows)
    if (text !== null && text !== undefined) { event.preventDefault(); if (event.target !== input) focus(); type(text) }
    // After a selection the rows have the focus. The key that is pressed now types into the field.
    else if (event.target !== input && (key.length === 1 || key === 'Dead')) focus()
  }
  // Typed text comes through the field, so input methods, dead keys and dictation work. It is empty between the letters.
  function flush() {
    const text = input.value
    input.value = ''
    type(text.replace(/\r\n?|\n/g, '\r'))
  }
  function paste(event) {
    const text = event.clipboardData?.getData('text/plain')
    event.preventDefault()
    if (!text || self.props.readOnly) return
    const { onPaste } = self.props, sent = onPaste ? onPaste(text) : text
    if (sent) type(pasteText(sent, s.mode.paste))
  }

  // The pointer goes to a program that asks for it. Shift keeps it for the selection.
  const takes = event => s.mode.mouse && s.mode.sgr && !event.shiftKey && !self.props.readOnly
  function report(event, button, down) {
    const box = view.getBoundingClientRect(), clamp = (value, most) => Math.max(1, Math.min(most, value + 1))
    const x = clamp(Math.floor((event.clientX - box.left - pad) / cell), s.cols), y = clamp(Math.floor((event.clientY - box.top + top - s.above * high) / high), s.rows)
    const code = button + (event.altKey ? 8 : 0) + (event.ctrlKey ? 16 : 0), text = '\x1b[<' + code + ';' + x + ';' + y + (down ? 'M' : 'm')
    if (button >= 32 && button < 64 && drawn.mouse === text) return
    drawn.mouse = text
    send(text)
  }
  function press(event) {
    if (event.button === 0 || takes(event)) {
      if (takes(event)) { event.preventDefault(); focus(); pressed = event.button; report(event, pressed, true) }
      else if (view.contains(event.target)) dragging = true
      else { event.preventDefault(); focus() }
    }
  }
  function move(event) {
    if (!takes(event) || s.mode.mouse === 1000 || (s.mode.mouse === 1002 && pressed < 0)) return
    report(event, 32 + (pressed < 0 ? 3 : pressed), true)
  }
  function release(event) {
    if (pressed >= 0) { const button = pressed; pressed = -1; if (s.mode.mouse && s.mode.sgr) report(event, button, false) }
    if (!dragging) return
    dragging = false
    if (doc.getSelection()?.isCollapsed ?? true) focus()
    change()
  }
  // Only while a program wants it: a page that listens to the wheel scrolls on the main thread.
  function listenWheel() {
    const wanted = !self.props.readOnly && !!((s.mode.mouse && s.mode.sgr) || (s.alternate && s.mode.wheel))
    if (wanted === wheeling) return
    wheeling = wanted
    wanted ? view.addEventListener('wheel', wheel, { passive: false }) : view.removeEventListener('wheel', wheel)
  }
  function wheel(event) {
    if (event.shiftKey || event.ctrlKey) return
    event.preventDefault()
    turned += event.deltaMode ? event.deltaY * high : event.deltaY
    const steps = Math.trunc(turned / high)
    if (!steps) return
    turned -= steps * high
    const times = Math.min(Math.abs(steps), s.rows)
    if (takes(event)) for (let i = 0; i < times; i++) report(event, steps < 0 ? 64 : 65, true)
    else send(((s.mode.arrows ? '\x1bO' : '\x1b[') + (steps < 0 ? 'A' : 'B')).repeat(times))
  }
  function scrolled() {
    if (!shown) return
    const at = view.scrollTop
    if (at === top) return
    drawn.top = top = at
    // The end that is drawn: lines that were read since then are not in the page yet.
    if (!dragging) stick = at >= end - high / 2
    change()
  }
  // A terminal that was put at another place of the page has lost its scroll position, without a scroll event or
  // another size. An animation that shows nothing begins again there and tells it.
  function placed(event) { if (event.animationName === 'ui-term-placed' && shown && view.scrollTop !== top) view.scrollTop = top }
  function focused(event) {
    const on = event.type === 'focusin'
    if (el.contains(event.relatedTarget)) return
    if (!on && doc.activeElement && el.contains(doc.activeElement)) return
    el.toggleAttribute('data-focus', on)
    if (s.mode.focus) send(on ? '\x1b[I' : '\x1b[O')
  }

  return {
    attach(root) {
      el = root
      doc = el.ownerDocument
      ;[view, live] = el.children
      ;[size, list, caret] = view.children
      ;[cursor, input] = caret.children
      const probe = size.firstElementChild, gone = new AbortController, listen = (target, type, fn) => target.addEventListener(type, fn, { signal: gone.signal })
      listen(el, 'keydown', keydown)
      // Undo and redo would bring back letters that were sent before.
      listen(input, 'input', event => { if (/^history/.test(event.inputType)) input.value = ''; else if (!event.isComposing) flush() })
      listen(input, 'compositionstart', () => { toEnd(); caret.setAttribute('data-composing', ''); change() })
      listen(input, 'compositionend', () => { caret.removeAttribute('data-composing'); flush() })
      listen(el, 'paste', paste)
      listen(el, 'copy', event => { const text = chosenText(); if (text !== null) { event.clipboardData.setData('text/plain', text); event.preventDefault() } })
      listen(el, 'mousedown', press)
      listen(view, 'mousemove', move)
      listen(doc, 'mouseup', release)
      listen(view, 'scroll', scrolled)
      listen(view, 'animationstart', placed)
      listen(el, 'focusin', focused)
      listen(el, 'focusout', focused)
      const observer = new doc.defaultView.ResizeObserver(sized)
      observer.observe(view)
      observer.observe(probe)
      drawn = {}
      return () => {
        observer.disconnect()
        gone.abort()
        if (wheeling) { view.removeEventListener('wheel', wheel); wheeling = false }
        if (frame) doc.defaultView.cancelAnimationFrame(frame)
        clearTimeout(timer)
        list.replaceChildren()
        rows = []
        frame = timer = 0
        shown = dragging = false
        el = view = input = live = null
        // The DOM form is gone for good. In React the same instance may be attached again, with its lines.
        if (self.dom) { dead = true; queue = [] }
      }
    },
    commit() {
      const p = self.props
      if (known.scrollback !== undefined && known.scrollback !== p.scrollback) { s.limit(p.scrollback); change() }
      if (known.minCols !== p.minCols || known.minRows !== p.minRows) measure()
      if (known.readOnly !== p.readOnly) change()
      known = p
    },
    handle: {
      write(data, done, options) {
        const old = !!options?.replay
        if (typeof data === 'string') add({ text: data, i: 0, done, old })
        // A copy, because the host may use its bytes again before they are read.
        else add({ text: '', i: 0, bytes: data.slice(), at: 0, done, old })
      },
      clear() { add({ clear: true }) },
      scrollToEnd() { toEnd(); change() },
      focus,
    },
  }
}

export function view(p, h, self) {
  const hint = self.id + '-hint'
  return h('div', { ref: self.root, id: p.id, className: cls('ui-terminal', p), role: 'group', 'aria-label': p.label, 'data-ended': p.readOnly ? '' : undefined },
    h('div', { key: 'v', className: 'ui-term-view', tabIndex: -1 },
      h('div', { className: 'ui-term-size', 'aria-hidden': 'true' }, h('span', { className: 'ui-term-probe' }, 'm'.repeat(PROBE))),
      h('div', { className: 'ui-term-rows' }),
      h('div', { className: 'ui-term-caret' },
        h('span', { className: 'ui-term-cursor', 'aria-hidden': 'true', 'data-shape': 'none' }),
        h('textarea', {
          className: 'ui-term-input', 'aria-label': p.label, 'aria-describedby': p.readOnly ? undefined : hint, readOnly: !!p.readOnly, tabIndex: 0, rows: 1, wrap: 'off',
          autoComplete: 'off', autoCorrect: 'off', autoCapitalize: 'off', spellCheck: 'false',
        }))),
    h('div', { key: 's', className: 'ui-term-said', 'aria-live': 'polite', 'aria-atomic': 'true' }),
    h('p', { key: 'h', id: hint, className: 'ui-term-hint' }, p.labels.exitHint))
}

/** The one definition. react-shell.js turns it into the React component. */
export const definition = { view, make, defaults: { readOnly: false, minCols: 2, minRows: 1 } }
export const terminal = /* @__PURE__ */ dom(definition)
