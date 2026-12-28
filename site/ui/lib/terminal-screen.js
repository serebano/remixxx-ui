// The screen of the terminal: it reads the output of a process and keeps the lines, without a page and without
// timers. terminal.js draws it and feeds it in slices. Every sequence costs a bounded amount of work and keeps a
// bounded amount of memory. What is not listed here is read to its end and dropped: window titles, links, the
// clipboard, colour changes and pictures among it.
//
// A line on the screen is three numbers per cell: the character with its style, the colour, the colour behind it.
// A line that leaves the screen becomes text with runs of style, which is small. n counts all lines from the
// first one ever kept, so a line keeps its number while others are dropped above it.
export const BOLD = 1, DIM = 2, ITALIC = 4, UNDERLINE = 8, INVERSE = 16, STRIKE = 64
const HIDDEN = 32, WIDE = 128 << 21, SPACER = 1, CODE = 0x1fffff, CLUSTERS = 0x110000
/** Colours are 0 for the default, INDEXED with a number from 0 to 255, or RGB with 24 bits. */
export const INDEXED = 1 << 24, RGB = 1 << 25
// The longest character in UTF-16 units. A flag of a region has 14, a family 11.
const LONGEST = 16, ANSWERS = 4096, WORK = 1 << 15
const GRAPHICS = '◆▒␉␌␍␊°±␤␋┘┐┌└┼⎺⎻─⎼⎽├┤┴┬│≤≥π≠£·'

// Cells a character takes: 0 joins the one before it, DROP is left out. Asked once per character.
const DROP = 3
const JOINS = /[\p{Mn}\p{Me}\u1160-\u11ff\u200c\u200d\ud7b0-\ud7ff\u{e0020}-\u{e007f}]/u, FORMAT = /[\p{Cf}\p{Zl}\p{Zp}]/u, PICTURE = /\p{Emoji_Presentation}/u
const WIDER = [0x1100, 0x115f, 0x2329, 0x232a, 0x2e80, 0x303e, 0x3041, 0x3247, 0x3250, 0x4dbf, 0x4e00, 0xa4c6, 0xa960, 0xa97c, 0xac00, 0xd7a3, 0xf900, 0xfaff,
  0xfe10, 0xfe19, 0xfe30, 0xfe6b, 0xff01, 0xff60, 0xffe0, 0xffe6, 0x16fe0, 0x18dff, 0x1aff0, 0x1b2ff, 0x1f200, 0x1f265, 0x20000, 0x3fffd]
let widths
function measure(cp) {
  const text = String.fromCodePoint(cp)
  if (JOINS.test(text)) return 0
  if (cp >= 0x2000 && FORMAT.test(text)) return DROP
  if (PICTURE.test(text)) return 2
  for (let i = 0; i < WIDER.length; i += 2) if (cp >= WIDER[i] && cp <= WIDER[i + 1]) return 2
  return 1
}
export function width(cp) {
  if (cp < 0x300) return 1
  if (cp >= 0x20000) return measure(cp)
  widths ||= new Uint8Array(0x20000).fill(255)
  const known = widths[cp]
  return known === 255 ? widths[cp] = measure(cp) : known
}
const region = cp => cp >= 0x1f1e6 && cp <= 0x1f1ff
/** Whether a character is drawn together with the one before it: marks, skin tones, flags and joined pictures. */
function joins(before, cp, wide) {
  if (wide === 0) return true
  if (cp < 0x1f000 && !before.endsWith('\u200d')) return false
  if (cp >= 0x1f3fb && cp <= 0x1f3ff) return /\p{Emoji_Modifier_Base}\ufe0f?$/u.test(before)
  if (region(cp)) return before.length === 2 && region(before.codePointAt(0))
  return before.endsWith('\u200d') && /\p{Extended_Pictographic}/u.test(String.fromCodePoint(cp))
}
/** Calls each(start, end, cells) for every character of a text, as they stand in the cells. */
export function characters(text, each) {
  let start = 0, wide = 0
  for (let i = 0; i < text.length;) {
    const cp = text.codePointAt(i), size = cp > 0xffff ? 2 : 1, w = width(cp)
    if (i && cp >= 0x300 && joins(text.slice(start, i), cp, w)) { i += size; continue }
    if (i) each(start, i, wide)
    start = i
    wide = w === 2 ? 2 : 1
    i += size
  }
  if (text) each(start, text.length, wide)
}
/** Characters that the code font has in the width of one cell: the text around them stays in the grid by itself. */
export const steady = cp => cp < 0x250 || (cp >= 0x391 && cp <= 0x3c9) || (cp >= 0x410 && cp <= 0x44f)

const sameRuns = (a, b) => {
  if (a === b) return true
  if (!a || !b || a.length !== b.length) return false
  for (let i = 0; i < a.length; i++) if (a[i] !== b[i]) return false
  return true
}
/** Two packed lines that look the same. */
export const sameLine = (a, b) => a.t === b.t && sameRuns(a.r, b.r)
// The runs of the part of a text from a to b. A run is [end, style, colour, colour behind it].
function cut(runs, a, b) {
  if (!runs) return null
  const out = []
  for (let i = 0, from = 0; i < runs.length && from < b; from = runs[i], i += 4) {
    if (runs[i] > a) out.push(Math.min(runs[i], b) - a, runs[i + 1], runs[i + 2], runs[i + 3])
  }
  return out.length > 4 || out[1] || out[2] || out[3] ? Uint32Array.from(out) : null
}
// One long line, given as the rows it was cut into, cut again for another width.
function wrap(group, cols) {
  let t = '', odd = false, runs = null
  if (group.some(row => row.r)) {
    const all = []
    let at = 0
    for (const row of group) {
      if (row.r) for (let i = 0; i < row.r.length; i += 4) all.push(at + row.r[i], row.r[i + 1], row.r[i + 2], row.r[i + 3])
      else if (row.t) all.push(at + row.t.length, 0, 0, 0)
      at += row.t.length
    }
    runs = all
  }
  t = group.map(row => row.t).join('')
  for (const row of group) odd ||= row.odd
  const ends = []
  if (odd) {
    let used = 0
    characters(t, (start, end, wide) => {
      if (used + wide > cols && used) { ends.push(start); used = 0 }
      used += wide
    })
  } else for (let i = cols; i < t.length; i += cols) ends.push(i)
  ends.push(t.length)
  let from = 0
  return ends.map((end, i) => {
    const row = { t: t.slice(from, end), r: cut(runs, from, end), w: i < ends.length - 1 || group[group.length - 1].w, odd, v: 0 }
    from = end
    return row
  })
}

export function screen(options) {
  let { cols, rows, scrollback } = options
  let units = new Uint16Array(cols * LONGEST)
  // Characters of more than one code point, by number. The table is cleaned when it is full.
  let names = [], numbers = new Map
  const fresh = () => ({ c: new Uint32Array(cols * 3), w: false, v: 0 })
  const made = n => Array.from({ length: n }, fresh)
  // The lines above the screen. `head` of them are gone and wait to be cut off together.
  let kept = [], head = 0, base = 0, generation = 0
  let lines = made(rows), cx = 0, cy = 0, pending = false, top = 0, bottom = rows - 1, saved = null
  let other = null, alt = false
  let style = 0, fg = 0, bg = 0, origin = false, autowrap = true, insert = false, newline = false
  let shift = 0, sets = [false, false], last = 0, stops, answer = '', work = 0
  const mode = { arrows: false, paste: false, mouse: 0, sgr: false, focus: false, wheel: true, cursor: true, shape: 0, sync: false }
  // The reader of sequences.
  const GROUND = 0, ESCAPE = 1, CONTROL = 2, STRING = 3, STRING_END = 4
  let state = GROUND, count = 0, prefix = 0, middle = 0, high = 0, mute = false
  const P = new Int32Array(32), S = new Uint8Array(32)

  const reset = () => { stops = new Uint8Array(cols); for (let x = 8; x < cols; x += 8) stops[x] = 1 }
  reset()

  const nameOf = code => code >= CLUSTERS ? names[code - CLUSTERS] : String.fromCodePoint(code || 32)
  function number(text) {
    let id = numbers.get(text)
    if (id !== undefined) return id
    if (names.length >= Math.max(4096, cols * rows * 4)) {
      const old = names
      names = []
      numbers = new Map
      for (const all of [lines, other?.lines ?? []]) for (const { c } of all) for (let o = 0; o < c.length; o += 3) {
        const code = c[o] & CODE
        if (code >= CLUSTERS) c[o] = (c[o] & ~CODE) | intern(old[code - CLUSTERS])
      }
      work += cols * rows * 2
    }
    return intern(text)
  }
  function intern(text) {
    let id = numbers.get(text)
    if (id === undefined) { id = CLUSTERS + names.length; names.push(text); numbers.set(text, id) }
    return id
  }

  /** A line as text with runs of style. Empty cells at its end are left out. */
  function pack(line) {
    const c = line.c
    let end = c.length
    while (end && !c[end - 3] && !c[end - 1]) end -= 3
    let n = 0, odd = false, runs = null, s = 0, f = 0, b = 0
    for (let o = 0; o < end; o += 3) {
      let code = c[o] & CODE
      if (code === SPACER) continue
      const look = (c[o] >>> 21) & 127
      const seen = look & ~HIDDEN
      if (seen !== s || c[o + 1] !== f || c[o + 2] !== b) {
        if (n) (runs ||= []).push(n, s, f, b)
        s = seen; f = c[o + 1]; b = c[o + 2]
      }
      // Hidden text is not shown, spoken or copied.
      if (look & HIDDEN) { units[n++] = 32; if (c[o] & WIDE) units[n++] = 32; continue }
      if (code < 0x250) { units[n++] = code || 32; continue }
      if (code >= CLUSTERS || !steady(code)) odd = true
      if (code <= 0xffff) units[n++] = code
      else {
        const text = nameOf(code)
        for (let i = 0; i < text.length; i++) units[n++] = text.charCodeAt(i)
      }
    }
    if (runs || s || f || b) (runs ||= []).push(n, s, f, b)
    let t = ''
    for (let i = 0; i < n; i += 4096) t += String.fromCharCode.apply(null, units.subarray(i, Math.min(n, i + 4096)))
    return { t, r: runs && Uint32Array.from(runs), w: line.w, odd, v: 0 }
  }
  function unpack(row) {
    const line = fresh(), c = line.c, runs = row.r
    let o = 0, k = 0
    line.w = row.w
    characters(row.t, (start, end, wide) => {
      if (o + wide * 3 > c.length) return
      while (runs && k + 4 < runs.length && runs[k] <= start) k += 4
      const cp = row.t.codePointAt(start), whole = end - start === (cp > 0xffff ? 2 : 1), look = runs ? runs[k + 1] << 21 : 0
      c[o] = (whole ? cp : intern(row.t.slice(start, end))) | look | (wide === 2 ? WIDE : 0)
      c[o + 1] = runs ? runs[k + 2] : 0
      c[o + 2] = runs ? runs[k + 3] : 0
      if (wide === 2) { c[o + 3] = SPACER | look; c[o + 4] = c[o + 1]; c[o + 5] = c[o + 2] }
      o += wide * 3
    })
    return line
  }

  const keptCount = () => kept.length - head
  function trim() {
    while (keptCount() > scrollback) { kept[head++] = null; base++ }
    if (head > 1024 && head > scrollback / 2) { kept = kept.slice(head); head = 0 }
  }
  function keep(line) {
    if (scrollback) { kept.push(pack(line)); trim() } else base++
  }
  function blank(line) {
    line.c.fill(0)
    if (bg) for (let o = 2; o < line.c.length; o += 3) line.c[o] = bg
    line.w = false
    line.v++
    work += cols >> 2
  }
  /** Empties the cells from a up to b, and the other half of a wide character that is cut. */
  function erase(line, a, b) {
    const c = line.c
    if (a > 0 && a < cols && (c[a * 3] & CODE) === SPACER) a--
    if (b < cols && (c[b * 3] & CODE) === SPACER) b++
    for (let o = a * 3; o < b * 3; o += 3) { c[o] = 0; c[o + 1] = 0; c[o + 2] = bg }
    if (b >= cols) line.w = false
    line.v++
    work += b - a
  }
  // The second half of a wide character whose first half was written over.
  function free(c, o) { if ((c[o] & CODE) === SPACER) { c[o] = 0; c[o + 1] = 0 } }
  // The lines that leave the region come back empty at its other end.
  function scrollUp(from, n) {
    n = Math.min(n, bottom - from + 1)
    const gone = lines.splice(from, n)
    for (const line of gone) {
      if (!alt && from === 0) keep(line)
      blank(line)
    }
    lines.splice(bottom - n + 1, 0, ...gone)
    work += rows
  }
  function scrollDown(from, n) {
    n = Math.min(n, bottom - from + 1)
    const gone = lines.splice(bottom - n + 1, n)
    for (const line of gone) blank(line)
    lines.splice(from, 0, ...gone)
    work += rows
  }
  function down() {
    if (cy === bottom) scrollUp(top, 1)
    else if (cy < rows - 1) cy++
  }
  function up() {
    if (cy === top) scrollDown(top, 1)
    else if (cy > 0) cy--
  }
  function carry() {
    lines[cy].w = true
    pending = false
    cx = 0
    down()
  }
  // Moves the cells from x on by n to the right, or to the left when n is below 0.
  function slide(x, n) {
    const line = lines[cy], c = line.c, size = Math.min(Math.abs(n), cols - x)
    if ((c[x * 3] & CODE) === SPACER) erase(line, x, x + 1)
    if (n > 0) { c.copyWithin((x + size) * 3, x * 3, (cols - size) * 3); erase(line, x, x + size) }
    else {
      if (x + size < cols && (c[(x + size) * 3] & CODE) === SPACER) erase(line, x + size, x + size + 1)
      c.copyWithin(x * 3, (x + size) * 3)
      for (let o = (cols - size) * 3; o < cols * 3; o += 3) { c[o] = 0; c[o + 1] = 0; c[o + 2] = bg }
    }
    // A wide character that was cut at the edge.
    if (c[(cols - 1) * 3] & WIDE) erase(line, cols - 1, cols)
    line.w = false
    line.v++
    work += cols
  }

  // A run of plain characters, up to the end of the line.
  function plain(s, i, n) {
    if (pending) carry()
    const line = lines[cy], c = line.c, stop = Math.min(n, i + cols - cx)
    let o = cx * 3, j = i, code = 0
    if ((c[o] & CODE) === SPACER) erase(line, cx, cx + 1)
    for (; j < stop; j++) {
      code = s.charCodeAt(j)
      if (code < 32 || code > 126) break
      c[o] = code | style; c[o + 1] = fg; c[o + 2] = bg
      o += 3
    }
    last = s.charCodeAt(j - 1)
    cx += j - i
    if (cx < cols) free(c, o)
    else { cx = cols - 1; pending = autowrap }
    line.v++
    work += 4 + j - i
    return j
  }
  function put(cp) {
    if (cp < 0x300 && sets[shift] && cp >= 0x60 && cp < 0x7f) cp = GRAPHICS.charCodeAt(cp - 0x60)
    // A soft hyphen takes a cell, but a page gives it no width.
    else if (cp === 0xad) cp = 45
    const w = width(cp)
    work += 4
    if (w === DROP || (cp >= 0x7f && cp < 0xa0)) return
    if (w === 0 || cp >= 0x1f000 || cp >= 0x300) {
      let x = pending || (cx === cols - 1 && !autowrap) ? cx : cx - 1
      const c = lines[cy].c
      if (x > 0 && (c[x * 3] & CODE) === SPACER) x--
      if (x >= 0) {
        const code = c[x * 3] & CODE, before = nameOf(code)
        if (joins(before, cp, w)) {
          const text = before + String.fromCodePoint(cp)
          if (text.length <= LONGEST) {
            const id = number(text)
            c[x * 3] = (c[x * 3] & ~CODE) | id
            lines[cy].v++
          }
          return
        }
      }
      if (w === 0) return
    }
    if (w > cols) return
    if (pending) carry()
    if (w === 2 && cx === cols - 1) {
      if (!autowrap) return
      erase(lines[cy], cx, cols)
      carry()
    }
    if (insert) slide(cx, w)
    const line = lines[cy], c = line.c, o = cx * 3
    if ((c[o] & CODE) === SPACER) erase(line, cx, cx + 1)
    c[o] = cp | style | (w === 2 ? WIDE : 0); c[o + 1] = fg; c[o + 2] = bg
    if (w === 2) { c[o + 3] = SPACER | style; c[o + 4] = fg; c[o + 5] = bg }
    last = cp
    cx += w
    if (cx < cols) free(c, cx * 3)
    else { cx = cols - 1; pending = autowrap }
    line.v++
  }

  const place = (x, y) => {
    const low = origin ? top : 0, limit = origin ? bottom : rows - 1
    cx = Math.max(0, Math.min(cols - 1, x))
    cy = Math.max(low, Math.min(limit, y + low))
    pending = false
  }
  const save = () => { saved = { cx, cy, pending, style, fg, bg, origin, shift, sets: [...sets] } }
  function restore() {
    const was = saved ?? { cx: 0, cy: 0, pending: false, style: 0, fg: 0, bg: 0, origin: false, shift: 0, sets: [false, false] }
    ;({ pending, style, fg, bg, origin, shift } = was)
    sets = [...was.sets]
    cx = Math.min(was.cx, cols - 1)
    cy = Math.min(was.cy, rows - 1)
  }
  // The full-screen programs have a screen of their own, without lines above it.
  function swap() {
    const next = other ?? { lines: made(rows), saved: null }
    other = { lines, cx, cy, pending, saved }
    ;({ lines, saved } = next)
    alt = !alt
    generation++
  }
  function alternate(on, clear) {
    if (on !== alt) swap()
    if (on && clear) for (const line of lines) blank(line)
  }
  function soft() {
    style = fg = bg = shift = 0
    sets = [false, false]
    origin = insert = pending = false
    autowrap = true
    top = 0
    bottom = rows - 1
    saved = null
    Object.assign(mode, { arrows: false, cursor: true })
  }
  function hard() {
    if (alt) swap()
    other = null
    soft()
    newline = false
    Object.assign(mode, { paste: false, mouse: 0, sgr: false, focus: false, wheel: true, shape: 0, sync: false })
    reset()
    for (const line of lines) blank(line)
    cx = cy = 0
    forget()
  }
  function forget() { base += keptCount(); kept = []; head = 0 }

  function setMode(code, on) {
    if (!prefix) {
      if (code === 4) insert = on
      else if (code === 20) newline = on
      return
    }
    switch (code) {
      case 1: mode.arrows = on; break
      case 6: origin = on; place(0, 0); break
      case 7: autowrap = on; if (!on) pending = false; break
      case 25: mode.cursor = on; break
      case 1000: case 1002: case 1003: mode.mouse = on ? code : 0; break
      case 1004: mode.focus = on; break
      case 1006: mode.sgr = on; break
      case 1007: mode.wheel = on; break
      case 47: alternate(on); break
      case 1047: if (!on && alt) for (const line of lines) blank(line); alternate(on); break
      case 1048: on ? save() : restore(); break
      case 1049: if (!on) { alternate(false); restore() } else if (!alt) { save(); alternate(true, true) } break
      case 2004: mode.paste = on; break
      case 2026: mode.sync = on; break
    }
  }
  // What a program may ask about a mode: 1 on, 2 off, 0 unknown.
  function modeState(code) {
    const known = { 1: mode.arrows, 6: origin, 7: autowrap, 25: mode.cursor, 47: alt, 1000: mode.mouse === 1000, 1002: mode.mouse === 1002, 1003: mode.mouse === 1003, 1004: mode.focus, 1006: mode.sgr, 1007: mode.wheel, 1047: alt, 1049: alt, 2004: mode.paste, 2026: mode.sync }[code]
    return known === undefined ? 0 : known ? 1 : 2
  }
  const reply = text => { if (!mute && answer.length + text.length <= ANSWERS) answer += text }

  // A colour after 38, 48 or 58, with ; or with : between its parts. Returns the place of its last part.
  function colour(i, set) {
    let subs = 0
    while (i + 1 + subs < count && S[i + 1 + subs]) subs++
    const kind = P[i + 1], at = subs > 4 ? i + 3 : i + 2, part = k => Math.min(255, Math.max(0, at + k < count ? P[at + k] : 0))
    if (kind === 5) set(INDEXED | Math.min(255, Math.max(0, i + 2 < count ? P[i + 2] : 0)))
    else if (kind === 2) set(RGB | part(0) << 16 | part(1) << 8 | part(2))
    return i + (subs || (kind === 5 ? 2 : kind === 2 ? 4 : 1))
  }
  function look() {
    for (let i = 0; i < count; i++) {
      const p = Math.max(0, P[i]), on = flag => { style |= flag << 21 }, off = flag => { style &= ~(flag << 21) }
      if (S[i]) continue
      if (p === 0) style = fg = bg = 0
      else if (p === 1) on(BOLD)
      else if (p === 2) on(DIM)
      else if (p === 3) on(ITALIC)
      else if (p === 4) S[i + 1] && i + 1 < count && P[i + 1] === 0 ? off(UNDERLINE) : on(UNDERLINE)
      else if (p === 7) on(INVERSE)
      else if (p === 8) on(HIDDEN)
      else if (p === 9) on(STRIKE)
      else if (p === 21) on(UNDERLINE)
      else if (p === 22) off(BOLD | DIM)
      else if (p === 23) off(ITALIC)
      else if (p === 24) off(UNDERLINE)
      else if (p === 27) off(INVERSE)
      else if (p === 28) off(HIDDEN)
      else if (p === 29) off(STRIKE)
      else if (p >= 30 && p <= 37) fg = INDEXED | (p - 30)
      else if (p === 38) i = colour(i, value => { fg = value })
      else if (p === 39) fg = 0
      else if (p >= 40 && p <= 47) bg = INDEXED | (p - 40)
      else if (p === 48) i = colour(i, value => { bg = value })
      else if (p === 49) bg = 0
      else if (p === 58) i = colour(i, () => {})
      else if (p >= 90 && p <= 97) fg = INDEXED | (p - 82)
      else if (p >= 100 && p <= 107) bg = INDEXED | (p - 92)
    }
  }

  function control(final) {
    const first = count ? P[0] : -1, n = Math.max(1, first), y0 = first < 1 ? 1 : first
    work += 8
    if (middle) {
      if (final === 'p' && middle === 36 && prefix === 63) reply('\x1b[?' + Math.max(0, first) + ';' + modeState(first) + '$y')
      else if (final === 'p' && middle === 33) soft()
      else if (final === 'q' && middle === 32) mode.shape = Math.min(6, Math.max(0, first))
      return
    }
    if (prefix) {
      if (prefix === 63 && (final === 'h' || final === 'l')) for (let i = 0; i < count; i++) setMode(P[i], final === 'h')
      else if (prefix === 63 && final === 'n' && first === 6) reply('\x1b[?' + (cy + 1 - (origin ? top : 0)) + ';' + (cx + 1) + 'R')
      else if (prefix === 62 && final === 'c' && first < 1) reply('\x1b[>0;0;0c')
      else if (prefix !== 63 || (final !== 'J' && final !== 'K')) return
      if (final !== 'J' && final !== 'K') return
    }
    const line = lines[cy]
    switch (final) {
      case '@': slide(cx, n); pending = false; break
      case 'A': cy = Math.max(cy >= top ? top : 0, cy - n); pending = false; break
      case 'B': case 'e': cy = Math.min(cy <= bottom ? bottom : rows - 1, cy + n); pending = false; break
      case 'C': case 'a': cx = Math.min(cols - 1, cx + n); pending = false; break
      case 'D': cx = Math.max(0, cx - n); pending = false; break
      case 'E': cy = Math.min(cy <= bottom ? bottom : rows - 1, cy + n); cx = 0; pending = false; break
      case 'F': cy = Math.max(cy >= top ? top : 0, cy - n); cx = 0; pending = false; break
      case 'G': case '`': cx = Math.min(cols, n) - 1; pending = false; break
      case 'H': case 'f': place((count > 1 ? Math.max(1, P[1]) : 1) - 1, y0 - 1); break
      case 'I': for (let k = Math.min(n, cols); k--;) tab(); break
      case 'J':
        if (first < 1) { erase(line, cx, cols); for (let y = cy + 1; y < rows; y++) blank(lines[y]) }
        else if (first === 1) { for (let y = 0; y < cy; y++) blank(lines[y]); erase(line, 0, cx + 1) }
        else if (first === 2) for (const one of lines) blank(one)
        else if (first === 3 && !alt) forget()
        if (first < 3) pending = false
        break
      case 'K': first < 1 ? erase(line, cx, cols) : first === 1 ? erase(line, 0, cx + 1) : erase(line, 0, cols); pending = false; break
      case 'L': if (cy >= top && cy <= bottom) { insertLines(n); cx = 0; pending = false } break
      case 'M': if (cy >= top && cy <= bottom) { deleteLines(n); cx = 0; pending = false } break
      case 'P': slide(cx, -n); pending = false; break
      case 'S': scrollUp(top, n); break
      case 'T': if (count < 2) scrollDown(top, n); break
      case 'X': erase(line, cx, Math.min(cols, cx + n)); pending = false; break
      case 'Z': for (let k = Math.min(n, cols); k--;) { do cx-- ; while (cx > 0 && !stops[cx]); cx = Math.max(0, cx) } pending = false; break
      case 'b': if (last) for (let k = Math.min(n, cols); k--;) put(last); break
      case 'c': if (first < 1) reply('\x1b[?62;22c'); break
      case 'd': place(cx, y0 - 1); break
      case 'g': if (first < 1) stops[cx] = 0; else if (first === 3) stops.fill(0); break
      case 'h': case 'l': for (let i = 0; i < count; i++) setMode(P[i], final === 'h'); break
      case 'm': look(); break
      case 'n': if (first === 5) reply('\x1b[0n'); else if (first === 6) reply('\x1b[' + (cy + 1 - (origin ? top : 0)) + ';' + (cx + 1) + 'R'); break
      case 'r': {
        const a = y0 - 1, b = Math.min(rows, count > 1 && P[1] > 0 ? P[1] : rows) - 1
        if (a < b) { top = a; bottom = b; place(0, 0) }
        break
      }
      case 's': save(); break
      case 't': if (first === 18) reply('\x1b[8;' + rows + ';' + cols + 't'); break
      case 'u': restore(); break
    }
  }
  // Lines are put in or taken out at the cursor. They never go to the kept lines.
  function insertLines(n) { scrollDown(cy, n) }
  function deleteLines(n) {
    const was = alt
    alt = true
    scrollUp(cy, n)
    alt = was
  }
  function tab() {
    if (pending) return
    do cx++ ; while (cx < cols - 1 && !stops[cx])
    cx = Math.min(cx, cols - 1)
  }
  // What a control character does, also in the middle of a sequence.
  function act(code) {
    work++
    if (code === 8) { if (cx > 0) cx--; pending = false }
    else if (code === 9) tab()
    else if (code >= 10 && code <= 12) { if (newline) cx = 0; pending = false; down() }
    else if (code === 13) { cx = 0; pending = false }
    else if (code === 14) shift = 1
    else if (code === 15) shift = 0
  }
  function escape(code) {
    state = GROUND
    if (middle) {
      if (middle === 40 || middle === 41) sets[middle - 40] = code === 48
      else if (middle === 35 && code === 56) {
        const was = bg
        bg = 0
        top = 0
        bottom = rows - 1
        for (const line of lines) { blank(line); for (let o = 0; o < line.c.length; o += 3) line.c[o] = 69 }
        bg = was
        place(0, 0)
      }
      return
    }
    switch (code) {
      case 0x5b: state = CONTROL; count = 0; prefix = 0; middle = 0; break
      // The sequences with a text: commands of the system, of the device and of the program.
      case 0x5d: case 0x50: case 0x58: case 0x5e: case 0x5f: state = STRING; break
      case 0x37: save(); break
      case 0x38: restore(); break
      case 0x44: pending = false; down(); break
      case 0x45: pending = false; cx = 0; down(); break
      case 0x48: stops[cx] = 1; break
      case 0x4d: pending = false; up(); break
      case 0x63: hard(); generation++; break
    }
  }

  /**
   * Reads text from `i` on and returns where it stopped: at the end, or after a slice of work. `old` is output that
   * is read again: a sequence that begins in it gets no answer.
   */
  function feed(s, i = 0, old = false) {
    const n = s.length
    work = 0
    while (i < n && work < WORK) {
      const code = s.charCodeAt(i)
      if (state === GROUND) {
        if (high) {
          // The second half of a character that was cut between two texts.
          const low = code >= 0xdc00 && code < 0xe000
          put(low ? (high - 0xd800 << 10) + code - 0xdc00 + 0x10000 : 0xfffd)
          high = 0
          if (low) i++
        } else if (code >= 32 && code < 127) {
          if (insert || sets[shift]) { put(code); i++ } else i = plain(s, i, n)
        } else if (code >= 127) {
          if (code < 0xd800 || code > 0xdfff) { put(code); i++ }
          else if (code >= 0xdc00) { put(0xfffd); i++ }
          else { high = code; i++ }
        } else if (code === 27) { state = ESCAPE; middle = 0; mute = old; i++ } else { act(code); i++ }
        continue
      }
      i++
      if (state === STRING || state === STRING_END) {
        // Its text is not kept. It ends at BEL, ESC \, CAN or SUB. ESC with anything else starts a new sequence.
        if (state === STRING_END && code !== 0x5c && code !== 27) { state = ESCAPE; middle = 0; i--; continue }
        if (state === STRING_END) { if (code === 0x5c) state = GROUND; else mute = old } else if (code === 27) { state = STRING_END; mute = old }
        else if (code === 7 || code === 24 || code === 26) state = GROUND
        work++
        continue
      }
      if (code < 32) {
        if (code === 27) { state = ESCAPE; middle = 0; mute = old } else if (code === 24 || code === 26) state = GROUND
        else act(code)
        continue
      }
      work++
      if (code > 126) { if (code > 159) { state = GROUND; i-- } continue }
      if (state === ESCAPE) {
        if (code < 48) middle = code
        else escape(code)
        continue
      }
      if (code >= 48 && code <= 57) {
        if (!count) { count = 1; P[0] = -1; S[0] = 0 }
        if (count <= 32) P[count - 1] = Math.min(65535, Math.max(0, P[count - 1]) * 10 + code - 48)
      } else if (code === 58 || code === 59) {
        if (!count) { count = 1; P[0] = -1; S[0] = 0 }
        // More than 32 numbers: the rest is counted out and left.
        if (count < 33) count++
        if (count <= 32) { P[count - 1] = -1; S[count - 1] = code === 58 ? 1 : 0 }
      } else if (code < 48) middle = code
      else if (code < 64) prefix = code
      else {
        count = Math.min(count, 32)
        if (!count && code === 0x6d) { count = 1; P[0] = 0; S[0] = 0 }
        state = GROUND
        control(String.fromCharCode(code))
      }
    }
    return i
  }

  // The main screen in another size. Long lines are cut again. The line of the cursor stays as it is, because the
  // program that waits there draws it again, counting its rows in the old size.
  function refit(main, nextCols, nextRows) {
    const all = kept.slice(head), start = all.length, full = main.lines.length
    for (const line of main.lines) all.push(pack(line))
    let at = start + main.cy, own = at
    while (own > 0 && all[own - 1].w) own--
    let end = all.length
    while (end > at + 1 && !all[end - 1].t) end--
    let screenTop = start
    const filled = end - start === full
    let out = all
    if (nextCols !== cols) {
      out = []
      for (let i = 0; i < own;) {
        let j = i + 1
        while (j < own && all[j - 1].w) j++
        if (i <= start && start < j) screenTop = out.length + Math.floor((start - i) * cols / nextCols)
        if (j === i + 1 && (!all[i].odd ? all[i].t.length <= nextCols : false)) out.push(all[i])
        else for (const row of wrap(all.slice(i, j), nextCols)) out.push(row)
        i = j
      }
      if (start >= own) screenTop = out.length + start - own
      const moved = out.length - own
      for (let i = own; i < end; i++) out.push(all[i])
      at += moved
      end += moved
    } else out.length = end
    screenTop = filled ? Math.max(0, end - nextRows) : Math.max(screenTop, end - nextRows)
    screenTop = Math.max(0, Math.min(screenTop, at))
    if (at - screenTop >= nextRows) screenTop = at - nextRows + 1
    cols = nextCols
    kept = out.slice(0, screenTop)
    head = 0
    main.lines = out.slice(screenTop, screenTop + nextRows).map(unpack)
    while (main.lines.length < nextRows) main.lines.push(fresh())
    main.cy = at - screenTop
    trim()
  }
  function resize(nextCols, nextRows) {
    if (nextCols === cols && nextRows === rows) return
    if (nextCols !== cols) generation++
    const was = cols, now = { lines, cx, cy, pending }, main = alt ? other : now
    units = new Uint16Array(Math.max(cols, nextCols) * LONGEST)
    const back = alt ? now : other
    const line = main.cy, own = alt ? main.saved : saved
    refit(main, nextCols, nextRows)
    // The saved cursor stays with the lines. It is where the shell goes on after a full-screen program.
    if (own) {
      own.cy = Math.max(0, own.cy + main.cy - line)
      if (own.pending && cols > was) { own.cx++; own.pending = false }
    }
    if (back) {
      // A full-screen program draws itself again. Until then its screen is cut or gets empty cells.
      const skip = Math.max(0, (back.cy ?? 0) - nextRows + 1)
      back.lines = Array.from({ length: nextRows }, (_, y) => {
        const line = fresh(), old = back.lines[y + skip]
        if (old) line.c.set(old.c.subarray(0, line.c.length))
        if (line.c[(cols - 1) * 3] & WIDE) line.c.fill(0, (cols - 1) * 3)
        return line
      })
      if (back.cy) back.cy -= skip
    }
    for (const one of [main, back]) if (one && one.cx !== undefined) {
      if (one.pending && cols > was) { one.cx++; one.pending = false }
      if (one.cx > cols - 1) { one.cx = cols - 1; one.pending = false }
    }
    rows = nextRows
    ;({ lines, cx, cy, pending } = now)
    top = 0
    bottom = rows - 1
    const old = stops
    reset()
    stops.set(old.subarray(0, cols))
  }

  return {
    feed, resize, pack, mode,
    get cols() { return cols }, get rows() { return rows },
    /** The number of the first line that is there, and how many lines stand above the screen. */
    get first() { return alt ? 0 : base }, get above() { return alt ? 0 : keptCount() },
    /** Another value when the numbers of the lines mean something else than before. */
    get generation() { return generation },
    get alternate() { return alt },
    get x() { return cx }, get y() { return cy },
    /** The line with this number: a packed one from above the screen, or one with cells (`c`). `v` counts its changes. */
    line(n) {
      if (alt) return lines[n]
      const i = n - base
      return i < keptCount() ? kept[head + i] : lines[i - keptCount()]
    },
    /** The character under the cursor and its cells. */
    get under() {
      const c = lines[cy].c, o = cx * 3
      return c[o] & (HIDDEN << 21) ? { text: ' ', cells: 1 } : { text: (c[o] & CODE) === SPACER ? ' ' : nameOf(c[o] & CODE), cells: c[o] & WIDE ? 2 : 1 }
    },
    /** What the program asked and is to be answered. Reading it takes it. */
    answers() { const text = answer; answer = ''; return text },
    limit(value) { scrollback = value; trim() },
    /** Empties the kept lines and the screen. `keepCursor` leaves the line the cursor is on, at the top. A sequence that never ended is dropped. */
    clear(keepCursor) {
      if (state === STRING || state === STRING_END) state = GROUND
      generation++
      if (alt) return forget()
      let own = cy
      if (keepCursor) while (own > 0 && lines[own - 1].w) own--
      const stay = keepCursor ? lines.slice(own, cy + 1) : []
      const was = bg
      bg = 0
      const rest = lines.filter(line => !stay.includes(line))
      for (const line of rest) blank(line)
      bg = was
      lines = [...stay, ...rest]
      forget()
      cy = keepCursor ? cy - own : 0
      if (!keepCursor) { cx = 0; pending = false }
      top = 0
      bottom = rows - 1
    },
  }
}
