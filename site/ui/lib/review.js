// Review desk: waiting items as a list with the current one beside it, or as cards, with their decisions, a text where
// a decision asks for one, marks for several at once, and Undo. One definition on core.js that composes the parts of the
// library: segment bar, item list, action bar, fact list, step list, form field and menu. Styles are in review.css.
import { actionButton, held, view as barView } from './action-bar.js'
import { dom } from './core.js'
import { definition as facts } from './fact-list.js'
import { definition as field } from './form-field.js'
import { glyph } from './glyph.js'
import { addLabels, labelsFor, locale } from './labels.js'
import { menu } from './menu.js'
import { itemRow, listDefinition as rows } from './page.js'
import { definition as segments } from './segment-bar.js'
import { cls } from './spinner.js'
import { definition as steps } from './step-list.js'

// The built-in words of the desk. See labels.d.ts.
addLabels({
  review: 'Review',
  reviewFilter: 'Review queue',
  reviewLayout: 'Review layout',
  reviewAsList: 'Show as list',
  reviewAsCards: 'Show as cards',
  reviewRefresh: 'Refresh',
  reviewItems: 'Items to review',
  reviewMarked: count => count.toLocaleString(locale()) + ' marked',
  reviewForMarked: (label, count) => label + ' · ' + count.toLocaleString(locale()) + ' marked',
  reviewTaken: 'Already decided. The queue has not answered yet.',
  reviewLate: decision => 'The queue has not answered. “' + decision + '” may have arrived all the same. Check that before you decide again.',
  reviewAgain: decision => decision + ' again',
  reviewBoth: labels => labels.map((label, i) => i ? label[0].toLowerCase() + label.slice(1) : label).join(', ').replace(/, ([^,]*)$/, ' and $1'),
  reviewPublishToo: decision => decision + ' and publish',
  reviewCounted: (count, one, many) => count.toLocaleString(locale()) + ' ' + (count === 1 ? one : many).toLowerCase(),
  reviewSum: parts => parts.join(', ') + '.',
  reviewPublishes: (decision, count, name) => decision + ' publishes ' + (!name ? count.toLocaleString(locale()) + ' of them' : 'the ' + (count === 1 ? '' : count.toLocaleString(locale()) + ' ') + name.toLowerCase()) + ' at once.',
  reviewInBar: 'Marked. The bar at the lower edge decides about all marked ones.',
  reviewNamed: name => '“' + name + '”',
  reviewWithout: decision => ' has no “' + decision + '”.',
  reviewMore: count => count.toLocaleString(locale()) + ' more',
  reviewMark: name => 'Mark ' + name,
  reviewSelectAll: 'Select all',
  reviewWhy: text => 'Why it is here: ' + text,
  reviewChecks: (passed, ran) => 'Gate results · ' + (ran ? passed + ' of ' + ran + ' passed' : 'Not checked'),
  reviewCheckStates: Object.freeze({ passed: 'Passed', failed: 'Failed', skipped: 'Skipped' }),
  reviewMove: 'move',
  reviewKeys: 'Choose a card, then press',
  reviewUndo: 'Undo',
  reviewFailed: 'Decision was not confirmed.',
  reviewUndoFailed: 'Undo was not confirmed.',
  reviewGone: name => name + ' is no longer in the queue.',
  reviewChanged: name => name + ' was changed.',
  reviewKept: 'Your text is kept here.',
  reviewKeptFor: name => 'Your text for ' + name + ' is kept here.',
  reviewPictureFailed: 'Preview unavailable.',
})

const CONTROL = 'a, button, input, select, textarea, label, summary, details, [contenteditable]'
const TYPING = 'textarea, input:not([type=checkbox]), select, [contenteditable]'
const CANCEL = ':cancel', SEND = ':send', OPEN = ':open', UNDO = ':undo', COPY = ':copy', CLOSE = ':close'
const SKIPS = 'contentvisibilityautostatechange'
/** For so many milliseconds nothing is decided about what has just come up. */
const REST = 400
/** Without a word of the host: so many seconds a decided item waits for the answer of the queue. */
const ANSWER = 60
/** The parts of a picture at which the browser looks again: see enough(). */
const PARTS = Array.from({ length: 14 }, (_, i) => Math.min(.5, .25 + i * .02))
const CHECK = { passed: 'ok', failed: 'failed', skipped: 'skipped' }

const list = content => content == null || content === false || content === '' ? [] : Array.isArray(content) ? content : [content]
/** An item as it is drawn: its ID with its revision. */
const keyOf = item => item.revision === undefined ? item.id : item.id + '\n' + item.revision
const refOf = item => item.revision === undefined ? { id: item.id } : { id: item.id, revision: item.revision }
const can = item => !!item.decisions?.length
/** The host said something new about the last decision of an item: a `problem` that was not there before. */
const answered = (item, before) => !!item.problem && item.problem !== before
/** The first `most` characters of a text, without the half of an emoji or of a letter with its accents at the end. */
function cut(text, most) {
  if (text.length <= most) return text
  if (globalThis.Intl?.Segmenter) return text.slice(0, new Intl.Segmenter(undefined, { granularity: 'grapheme' }).segment(text).containing(most).index)
  return text.slice(0, /[\uD800-\uDBFF]/.test(text[most - 1]) && /[\uDC00-\uDFFF]/.test(text[most]) ? most - 1 : most)
}
const time = until => typeof until === 'number' ? until : Date.parse(until)

/** `Menu` is the menu: the DOM factory, or the React component. */
export function make(self, Menu) {
  let h = null, words
  // A frame is what one set of options shows: the items, the filter, the current item, the marks and the open text.
  // Drawing makes a frame and changes nothing else, because React may draw one that never reaches the screen.
  // `on` is the frame on the screen. Every press and every key reads that one, `f` is the frame that is being drawn.
  let f = null, on = null, sorted = null, drawing = null
  const frames = new WeakMap
  // What the desk keeps: the filter and the layout when the host does not, and the current item. `over` is the `current`
  // of the host at the moment the reviewer went on: until the host passes another one, the step of the reviewer counts.
  const NONE = {}, own = { filter: undefined, layout: 'list', current: undefined, over: NONE }
  // `at` is the place of the current item, which the next one takes when it leaves.
  let at = 0, told
  // `passed` is the last `current` of the host, `knows` the one it holds once it has answered. `echoes` are the steps it
  // was told and has not answered. An answer to an older one never takes the reviewer back. After two seconds a value is the host's own.
  let passed, knows, echoes = []
  // Marks, the open text, failed and taken decisions hold the item as it was drawn: ID to key.
  let marks = { filter: undefined, keys: new Map }, draft = null, draftVer = 0, listVer = 0
  const failed = new Map, taken = new Map, gates = new Set, numbers = new Map
  let numbered = 0, run = null, runs = 0, writing = false
  // `calm`: the text field left under the hands of the reviewer. No letter decides until a deliberate step.
  // `waits` is the timer of the decision that has waited longest for its answer.
  let waits = 0
  let calm = '', sent = false, heldKey = ''
  const said = new WeakMap, broken = new WeakSet
  // Nothing is decided before `ready`: see rest(). `front` is what the keys and the buttons acted on when it was last on the screen,
  // `went` the item the reviewer went to himself, `stood` the cards in their order.
  // `raised` is when the bar of the marked cards came up: it may stand where the pointer is.
  let ready = 0, raised = 0, undoReady = 0, front, went, stood = null
  // `undoAfter`: how many decisions had begun when the bar first named this one. It cannot take back a later one.
  let undoBad = '', undoRun = 0, undoSign = '', undoTimer = 0, undoNow = '', undoAfter = 0
  let fits = true, menuOpen = false, menuNode = null, menuHost = null, filterBox = null, filterButton = null, pickedBar = null
  // Where the cards stood when the frame was drawn, with the marks and the text of that moment.
  let placed = null
  let el = null, want = null, drawnKey, watch = null, sizes = null, sized = null, asked = new WeakMap
  // `sight` sees which loaded pictures are in view: `loaded` has the item and the address of an image, `saw` what was seen, by ID.
  let sight = null, sightTimer = 0, fresh = false
  const loaded = new WeakMap, saw = new Map
  let cards = new Map, kept = new Map, rail = null
  // Sets of items that buttons act on, each with a number: a thousand cards compare a number, not a thousand names each.
  const signs = new Map; let signed = 0
  const input = { props: null, e: null, id: self.id + '-t', dom: self.dom, el: null, root: node => { input.el = node } }
  input.e = field.make(input)
  // Texts whose field went before they were accepted, the newest first. The first is shown until it is closed, or until exactly this text is
  // accepted: `runsOf` has the decisions of this desk about each item, by ID, without the refused ones. Whether a text was sent is never said:
  // without an answer nobody knows it. An item that is back takes neither the focus nor the place of the current one.
  let lost = [], copied, ticks = 0
  const runsOf = new Map
  const rescue = { props: null, e: null, id: self.id + '-k', dom: self.dom, el: null, root: node => { rescue.el = node } }
  rescue.e = field.make(rescue)

  const off = f => !!f.p.locked || !!f.p.loading
  // `run` is the decision that is on its way, or the question of the host before it (`asking`). While the host asks nothing else is decided,
  // and the desk looks as before: only `going` is shown.
  const going = () => !!run && !run.asking
  const working = () => !!run || !!undoRun
  /**
   * A press decides only about what has stood on the screen for a moment. After a decision, and when something else comes up without a step
   * of the reviewer, the rest begins, and a press that comes too early begins it again: a letter pressed twice, or a key that
   * sends itself again and again, never reaches the next item. An arrow or a press on a row is a step and has no rest.
   */
  const rest = () => { ready = performance.now() + REST }
  const patience = () => performance.now() + 1000 * (on.p.answerSeconds > 0 && on.p.answerSeconds <= 3600 ? on.p.answerSeconds : ANSWER)
  /** The queue never answered the last decision about the item: it may have arrived. */
  const late = item => !!taken.get(keyOf(item))?.late
  const early = () => performance.now() < ready && (rest(), true)
  const number = id => numbers.get(id) ?? (numbers.set(id, ++numbered), numbered)
  const expired = undo => undo?.until != null && !(time(undo.until) > Date.now())
  const undoKey = undo => undo ? undo.id ?? undo.text + '\n' + undo.until : ''
  /** The item is still there, in the filter, as it was drawn. */
  const same = (f, id, key) => f.ids.has(id) && keyOf(f.byId.get(id)) === key

  // ---- What the options say, with what the desk keeps. Called by the view with the props being drawn.
  function sync(p, hh) {
    h = hh
    words = labelsFor(p.labels)
    const filters = p.filters || [], items = p.items
    let filterId = p.filter ?? own.filter
    if (!filters.some(filter => filter.id === filterId)) filterId = filters[0]?.id
    const chosen = filters.find(filter => filter.id === filterId), only = !chosen || chosen.all ? undefined : chosen.id
    if (sorted?.items !== items || sorted.only !== only) {
      const counts = new Map, byId = sorted?.items === items ? sorted.byId : new Map(items.map(item => [item.id, item]))
      for (const item of items) counts.set(item.filter, (counts.get(item.filter) || 0) + 1)
      const shown = only === undefined ? items : items.filter(item => item.filter === only)
      // The letters of the decisions, for the line over the cards, with every word a letter has.
      const seen = new Map
      for (const item of shown) for (const d of item.decisions || []) if (d.key) {
        const letter = d.key.toLowerCase()
        seen.has(letter) ? seen.get(letter).add(d.label) : seen.set(letter, new Set([d.label]))
      }
      sorted = { items, only, byId, counts, shown, ids: new Set(shown.map(item => item.id)), hints: [...seen].map(([letter, labels]) => [letter, [...labels].join(' / ')]) }
    }
    const { byId, counts, shown, ids, hints } = sorted
    f = { p, words, items, byId, counts, shown, ids, hints, filterId, layout: p.layout ?? own.layout }
    const echo = p.current === undefined || p.current === passed ? -1 : echoes.findIndex(step => step.id === p.current && step.until > Date.now())
    f.echo = echo
    const place = id => id === undefined ? -1 : shown.findIndex(item => item.id === id)
    let i = place(p.current === undefined || p.current === own.over || (echo >= 0 && echo < echoes.length - 1) ? own.current : p.current)
    // The host still names an item that left: the one the reviewer has now stays, wherever it is in the list.
    if (i < 0) i = place(own.current)
    if (i < 0) i = shown.length ? Math.min(at, shown.length - 1) : -1
    f.cur = shown[i]
    f.at = Math.max(i, 0)
    // Another filter ends every mark and an open text. An item that is no longer what was drawn ends its own.
    f.marked = marks.filter === filterId ? new Set([...marks.keys].filter(([id, key]) => same(f, id, key) && can(byId.get(id))).map(([id]) => id)) : new Set
    f.markSign = f.marked.size ? signOf([...f.marked].map(id => keyOf(byId.get(id))).join('\n')) : 0
    f.batch = f.marked.size ? shown.filter(item => f.marked.has(item.id)) : null
    // The bar of the marked cards has the buttons of the one with the most of them: what another one lacks is locked and named.
    const several = item => item.decisions.filter(d => !d.single).length
    f.lead = f.batch?.reduce((most, item) => several(item) > several(most) ? item : most)
    f.shared = new Map
    f.draft = draft && stands(f, draft) ? draft : null
    const gone = draft && !f.draft && orphan(f, draft)
    // The newest is shown first: it is the one the reviewer was just writing.
    f.lost = gone ? [gone, ...lost] : lost
    f.kept = shownOf(f.lost)
    f.fresh = !!gone && f.kept === gone
    // The control that has the focus, so that the one in its place gets it when its item leaves.
    const now = el?.ownerDocument.activeElement
    f.had = now && now !== el && el.contains(now) ? { node: now, acts: on && acts(on), row: now.matches('.ui-item-whole, .ui-desk-card'), text: !!now.closest('.ui-desk-text, .ui-desk-kept'), action: now.closest('[data-action]')?.dataset.action, bar: !!now.closest('.ui-desk-picked') } : null
    if (f.had?.bar) f.had.acts = barActs(on)
    const box = pickedBar?.previousSibling
    placed = box?.scrollTop ? { box, top: box.scrollTop, of: on } : null
    frames.set(p, f)
    drawing = f
    return f
  }
  function signOf(text) {
    let sign = signs.get(text)
    if (!sign) {
      signs.set(text, sign = ++signed)
      if (signs.size > 8) signs.delete(signs.keys().next().value)
    }
    return sign
  }
  /** The marked cards have one bar for all of them, and the text of a decision about them stands in it. */
  const inBar = (f, draft) => f.layout === 'cards' && !!draft?.marked
  const barActs = f => 'bar\n' + f.markSign
  const stands = (f, draft) => draft.filter === f.filterId && (inBar(f, draft) || draft.owner === f.cur?.id) && draft.refs.every((ref, i) => same(f, ref.id, draft.keys[i]))
  /** The word for what became of an item of a text. None while it is there as it was, and while the list is empty or on its way. */
  const news = (f, { id, key }) => f.byId.has(id) ? keyOf(f.byId.get(id)) !== key && 'reviewChanged' : !f.p.loading && f.items.length > 0 && 'reviewGone'
  /** Exactly this text was not accepted for the item since the reviewer began to write it. */
  const missing = ({ text, since }, { id }) => !runsOf.get(id)?.some(mine => mine.accepted > since && mine.text === text)
  // `by`: the decision that took the text with it. Nothing is shown while it is on its way.
  const shownOf = lost => lost.find(one => !run || one.by !== run)
  /** The open text that has no field any more, with the items it is still for. One that nobody wrote is not kept, and one that has a notice needs no second one. */
  function orphan(f, draft) {
    const { text, since, refs, keys, titles, spec } = draft, by = going() && run.text === text && refs.some(ref => run.ids.has(ref.id)) ? run : undefined
    const items = refs.map((ref, i) => ({ ref, id: ref.id, key: keys[i], title: titles[i] })).filter(item => missing(draft, item)), ids = items => items.map(item => item.id).join('\n')
    if (!by && refs.every((ref, i) => same(f, ref.id, keys[i])) || !text.trim() || text === (spec.value ?? '') || !items.length) return null
    return lost.some(one => one.text === text && ids(one.items) === ids(items)) ? null : { items, by, text, since, label: spec.label }
  }
  /** What the host said about a decision, also when it says it late. */
  function heard(mine, bad) {
    mine.accepted = bad ? 0 : ++ticks
    // Nothing of the desk is left in the way of what others did to the item.
    if (bad) for (const id of mine.ids) if (runsOf.get(id)?.every(other => other.accepted === 0)) runsOf.delete(id)
    lost = lost.filter(one => (one.items = one.items.filter(item => missing(one, item))).length)
    // An open text goes with its own acceptance only, not with that of another decision.
    if (draft && !draft.refs.some(ref => missing(draft, ref))) { sent = true; draft = null }
  }
  /** The frame that was drawn is on the screen: what it ended is over for good. */
  function settle(f) {
    if (marks.filter !== f.filterId) marks = { filter: f.filterId, keys: new Map }
    for (const [id, key] of marks.keys) if (!same(f, id, key) || !can(f.byId.get(id))) marks.keys.delete(id)
    if (draft && !stands(f, draft)) draft = null
    lost = f.lost
    if (f.items.length && !f.p.loading) for (const id of runsOf.keys()) if (!f.byId.has(id) && !lost.some(one => one.items.some(item => item.id === id))) runsOf.delete(id)
    for (const [id, fault] of failed) if (!f.byId.has(id) || keyOf(f.byId.get(id)) !== fault.key) failed.delete(id)
    // A decision that was taken stays locked until its item left, changed, or has a new `problem`. New objects, `loading`
    // and `locked` say nothing about it: a picture that arrived makes new objects too. See also refresh() and undo().
    const left = (id, key) => !f.byId.has(id) || keyOf(f.byId.get(id)) !== key
    for (const [key, was] of taken) {
      const item = f.byId.get(was.id)
      if (left(was.id, key) || answered(item, was.problem)) { taken.delete(key); listVer++; self.render() }
      else if (!item.problem) was.problem = undefined
    }
    // The host may answer before its promise is fulfilled: an item that left or changed is not locked after it.
    run?.refs.forEach((ref, i) => {
      const key = run.keys[i]
      if (left(ref.id, key)) run.gone.add(key)
      else if (!f.byId.get(ref.id).problem) run.problems[i] = undefined
    })
    for (const id of numbers.keys()) if (!f.byId.has(id)) numbers.delete(id)
    for (const id of saw.keys()) if (!f.byId.has(id)) saw.delete(id)
    at = f.at
    own.current = f.cur?.id
    if (f.p.current !== passed) {
      passed = f.p.current
      if (f.echo >= 0 && f.echo < echoes.length - 1) { echoes = echoes.slice(f.echo + 1); own.over = passed }
      else { echoes = []; own.over = NONE; knows = passed }
    }
  }
  /** The reviewer goes to an item. A host that passes `current` hears of it through onCurrent, and its answer counts. */
  function step(id) {
    own.current = id
    went = on.byId.has(id) ? keyOf(on.byId.get(id)) : undefined
    own.over = on.p.current === undefined ? NONE : on.p.current
  }

  // ---- Decisions
  const batchOf = (f, item) => f.marked.size && (f.layout === 'list' || f.marked.has(item.id)) ? f.batch : [item]
  /** What the buttons of the current item act on. */
  const acts = f => f.cur && keyOf(f.cur) + '\n' + (batchOf(f, f.cur) === f.batch ? f.markSign : 0)
  const alone = (f, item, batch) => batch.length === 1 && batch[0].id === item.id && !(f.layout === 'cards' && batch === f.batch)
  /** Why a decision of several items is locked: the first item that stops it, to go to, and how many more do. What all share is said once. */
  function stop(f, d, stops, size) {
    if (!stops.length) return undefined
    const { item, mine } = stops[0], why = mine?.why
    if (stops.length === size && why && stops.every(other => other.mine?.why === why && !other.mine.whyMarked)) return why
    return { id: item.id, link: mine?.whyMarked || f.words.reviewNamed(item.title), rest: (mine?.whyMarked ? '' : mine ? why ? ': ' + why : '' : f.words.reviewWithout(d.label)) + (stops.length > 1 ? ' · ' + f.words.reviewMore(stops.length - 1) : '') }
  }
  /** What the button of a decision says and whether it can be pressed, for the item alone or for the marked ones. */
  function resolve(f, item, d, batch, one = alone(f, item, batch)) {
    const all = together(f, d, batch), { text, done, again } = all
    if (one) return { label: again(d.label), text: d.text, locked: !!d.disabled || done, why: done ? f.words.reviewTaken : d.why, again }
    // One for a single item says nothing about the marked ones: the reason belongs to the decisions they can take together.
    const why = done ? f.words.reviewTaken : d.single ? undefined : all.why, locked = !!d.single || done || all.locked
    // The button says that it acts on the marked items, and on how many. One for a single item is locked and names no number.
    return { label: d.single ? d.label : f.words.reviewForMarked(again(all.label), batch.length), text, locked, why, again }
  }
  /** What a decision is for several items: its words, what stops it, what it publishes. */
  function together(f, d, batch) {
    // All marked items share the answer: while a frame is drawn it is worked out once, not once for each card.
    let all = batch === f.batch && drawing === f ? f.shared.get(d.id) : undefined
    if (!all) {
      const held = batch.map(other => taken.get(keyOf(other)))
      // The same decision a second time has a name that says so.
      all = { stay: new Set, out: new Set, goes: [], label: '', text: undefined, stops: [], locked: false, done: held.some(was => was && !was.late), again: held.some(was => was?.late && was.decision === d.id) ? f.words.reviewAgain : label => label }
      // One item that cannot take the decision locks it for all: the others are never sent without it.
      for (const other of batch) {
        const mine = other.decisions?.find(o => o.id === d.id)
        if (mine) (mine.publishes ? all.out : all.stay).add(mine.label)
        if (mine?.publishes) all.goes.push(other)
        if (!mine || mine.disabled) { all.locked = true; all.stops.push({ item: other, mine }) }
        else all.text ??= mine.text
      }
      all.why = stop(f, d, all.stops, batch.length)
      // Where the items differ, the button names what it does to each. One that publishes is never hidden behind a word for all.
      const { stay, out } = all, labels = [...new Set([...stay, ...out])]
      all.label = labels.length > 1 ? (!out.size && d.groupLabel) || f.words.reviewBoth(labels) : stay.size && out.size ? f.words.reviewPublishToo(labels[0]) : labels[0] ?? d.label
      if (batch === f.batch) f.shared.set(d.id, all)
    }
    return all
  }
  /** The decision of the open text, for the items as they are now: the host may have locked it since. */
  function resolveDraft(f, draft) {
    const batch = draft.refs.map(ref => f.byId.get(ref.id)), item = f.byId.get(draft.owner), d = item?.decisions?.find(d => d.id === draft.decision)
    return d ? resolve(f, item, d, batch, !draft.many) : { locked: true }
  }
  const fault = (mine, error) => {
    const text = (typeof error === 'string' ? error : error?.message) || on.words.reviewFailed
    mine.refs.forEach((ref, i) => failed.set(ref.id, { key: mine.keys[i], text, problem: mine.problems[i] }))
  }
  /** The items of a decision wait for the queue. `late`: they have waited long enough, and can be decided again by a press on a button. */
  const wait = (mine, late) => mine.refs.forEach((ref, i) => {
    if (mine.gone.has(mine.keys[i])) taken.delete(mine.keys[i])
    else taken.set(mine.keys[i], { id: ref.id, run: mine, problem: mine.problems[i], decision: mine.decision, until: patience(), late })
  })
  /** The host answers a decision it had been given up on. It counts where nothing was decided since. */
  function answer(mine, error, bad) {
    heard(mine, bad)
    self.render()
    if (run?.keys.some(key => mine.keys.includes(key)) || !mine.keys.some(key => taken.get(key)?.run === mine)) return
    mine.keys.forEach((key, i) => { if (taken.get(key)?.run !== mine) mine.gone.add(key) })
    if (bad) {
      fault(mine, error)
      for (const key of mine.keys) if (taken.get(key)?.run === mine) taken.delete(key)
    } else {
      wait(mine, false)
    }
    rest()
    listVer++
    self.render()
  }
  /** The time is over for what has waited too long: nothing stays locked for good, and what may have arrived says so. */
  function overdue() {
    const now = performance.now()
    let some = false
    // A decision without any answer. A text that was written for it stays.
    if (run && now >= run.until) {
      const mine = run
      run = null
      wait(mine, true)
      marks.keys.clear()
      if (draft) draft.told = false
      some = true
    }
    if (undoRun && now >= undoRun) { undoRun = 0; undoBad = on.words.reviewUndoFailed; some = true }
    for (const was of taken.values()) if (!was.late && now >= was.until) some = was.late = true
    if (some) { rest(); listVer++; self.render() } else arm()
  }
  function arm() {
    clearTimeout(waits)
    let next = Math.min(run ? run.until : Infinity, undoRun || Infinity)
    for (const was of taken.values()) if (!was.late) next = Math.min(next, was.until)
    if (next < Infinity) waits = setTimeout(overdue, Math.max(0, next - performance.now()) + 5)
  }
  /**
   * The host may ask the reviewer first. Nothing is on its way then, so no time runs out, and any answer but true ends it without a trace.
   * `open` says whether the decision can still be taken after the question.
   */
  function decide(verdict, keys, open) {
    const unseen = verdict.items.filter(ref => hidden(on.byId.get(ref.id)))
    if (unseen.length) verdict.unseen = unseen
    if (!on.p.onAsk) return dispatch(verdict, keys)
    const mine = run = { asking: true, ids: new Set, refs: [], keys, gone: new Set, problems: [], until: Infinity }
    const now = el.ownerDocument.activeElement, back = { node: now !== el && el.contains(now) ? now : null, action: draft ? SEND : verdict.decision, bar: on.layout === 'cards' && !!on.batch }
    const end = (yes, error) => {
      if (run !== mine) return
      run = null
      // The desk left the page meanwhile: nothing is sent behind the back of the reviewer.
      if (!el) return
      const stands = !off(on) && !undoRun && verdict.items.every((ref, i) => same(on, ref.id, keys[i])) && open()
      if (yes === true && stands) return dispatch(verdict, keys)
      // Yes to something that is no longer so, or a question that failed: nothing was sent, and the items say it.
      if (yes === true || error) for (const ref of verdict.items) {
        const item = on.byId.get(ref.id)
        if (item) failed.set(ref.id, { key: keyOf(item), text: error?.message || (typeof error === 'string' && error) || on.words.reviewFailed, problem: item.problem })
      }
      want = back
      rest()
      listVer++
      self.render()
    }
    let answer
    try { answer = on.p.onAsk(verdict) } catch (error) { return end(false, error || true) }
    if (typeof answer?.then !== 'function') return end(answer)
    // The text cannot be changed under the question.
    self.render()
    answer.then(end, error => end(false, error || true))
  }
  function dispatch(verdict, keys) {
    const mine = run = { n: ++runs, text: verdict.text, ids: new Set(verdict.items.map(ref => ref.id)), decision: verdict.decision, until: patience(), refs: verdict.items, keys, gone: new Set, problems: verdict.items.map(ref => on.byId.get(ref.id)?.problem) }
    for (const id of run.ids) failed.delete(id)
    for (const id of run.ids) runsOf.set(id, [...runsOf.get(id) || [], mine])
    self.render()
    const done = (error, bad) => {
      if (run !== mine) return answer(mine, error, bad)
      run = null
      heard(mine, bad)
      rest()
      if (bad) {
        fault(mine, error)
      } else {
        // The host may pass the items that are left only later. Until then the same item is not decided again.
        wait(mine, false)
        marks.keys.clear()
      }
      listVer++
      self.render()
    }
    let result
    try { result = on.p.onDecide(verdict) } catch (error) { return done(error, true) }
    // A store that says it changed nothing did not take the decision, whatever else it says.
    Promise.resolve(result).then(answer => done(undefined, answer?.changed === 0), error => done(error, true))
  }
  function start(item, id) {
    const d = item.decisions?.find(d => d.id === id)
    // A press on what is no longer on the screen decides nothing.
    if (!d || working() || off(on) || !same(on, item.id, keyOf(item))) return
    const batch = batchOf(on, item), now = resolve(on, item, d, batch), refs = batch.map(refOf), keys = batch.map(keyOf)
    if (now.locked || early()) return
    const one = alone(on, item, batch), open = () => {
      const now = on.byId.get(item.id), mine = now.decisions?.find(d => d.id === id)
      return !!mine && !resolve(on, now, mine, refs.map(ref => on.byId.get(ref.id)), one).locked
    }
    if (!now.text) return decide({ decision: id, items: refs }, keys, open)
    draft = { filter: on.filterId, owner: item.id, decision: id, refs, keys, since: ticks, text: now.text.value ?? '', spec: now.text, label: now.label, told: refs.some((ref, i) => taken.has(keys[i])), many: one ? 0 : batch.length, marked: batch === on.batch, titles: batch.map(item => item.title) }
    draftVer++
    if (!inBar(on, draft)) step(item.id)
    // The second press of two lands where the button that sends stands now.
    rest()
    want = { text: true }
    self.render()
  }
  const blank = draft => !!draft.spec.required && !draft.text.trim()
  function send(byKey) {
    // Command-Return, pressed again while nothing answered, is not a second decision: the button says what it would be.
    if (byKey && draft && !draft.told && draft.keys.some(key => taken.get(key)?.late)) return
    if (!draft || working() || off(on) || blank(draft) || !stands(on, draft) || resolveDraft(on, draft).locked || early()) return
    const mine = draft
    decide({ decision: mine.decision, items: mine.refs, text: mine.text }, mine.keys, () => draft === mine && stands(on, mine) && !resolveDraft(on, mine).locked)
  }
  function cancel() {
    if (!draft || run) return
    want = { action: draft.decision, bar: inBar(on, draft) }
    draft = null
    self.render()
  }
  function copyLost() {
    const area = el.querySelector('.ui-desk-kept textarea'), one = shownOf(lost), done = () => { copied = one; self.render() }
    // Where the browser refuses, the text is selected for the keys of the system.
    const mark = () => { area.focus(); area.select() }
    new Promise(ok => ok(el.ownerDocument.defaultView.navigator.clipboard.writeText(area.value))).then(done, mark)
  }
  function closeLost() {
    // The second of two quick presses would discard the next text unread.
    if (early()) return
    const one = shownOf(lost)
    lost = lost.filter(other => other !== one)
    calm = ''
    want = { node: null }
    rest()
    self.render()
  }
  function press(item, id) {
    if (id === OPEN) return void (early() || on.p.onOpen?.(item.id))
    if (id === CANCEL) return cancel()
    if (id === SEND) return send()
    start(item, id)
  }
  function type(value) {
    if (!draft) return
    const most = draft.spec.maxLength
    if (!run) draft.text = most ? cut(value, most) : value
    draftVer++
    self.render()
  }
  /** `shown` is the decision the bar named when Undo was pressed. */
  async function undo(shown) {
    if (!shown || undoKey(shown) !== undoKey(on.p.undo) || !on.p.onUndo || on.p.locked || working() || expired(shown)) return
    // The bar may name an earlier decision as soon as one was taken back.
    if (performance.now() < undoReady) return void (undoReady = performance.now() + REST)
    const after = undoAfter, mine = undoRun = patience()
    let bad = ''
    undoBad = ''
    self.render()
    try {
      await on.p.onUndo(shown)
      // What the host says was taken back can be decided again. Without its word the desk does not guess which items those are.
      for (const ref of shown.items || []) if (taken.get(keyOf(ref))?.run.n <= after) taken.delete(keyOf(ref))
    } catch (error) { bad = (typeof error === 'string' ? error : error?.message) || on.words.reviewUndoFailed }
    // The desk may have given up on it. What it says about the bar counts while that bar is still there.
    if (undoRun === mine) undoRun = 0
    if (undoKey(shown) === undoKey(on.p.undo)) undoBad = bad
    undoReady = performance.now() + REST
    listVer++
    self.render()
  }

  // ---- The current item, the marks, the filter
  function go(id) {
    if (id === on.cur?.id) return
    step(id)
    self.render()
  }
  const markable = item => can(item) && !taken.has(keyOf(item))
  /** The box of the item is locked, in the frame that is drawn. */
  const still = item => off(f) || !!f.draft || !markable(item)
  function mark(item, set) {
    // A box shows what the desk holds: a press that is not taken is drawn back.
    listVer++
    if (item) kept.delete(item.id)
    if (item && markable(item) && !draft && !working() && !off(on)) {
      set ? marks.keys.set(item.id, keyOf(item)) : marks.keys.delete(item.id)
      // A box in the list opens nothing. On a card the marked one is the current one, as the focus is there.
      if (on.layout === 'cards') step(item.id)
      else went = on.cur && keyOf(on.cur)
    }
    self.render()
  }
  function markAll(set) {
    listVer++
    if (!draft && !working() && !off(on)) {
      marks.keys.clear()
      if (set) for (const item of on.shown) if (markable(item)) marks.keys.set(item.id, keyOf(item))
    }
    self.render()
  }
  function setFilter(id) {
    menuOpen = false
    if (id !== on.filterId) { own.filter = id; on.p.onFilter?.(id) }
    self.render()
  }
  function setLayout(value) {
    own.layout = value
    // The text of several cards goes on beside the list, on the item it was opened for.
    if (draft) step(draft.owner)
    on.p.onLayout?.(value)
    self.render()
  }
  function refresh() {
    // Only what the queue answers opens an item that was decided before the question, and only an item the answer names.
    const asked = new Map(taken)
    Promise.resolve(on.p.onRefresh()).then(answer => {
      if (!Array.isArray(answer)) return
      let open = false
      for (const key of answer.map(keyOf)) if (taken.has(key) && taken.get(key) === asked.get(key)) { taken.delete(key); open = true }
      if (open) { listVer++; self.render() }
    }, () => {}) // The host says why it could not read: nothing opens.
  }
  function move(way, from) {
    const next = on.shown[Math.max(0, Math.min(on.shown.length - 1, on.at + way))]
    if (!next || next === on.cur) return
    want = { row: true, focus: from.matches('.ui-item-whole, .ui-desk-card') }
    go(next.id)
  }
  /** The item that stops a decision of the marked ones: it is shown, the marks stay. */
  function lookAt(id) {
    want = { row: true, focus: true, picture: true }
    id === on.cur?.id ? self.render() : go(id)
  }
  const wake = () => { calm = '' }
  /** In a low window the bar of the marked cards lies over the lower ones: the desk scrolls until what has the focus is clear of it. */
  function focused() {
    wake()
    // WebKit scrolls to the focus itself, and only after the first frame.
    let left = 3
    const clear = () => {
      const now = el?.ownerDocument.activeElement
      if (!pickedBar || !now?.closest('.ui-desk-card') || now.matches('.ui-desk-card')) return
      const over = now.getBoundingClientRect().bottom + 4 - pickedBar.getBoundingClientRect().top
      if (over > 0) el.scrollTop += over
      if (--left) el.ownerDocument.defaultView.requestAnimationFrame(clear)
    }
    if (pickedBar) el.ownerDocument.defaultView.requestAnimationFrame(clear)
  }
  // A press that began on a locked button, or too early, stays one, also when the button is open at the release.
  let barred = null
  function began(event) {
    if (event.type === 'keydown' && (event.repeat || (event.key !== ' ' && event.key !== 'Enter'))) return
    const node = event.target.closest('[data-action]')
    barred = node && (node.getAttribute('aria-disabled') === 'true' || (node.closest('.ui-desk-actions') && early()) || (event.type === 'pointerdown' && node.closest('.ui-desk-picked') && performance.now() < raised + REST)) ? { node, key: event.type === 'keydown' } : null
  }
  function ended(event) {
    // A click of the keyboard has no count.
    if (barred?.node.contains(event.target) && barred.key === !event.detail) { event.preventDefault(); event.stopPropagation() }
    barred = null
  }
  function keys(event) {
    // A key that is held down is one press, also Return and Space on a button whose item has just left, and also the
    // letter that opened a text field: it is not written into it.
    held(event)
    const target = event.target, key = event.key, mod = event.metaKey || event.ctrlKey, low = key.toLowerCase(), cur = on.cur
    if (!event.repeat) heldKey = ''
    else if (low === heldKey) event.preventDefault()
    // WebKit ends an input method before the key that ended it arrives: only the code 229 tells that key apart.
    if (event.defaultPrevented || (event.nativeEvent || event).isComposing || event.keyCode === 229 || event.altKey || event.repeat) return
    if (key === 'Escape' && shownOf(lost) && target.closest('.ui-desk-lost')) { event.preventDefault(); return closeLost() }
    if (key === 'Escape' && draft) { event.preventDefault(); return cancel() }
    if (target.closest(TYPING)) {
      // Only from the open text itself: from a kept one it would send what the reviewer is not looking at.
      if (draft && mod && key === 'Enter' && target.closest('.ui-desk-text')) { event.preventDefault(); send(true) }
      return
    }
    if (key === 'ArrowUp' || key === 'ArrowDown' || key === 'Tab') wake()
    if (off(on)) return
    if (mod && low === 'z' && !event.shiftKey) { if (on.p.undo && calm !== 'lost') { event.preventDefault(); undo(on.p.undo) } return }
    if (calm || mod || event.shiftKey || draft || !cur || target.closest('[role=radiogroup], [role=menu], summary')) return
    if (key === 'ArrowUp' || key === 'ArrowDown') { event.preventDefault(); return move(key === 'ArrowUp' ? -1 : 1, target) }
    // On a control a letter or Space is that control's. Two exceptions, both about the current item: on its row a letter
    // and Space act on it, and on its decision buttons a letter does, so the keys go on after a press on Approve.
    // Someone was writing about another item: until that text is closed only the buttons decide.
    if (shownOf(lost)) return
    const control = target.closest('a, button, input, label')
    const row = !!control && control.classList.contains('ui-item-whole') && !!control.getAttribute('aria-current')
    const bar = !!control?.closest('.ui-desk-picked'), item = (bar && on.lead) || cur
    const mine = !!control && !!control.closest('.ui-desk-actions') && (on.layout === 'list' || bar || !!control.closest('.ui-desk-card[data-current]'))
    if (working() || (control && !row && !mine)) return
    if (key === ' ') { if (can(cur) && (!control || row)) { event.preventDefault(); mark(cur, !on.marked.has(cur.id)) } return }
    const d = low.length === 1 && item.decisions?.find(d => d.key?.toLowerCase() === low)
    // About an item whose first decision may have arrived no letter decides: only the button, which says that it is again.
    if (d) { event.preventDefault(); heldKey = low; if (!batchOf(on, item).some(late)) start(item, d.id) }
  }

  // ---- Pictures
  function say(item, event) {
    let done = said.get(item)
    if (!done) said.set(item, done = new Set)
    if (done.has(event)) return
    done.add(event)
    on.p.onPicture?.(refOf(item), event)
  }
  /** The item has a picture that was not seen as it is now. */
  const hidden = item => {
    const was = item?.picture && saw.get(item.id)
    return !!item?.picture && !(was && was.key === keyOf(item) && was.src === item.picture.src)
  }
  /** An image has loaded. From here on the browser says whether it is in view, also when it was in view before. */
  function load(item, img) {
    loaded.set(img, { item, src: item.picture.src })
    sight?.unobserve(img)
    sight?.observe(img)
  }
  /** Half of the picture is in view, or a quarter that fills the room in which the items scroll: a tall picture in a low window. */
  function enough({ target, intersectionRatio: part, intersectionRect: seen, rootBounds }) {
    return seen.height > 0 && part >= .249 && (part >= .499 || seen.height >= .9 * Math.min(target.closest('.ui-desk-items, .ui-desk-scroll').clientHeight, rootBounds?.height ?? Infinity))
  }
  /** In a low window the bar of the marked cards lies over the lower ones. The observer does not know it. */
  function covered(img) {
    if (!pickedBar) return false
    const top = pickedBar.getBoundingClientRect().top, end = node => node.getBoundingClientRect().bottom - 1
    return top < end(pickedBar.previousSibling) && top < end(img)
  }
  function sighted(entries) {
    for (const entry of entries) {
      const img = entry.target, was = loaded.get(img)
      // The image left, or its next address is still on its way: that one is looked at when it has loaded.
      if (!img.isConnected || img.getAttribute('src') !== was.src) { sight.unobserve(img); continue }
      // Nobody sees a page in the background. look() asks again when it comes to the front.
      if (!entry.isIntersecting || !enough(entry) || img.ownerDocument.visibilityState === 'hidden') continue
      // The observer does not know these two, and does not say when they end.
      if (covered(img) || img.ownerDocument.defaultView.getComputedStyle(img).visibility !== 'visible') { clearTimeout(sightTimer); sightTimer = setTimeout(look, 500); continue }
      sight.unobserve(img)
      saw.set(was.item.id, { key: keyOf(was.item), src: was.src })
      say(was.item, 'shown')
    }
  }
  /** Looks again at every loaded picture that was not seen: after the page was in the background, and after another attach. */
  function look() {
    if (!el || el.ownerDocument.visibilityState === 'hidden') return
    for (const img of el.querySelectorAll('.ui-desk-media img')) {
      const item = on.byId.get(img.closest('.ui-desk-card')?.dataset.id ?? on.cur?.id)
      if (img.complete && item?.picture?.src === img.getAttribute('src') && (loaded.has(img) || img.naturalWidth) && !said.get(item)?.has('shown')) load(item, img)
    }
  }
  function fail(item) {
    broken.add(item)
    listVer++
    say(item, 'failed')
    self.render()
  }

  // The browser says which cards it does not lay out. They do not take part in the look of a running decision: in WebKit
  // with 1,000 cards that change took two thirds of the work of a decision. An engine without this event dims every card.
  const skips = event => { if (event.target.classList?.contains('ui-desk-card')) event.target.toggleAttribute('data-far', event.skipped) }

  // ---- What an item shows
  const pill = (text, tone, key) => h('span', { key, className: 'rd-status', 'data-tone': tone || 'neutral' }, text)
  const quiet = (text, key) => h('span', { key, className: 'ui-desk-quiet' }, text)
  const cap = (text, key) => h('kbd', { key, className: 'rd-key' }, text)
  // `mixed`: some, not all. The property that draws it has no attribute: `commit` sets it from this state.
  const box = (key, on, name, change, still, mixed) => h('input', { key, type: 'checkbox', className: 'r-check', tabIndex: 0, checked: on, 'aria-label': name, 'aria-checked': mixed ? 'mixed' : undefined, 'aria-disabled': still ? 'true' : undefined, onChange: event => { const next = event.target.checked; event.target.checked = on; change(next) } })

  function meta(item, card) {
    const maker = item.maker
    return h('div', { key: 'meta', className: 'ui-desk-line' },
      card && can(item) ? h('label', { key: 'box', className: 'ui-desk-box' }, box('b', f.marked.has(item.id), words.reviewMark(item.title), on => mark(item, on), still(item))) : null,
      maker?.handle ? h('strong', { key: 'handle', dir: 'auto' }, '@' + maker.handle) : item.badge ? pill(item.badge, item.tone, 'badge') : null,
      maker?.note ? pill(maker.note, 'active', 'note') : null,
      maker?.name || item.subtitle ? quiet(maker?.name || item.subtitle, 'name') : null,
      card && item.age ? quiet(item.age, 'age') : null,
      (item.marks || []).map((text, i) => pill(text, 'neutral', 'm' + i)))
  }
  const why = item => item.why ? h('div', { key: 'why', className: 'r-notice', 'data-tone': 'warning' }, glyph(h, 'alert', 16), words.reviewWhy(item.why)) : null
  /** What the desk says about a decision that failed: about the item as it was then, and until the host has its own sentence. */
  function faultOf(item) {
    const fault = failed.get(item.id)
    return fault && fault.key === keyOf(item) && !answered(item, fault.problem) ? fault.text : undefined
  }
  function problem(item) {
    const text = faultOf(item) ?? item.problem
    return text ? h('div', { key: 'bad', className: 'r-notice ui-desk-problem', 'data-tone': 'error', role: 'alert' }, glyph(h, 'alert', 16), text) : null
  }
  /** The first decision got no answer in time. This stands on the item until the queue answers. */
  function doubt(item) {
    const was = taken.get(keyOf(item))
    if (!was?.late) return null
    return h('div', { key: 'late', className: 'r-notice ui-desk-late', 'data-tone': 'warning', role: 'alert' }, glyph(h, 'alert', 16), words.reviewLate(item.decisions?.find(d => d.id === was.decision)?.label ?? was.decision))
  }
  function picture(item, card) {
    const pic = item.picture
    if (!pic) return null
    const bad = broken.has(item)
    return h('div', { key: 'media', className: 'ui-desk-media' },
      h('div', { key: 'p', className: 'rd-picture', 'data-want': pic.src ? undefined : 'full', 'data-id': pic.src ? undefined : item.id },
        pic.src && !bad
          ? h('img', { key: 'i', alt: item.title, width: pic.width, height: pic.height, loading: card ? 'lazy' : undefined, decoding: 'async', onLoad: event => load(item, event.target), onError: () => fail(item), src: pic.src })
          : h('small', { key: 't' }, bad ? words.reviewPictureFailed : words.loading)),
      pic.note && !card ? quiet(h('bdi', null, pic.note), 'note') : null)
  }
  function checks(item) {
    if (!item.checks?.length) return null
    const key = keyOf(item), ran = item.checks.filter(check => check.state !== 'skipped'), states = words.reviewCheckStates
    const title = words.reviewChecks(ran.filter(check => check.state === 'passed').length, ran.length)
    return h('details', { key: 'checks', className: 'r-details ui-desk-checks', open: gates.has(key) ? true : undefined, onToggle: event => {
      const open = event.currentTarget.open
      if (open === gates.has(key)) return
      open ? gates.add(key) : gates.delete(key)
      self.render()
    } },
      h('summary', { key: 's' }, title, glyph(h, 'chevronRight', 14)),
      steps.view({ label: title, steps: item.checks.map((check, i) => ({ id: String(i), label: check.label, detail: check.detail, state: CHECK[check.state] })), labels: { stepStates: { ok: states.passed, failed: states.failed, skipped: states.skipped } } }, h, null))
  }
  function writer() {
    const draft = f.draft, spec = draft.spec
    input.props = { label: spec.label, hint: spec.hint, hintPlace: 'above', rows: spec.rows || 2, value: draft.text, onChange: type, required: spec.required, className: 'ui-desk-text' }
    return h('div', { key: 'write', className: 'ui-desk-write' }, field.view(input.props, h, input))
  }
  /** What became of the item of a text, and the text, to be copied or closed. Only the sentence is an alert, so it is heard once. */
  function salvage() {
    const now = f.kept
    if (!now) return null
    const item = now.items.find(item => news(f, item)) || now.items[0], word = news(f, item), names = now.items.map(item => words.reviewNamed(item.title))
    rescue.props = { label: now.label, rows: 2, value: now.text, className: 'ui-desk-kept' }
    return h('div', { key: 'lost', className: 'r-notice ui-desk-lost', 'data-tone': 'warning', 'data-parts': '' }, glyph(h, 'alert', 16),
      h('div', { key: 'b', className: 'r-notice-body' },
        // Of an item this desk decided about itself the host is not asked what others did.
        h('span', { key: 't' + now.items[0].key, role: 'alert' }, word ? (!runsOf.has(item.id) && f.p.gone?.(item.ref) || words[word](words.reviewNamed(item.title))) + ' ' + words.reviewKept : words.reviewKeptFor(words.reviewBoth(names.length > 3 ? [names[0], words.reviewMore(names.length - 1)] : names))),
        field.view(rescue.props, h, rescue),
        h('div', { key: 'a', className: 'r-notice-actions' },
          actionButton(h, { id: COPY, label: copied === now ? words.copied : words.copyText }, copyLost),
          actionButton(h, { id: CLOSE, label: words.close }, closeLost))))
  }
  function copy(item, card) {
    const edit = f.draft?.owner === item.id && !inBar(f, f.draft) ? f.draft : null, replaces = edit && edit.spec.value !== undefined
    return h('div', { key: 'copy', className: 'ui-desk-copy' },
      card ? null : meta(item, false),
      card ? null : why(item),
      card ? null : problem(item),
      card ? null : doubt(item),
      card ? null : h('h2', { key: 'title', className: 'ui-desk-title' }, item.title),
      replaces ? writer() : item.text ? h('div', { key: 'text', className: 'ui-desk-body' }, item.text) : null,
      item.tags?.length ? quiet(item.tags.flatMap((tag, i) => [i ? ' ' : null, h('bdi', { key: i }, '#' + tag)]), 'tags') : null,
      item.note ? quiet(item.note, 'note') : null,
      item.open && can(item) ? actionButton(h, { id: OPEN, label: item.open, glyph: 'external', tone: 'ghost' }, () => press(item, OPEN)) : null,
      card ? null : checks(item),
      !card && item.facts?.length ? facts.view({ facts: item.facts.map((fact, i) => ({ id: String(i), label: fact.label, value: fact.value })) }, h, null) : null,
      edit && !replaces ? writer() : null)
  }
  /**
   * The row of buttons of an item: its decisions, or the two of an open text, or the button that opens it. `place` is 'card', or 'bar' for
   * the one of all marked cards. The buttons of a marked card rest: they keep their words and their place, and the bar decides.
   */
  function actions(item, place) {
    // A card is drawn again only when something of its own changed, so the lock of a running decision is on the desk for the other cards.
    const { p, words } = f, card = place === 'card', bar = place === 'bar', rests = card && f.marked.has(item.id)
    const edit = bar ? inBar(f, f.draft) && f.draft : f.draft?.owner === item.id && !inBar(f, f.draft) ? f.draft : null, busy = !rests && going() && run.ids.has(item.id), lock = off(f) || rests || (card ? busy : going() || !!undoRun)
    const batch = edit ? edit.refs : can(item) && !rests ? batchOf(f, item) : [item], many = edit ? !!edit.many : !alone(f, item, batch)
    // The spoken name says what the button acts on. A button for the marked items has that in its text.
    const name = card && !many ? label => label + ': ' + item.title : () => undefined
    let end, reason = p.locked || ''
    if (edit) {
      const now = busy ? {} : resolveDraft(f, edit), submit = edit.spec.submit && (now.again?.(edit.spec.submit) ?? edit.spec.submit), label = submit ? (edit.many ? words.reviewForMarked(submit, edit.many) : submit) : now.again ? now.label : edit.label
      if (now.locked && now.why && !reason) reason = now.why
      end = [{ id: CANCEL, label: words.cancel, name: name(words.cancel), tone: 'neutral', disabled: going() }, { id: SEND, label, name: name(label), tone: 'primary', disabled: !busy && (lock || !!now.locked || blank(edit)), busy }]
    } else if (!can(item)) end = item.open ? [{ id: OPEN, label: item.open, name: name(item.open), tone: 'primary' }] : []
    else {
      // For several marked items the buttons are the same in the list and in the bar of the cards: none that is for one item only.
      end = (bar || many ? item.decisions.filter(d => !d.single) : item.decisions).map(d => {
        const now = resolve(f, item, d, batch), running = busy && run.decision === d.id
        if (now.locked && now.why && !reason) reason = now.why
        return { id: d.id, label: now.label, name: name(now.label), tone: d.tone || 'neutral', shortcut: card || batch.some(late) ? undefined : d.key?.toUpperCase(), disabled: !running && (lock || now.locked), busy: running }
      })
    }
    // While a text is open the item is only named: another current item would end the text.
    if (typeof reason === 'object') reason = f.draft ? reason.link + reason.rest : [h('button', { key: 'go', type: 'button', tabIndex: 0, className: 'ui-desk-link', onClick: (id => () => lookAt(id))(reason.id) }, reason.link), reason.rest]
    // The row of buttons belongs to these items as they are drawn: for others it is another row, and a press that began here is lost.
    const key = [edit ? ':write' : ':decide', bar ? '' : keyOf(item), ...(batch === f.batch ? [f.markSign] : batch.map(keyOf)), ...(edit ? [] : end.map(a => a.label))].join('\n')
    return barView({ label: many ? words.reviewMarked(batch.length) : item.title, end, reason, describedBy: rests ? self.id + '-rests' : undefined, size: card ? undefined : 'large', onAction: id => press(item, id), pinned: false, className: 'ui-desk-actions' + (many && !card ? ' ui-desk-many' : '') + (bar && !f.marked.has(f.cur?.id) ? ' ui-desk-keyless' : '') }, h, { key, id: self.id + '-a' + (card ? number(item.id) : bar ? 'b' : '') })
  }

  /** How many are marked, and what a press does to them. */
  function marksLine() {
    const { batch } = f, sum = batch ? summary() : ''
    return batch ? h('div', { key: 'marks', className: 'ui-desk-line ui-desk-marks' }, pill(words.reviewMarked(batch.length), 'active', 'n'), sum ? h('span', { key: 'l', className: 'ui-desk-quiet ui-desk-sum' }, sum) : null) : null
  }
  /** One bar for all marked cards, at the lower edge as in the list. The cards get lower by its height, and none of them moves. */
  function picked() {
    const write = inBar(f, f.draft), base = f.lead || (write && f.byId.get(f.draft.owner))
    return base ? h('div', { key: 'foot', className: 'ui-desk-foot ui-desk-picked' + (write ? ' ui-desk-writes' : ''), ref: node => { pickedBar = node } },
      // Read with the resting buttons of every marked card. One text for all of them.
      h('span', { key: 'rests', id: self.id + '-rests', hidden: true }, words.reviewInBar),
      marksLine(), write ? writer() : null, actions(base, 'bar')) : null
  }
  function card(item) {
    const { p } = f, now = item === f.cur, mine = f.marked.has(item.id), busy = going() && run.ids.has(item.id)
    // What is read is drawn apart from what is pressed: a mark or a lock draws the box and the buttons again, not the text and the picture.
    const read = [f.draft?.owner === item.id && !inBar(f, f.draft) ? draftVer : 0, late(item), faultOf(item), gates.has(keyOf(item)), broken.has(item)].join('\n')
    const sign = [read, now, mine, taken.has(keyOf(item)), busy ? run.decision : '', !!f.draft, p.locked, !!p.loading].join('\n')
    let hit = cards.get(item.id)
    if (!hit || hit.item !== item || hit.sign !== sign || hit.words !== words) {
      const body = hit && hit.item === item && hit.read === read && hit.words === words ? hit.body : [
        h('h3', { key: 'title', className: 'ui-desk-title' }, item.title),
        why(item), problem(item), doubt(item),
        h('div', { key: keyOf(item), className: 'ui-desk-pair' }, picture(item, true), copy(item, true)),
        checks(item)]
      hit = { item, sign, read, words, body, view: h('li', {
        key: item.id, tabIndex: -1, 'aria-label': item.title, className: 'r-panel ui-desk-card', 'data-id': item.id, 'data-current': now ? '' : undefined, 'aria-current': now ? 'true' : undefined, 'data-busy': busy ? '' : undefined,
        onClick: event => { if (!event.target.closest(CONTROL)) go(item.id) }, onFocus: () => go(item.id),
        // For the colour of a marked card, as a marked row has it.
        'data-marked': mine ? '' : undefined,
      },
        meta(item, true),
        ...body,
        actions(item, 'card')) }
    }
    return hit
  }
  function grid() {
    const { p, shown } = f, next = new Map, out = []
    for (const item of shown) { const hit = card(item); next.set(item.id, hit); out.push(hit.view) }
    cards = next
    if (p.loading && !shown.length) for (let i = 0; i < 3; i++) out.push(h('li', { key: ' wait' + i, className: 'r-panel ui-desk-card', 'data-wait': '', 'aria-hidden': 'true' }))
    return h('ul', { key: 'cards', className: 'ui-desk-cards', role: 'list', 'aria-label': words.reviewItems, 'aria-busy': p.loading ? 'true' : undefined }, out)
  }
  /** One row of the list. A row that did not change is not drawn again: a step in a thousand items draws two. */
  const handlers = { whole: true, onOpen: go, onSelect: (id, set) => mark(on.byId.get(id), set) }
  function line(item) {
    const pic = item.picture, bad = broken.has(item), set = f.marked.has(item.id), now = item === f.cur, shut = can(item) && still(item)
    const hit = kept.get(item.id)
    if (hit && hit.item === item && hit.words === words && hit.bad === bad && hit.set === set && hit.now === now && hit.shut === shut) return hit
    const src = pic && !bad ? pic.thumb || pic.src : undefined
    return { item, words, bad, set, now, shut, row: itemRow(h, handlers, {
      id: item.id, title: item.title, label: item.subtitle ? item.title + ', ' + item.subtitle : item.title, current: now,
      selected: set, selectLabel: can(item) ? words.reviewMark(item.title) : undefined, selectLocked: shut,
      // The picture stays on a marked row: that is when the reviewer needs it. The box of the row lies over its corner.
      leading: !pic ? glyph(h, item.glyph || 'message', 16)
        : src ? h('img', { alt: '', loading: 'lazy', decoding: 'async', onError: () => fail(item), src })
          : h('span', { className: 'ui-desk-thumb', 'data-want': bad ? undefined : 'thumb', 'data-id': item.id }, glyph(h, 'image', 14)),
      meta: item.subtitle,
      status: [item.age ? quiet(item.age, 'age') : null, item.badge ? pill(item.badge, item.tone, 'kind') : null].filter(Boolean),
    }) }
  }
  /** The list beside the current item: the item list of the library, each row one button. */
  function listed() {
    const { p, shown, cur } = f, sign = [shown, cur?.id, f.markSign, listVer, words, p.loading, p.locked, !!f.draft]
    if (rail && rail.sign.every((value, i) => value === sign[i])) return rail.view
    const next = new Map, view = rows.view({
      ...handlers, label: words.reviewItems, kind: 'files', size: 'small', className: 'ui-desk-list',
      loading: p.loading && !shown.length ? 6 : undefined, loadingLabel: words.loading,
      items: shown.map(item => { const hit = line(item); next.set(item.id, hit); return hit }),
    }, h, null)
    kept = next
    rail = { sign, view }
    return view
  }
  function detail() {
    const cur = f.cur
    if (!cur) return null
    return h('div', { key: 'detail', className: 'ui-desk-detail', role: 'group', 'aria-label': cur.title },
      h('div', { key: 'scroll', className: 'ui-desk-scroll' }, h('div', { key: keyOf(cur), className: 'ui-desk-pair' }, picture(cur, false), copy(cur, false))),
      h('div', { key: 'foot', className: 'ui-desk-foot' },
        marksLine(),
        h('span', { key: 'keys', className: 'ui-desk-keys' }, cap('↑', 'u'), cap('↓', 'd'), h('span', { key: 'm' }, words.reviewMove)),
        actions(cur)))
  }

  /** What is marked, by kind, and what a press publishes: only what the items and their decisions say. */
  function summary() {
    const { batch, p } = f, kinds = new Map
    for (const item of batch) { const kind = item.filter ?? item.badge; kinds.set(kind, [...kinds.get(kind) || [], item]) }
    const nameOf = (kind, items) => { const filter = p.filters?.find(filter => filter.id === kind), one = items[0].badge || filter?.label; return { filter, one, many: filter?.label || one } }
    const out = []
    if (kinds.size > 1) {
      const parts = [...kinds].map(([kind, items]) => { const { filter, one, many } = nameOf(kind, items); return filter?.counted?.(items.length) ?? (one && words.reviewCounted(items.length, one, many)) })
      if (parts.every(Boolean)) out.push(words.reviewSum(parts))
    }
    // In the list the buttons are those of the current item: what it cannot do is not said.
    for (const d of (f.layout === 'cards' ? f.lead : f.cur).decisions || []) {
      const { goes, stay } = d.single ? {} : together(f, d, batch)
      if (!goes?.length || goes.length === batch.length) continue
      const kind = goes[0].filter ?? goes[0].badge, { one, many } = goes.every(item => (item.filter ?? item.badge) === kind) ? nameOf(kind, goes) : {}
      out.push(words.reviewPublishes([...stay][0], goes.length, goes.length > 1 ? many : one))
    }
    return out.join(' ')
  }

  // ---- The head: filters, layout, refresh, what is marked
  const count = (f, filter) => filter.count !== undefined ? filter.count : filter.all ? f.items.length : f.counts.get(filter.id) || 0
  const menuOptions = f => ({
    label: f.words.reviewFilter, anchor: menuOpen ? filterButton : null, onSelect: setFilter, onClose() { menuOpen = false; self.render() },
    items: [{ kind: 'group', select: 'one', items: (f.p.filters || []).map(filter => ({ id: filter.id, label: filter.label, detail: count(f, filter) == null ? undefined : String(count(f, filter)), checked: filter.id === f.filterId })) }],
  })
  function head(asCards) {
    const { p, shown, marked, filterId, layout, hints } = f, filters = p.filters || [], chosen = filters.find(filter => filter.id === filterId), able = shown.filter(markable), every = !!able.length && marked.size === able.length
    const text = chosen ? chosen.label + (count(f, chosen) == null ? '' : ' ' + count(f, chosen)) : ''
    return h('div', { key: 'head', className: 'ui-desk-head' },
      h('div', { key: 'bar', className: 'r-controls ui-desk-bar', role: 'group', 'aria-label': p.label || words.review },
        filters.length ? h('div', { key: 'f', className: 'ui-desk-filter', 'data-menu': fits ? undefined : '', ref: node => { filterBox = node } },
          segments.view({ label: words.reviewFilter, items: filters.map(filter => ({ value: filter.id, label: filter.label, count: count(f, filter) ?? undefined })), value: filterId, onChange: setFilter }, h, null),
          fits ? null : h('button', {
            key: 'm', type: 'button', tabIndex: 0, className: 'r-button ui-desk-pick', 'data-tone': 'outline', 'aria-haspopup': 'menu', 'aria-expanded': String(menuOpen), 'aria-label': words.reviewFilter + ': ' + text,
            ref: node => { filterButton = node }, onClick() { menuOpen = !menuOpen; self.render() },
          }, h('span', { key: 't' }, text), glyph(h, 'chevronDown', 14)),
          !fits && !self.dom ? h(Menu, { key: 'menu', ...menuOptions(f) }) : null) : h('span', { key: 'f', className: 'ui-desk-filter' }),
        p.onLayout || p.layout === undefined ? segments.view({
          label: words.reviewLayout, value: layout, onChange: setLayout,
          items: [{ value: 'list', label: words.reviewAsList, glyph: 'list', only: true }, { value: 'cards', label: words.reviewAsCards, glyph: 'grid', only: true }],
        }, h, null) : null,
        p.onRefresh ? h('button', { key: 'r', type: 'button', tabIndex: 0, className: 'r-button r-only', 'data-tone': 'ghost', 'aria-label': words.reviewRefresh, title: words.reviewRefresh, onClick: refresh }, glyph(h, 'refresh', 16)) : null),
      p.hint ? h('p', { key: 'hint', className: 'ui-desk-hint' }, p.hint) : null,
      // The line stays while something runs, so that no card moves up under the pointer.
      asCards && shown.some(can) ? h('div', { key: 'all', className: 'ui-desk-line' },
        // Some marked, not all: the box is mixed, and a press marks all that are shown.
        h('label', { key: 'a', className: 'ui-desk-all' }, box('b', every, undefined, markAll, off(f) || !!f.draft || going() || !!undoRun || !able.length, !every && marked.size > 0), words.reviewSelectAll),
        hints.length ? h('span', { key: 'k', className: 'ui-desk-keys' }, h('span', { key: 't' }, words.reviewKeys), hints.map(([key, label]) => [cap(key.toUpperCase(), 'k' + key), h('span', { key: 'l' + key }, label)])) : null) : null)
  }
  function undoBar() {
    const { p } = f, shown = p.locked ? null : p.undo
    if (!p.undo && !p.onUndo) return null
    // The place is there before the first decision and stays: no button moves when the bar comes or goes.
    return h('div', { key: 'tray', className: 'ui-desk-tray' }, shown ? h('div', { key: 'undo', className: 'ui-desk-undo', role: 'status' },
      h('div', { key: 't', className: 'ui-desk-undo-text' }, undoBad ? h('span', { key: 'e', className: 'ui-desk-bad', role: 'alert' }, undoBad) : null, h('span', { key: 't' }, shown.text)),
      // The button belongs to the decision it names: a press that began on another one is lost.
      actionButton(h, { id: UNDO, label: words.reviewUndo, tone: 'neutral', shortcut: '⌘Z', disabled: !undoRun && (expired(shown) || going()), busy: !!undoRun }, () => undo(shown), { key: UNDO + undoKey(shown) })) : null)
  }

  // ---- After a view is in the document
  // `focus` of the handle lies over the method of the element, so the region is focused through the platform's own.
  const hold = (node, options = { preventScroll: true }) => node === el ? el.ownerDocument.defaultView.HTMLElement.prototype.focus.call(el, options) : node.focus(options)
  function refocus() {
    const doc = el.ownerDocument, { layout, had } = on, scope = layout === 'cards' ? el.querySelector((want || had)?.bar ? '.ui-desk-picked' : '.ui-desk-card[data-current]') : el
    const button = id => [...((id === UNDO ? el : scope)?.querySelectorAll('[data-action]') || [])].find(node => node.dataset.action === id)
    const row = () => el.querySelector(layout === 'cards' ? '.ui-desk-card[data-current]' : '.ui-item-whole[aria-current]')
    const area = () => el.querySelector('.ui-desk-text textarea'), wasSent = sent || going()
    on.had = null
    sent = false
    if (want) {
      const now = want
      want = null
      if (now.text) {
        area()?.focus({ preventScroll: true })
        return void (on.draft && inBar(on, on.draft) && pickedBar?.scrollIntoView?.({ block: 'nearest' }))
      }
      // After a question of the host. A dialog gives the focus back itself; what someone went to meanwhile keeps it.
      if ('node' in now) {
        if (!doc.activeElement || doc.activeElement === doc.body) hold((now.node?.isConnected && now.node) || button(now.action) || row() || el)
        return
      }
      if (now.action) return void hold(button(now.action) || el)
      const target = row()
      if (now.focus) target?.focus()
      else target?.scrollIntoView?.({ block: 'nearest' })
      // What stops a decision is mostly a picture that was not seen, and a card can be higher than the room.
      if (now.picture) (layout === 'cards' ? target : el)?.querySelector('.ui-desk-media')?.scrollIntoView?.({ block: 'nearest' })
      return
    }
    if (!had || (doc.activeElement && doc.activeElement !== doc.body)) return
    // A control that was moved in the document lost the focus on the way. React gives it back itself.
    if (had.node.isConnected) return void (self.dom && hold(had.node))
    if (had.text) {
      const now = area()
      if (now) return void hold(now)
      // Never into the notice of an older text.
      const kept = on.fresh && el.querySelector('.ui-desk-kept textarea')
      if (kept) {
        hold(kept)
        // The notice stands at the upper end, which a low window may have scrolled away. Only the desk scrolls, not the page around it.
        const box = kept.getBoundingClientRect(), room = el.getBoundingClientRect(), over = Math.min(box.top - room.top, Math.max(0, box.bottom - room.bottom))
        if (over) el.scrollTop += over
        return
      }
      // The field left while someone may still be typing: the desk has the focus, and the letters that follow decide nothing.
      hold(el)
      calm = wasSent ? 'sent' : 'lost'
      return
    }
    // The control with the focus left. The same button has it only while it acts on the same items. For another item its
    // row or card has it: the letters work there, and a second Return decides nothing.
    const stays = had.action === UNDO || (had.action && had.acts === (had.bar ? barActs(on) : acts(on)))
    hold((stays && button(had.action)) || ((had.row || had.action || layout === 'list') && row()) || el)
  }
  function measure() {
    const bar = filterBox?.querySelector('.ui-segment-bar')
    if (!bar) return
    const now = bar.offsetWidth <= filterBox.clientWidth + 1
    if (now !== fits) { fits = now; if (now) menuOpen = false; self.render() }
  }

  const e = {
    sync, keys, wake, focused, head, grid, listed, detail, picked, salvage, undoBar,
    get running() { return going() || !!undoRun },
    host(node) { menuHost = node },
    attach(root) {
      el = root
      const view = root.ownerDocument.defaultView
      if (view.IntersectionObserver) watch = new view.IntersectionObserver(entries => {
        for (const entry of entries) if (entry.isIntersecting) {
          watch.unobserve(entry.target)
          const item = on.byId.get(entry.target.dataset.id)
          if (item) say(item, entry.target.dataset.want)
        }
      }, { root, rootMargin: '200px' })
      // No margin, and the window as its root: also what the page around the desk cuts off is not in view.
      if (view.IntersectionObserver) sight = new view.IntersectionObserver(sighted, { threshold: PARTS })
      fresh = true
      root.ownerDocument.addEventListener('visibilitychange', look)
      const presses = [['pointerdown', began], ['keydown', began], ['click', ended]]
      for (const [type, on] of presses) root.addEventListener(type, on, true)
      root.addEventListener(SKIPS, skips, true)
      if (view.ResizeObserver) { sizes = new view.ResizeObserver(measure); sizes.observe(root) }
      return () => {
        for (const [type, on] of presses) root.removeEventListener(type, on, true)
        root.removeEventListener(SKIPS, skips, true)
        root.ownerDocument.removeEventListener('visibilitychange', look)
        clearTimeout(sightTimer)
        watch?.disconnect()
        sight?.disconnect()
        sizes?.disconnect()
        clearTimeout(undoTimer)
        clearTimeout(waits)
        menuNode?.dispose()
        watch = sight = sizes = sized = menuNode = el = null
        // StrictMode attaches the same elements again: the new observer has to look at all of them.
        asked = new WeakMap
        undoSign = ''
      }
    },
    commit() {
      drawing = null
      if (!el) return
      on = frames.get(self.props) || on
      const { p, cur } = on
      settle(on)
      arm()
      input.e.commit()
      rescue.e.commit()
      // The box of all cards shows that only some are marked.
      const all = el.querySelector('.ui-desk-all > input')
      if (all) all.indeterminate = all.getAttribute('aria-checked') === 'mixed'
      // What is written while the text is on its way would be lost.
      const area = el.querySelector('.ui-desk-text textarea')
      if (area) area.readOnly = !!run
      const old = el.querySelector('.ui-desk-kept textarea')
      if (old) old.readOnly = true
      // The filters that do not fit are a menu, in the DOM form a node of its own.
      if (self.dom && menuHost) {
        if (!fits && !menuNode && menuOpen) menuHost.append(menuNode = Menu(menuOptions(on)))
        else menuNode?.update(fits ? { anchor: null } : menuOptions(on))
      }
      if (sizes && filterBox && sized !== filterBox) { sized = filterBox; sizes.observe(filterBox) }
      for (const node of el.querySelectorAll('[data-want]')) {
        const item = on.byId.get(node.dataset.id), sign = node.dataset.want + '\n' + (item && keyOf(item))
        if (asked.get(node) === sign) continue
        asked.set(node, sign)
        // An element that was looked at for another revision is looked at afresh.
        if (watch) { watch.unobserve(node); watch.observe(node) }
        else if (item) say(item, node.dataset.want)
      }
      // Pictures that had loaded before the desk was there, as in a page that came from a server.
      if (fresh) { fresh = false; look() }
      // WebKit works out the room under the last card after it has moved cards that stood at their end. They go back before they are painted.
      if (placed) {
        const { box, top, of } = placed
        placed = null
        if (box.isConnected && of.shown === on.shown && (of.markSign !== on.markSign || !!of.draft !== !!on.draft) && box.scrollTop < top) box.scrollTop = top
      }
      const key = cur && keyOf(cur), now = [on.layout, !!on.draft, cur && late(cur), acts(on), on.markSign].join('\n'), bar = on.layout === 'cards' && !!on.batch
      if (bar && !front?.bar) raised = performance.now()
      // Something else is in front of the reviewer, or a card stands where another one stood.
      if (now !== front?.now && went !== key) rest()
      else if (on.layout === 'cards' && stood && stood !== on.shown && stood.some((item, i) => on.shown[i]?.id !== item.id)) rest()
      front = { now, bar }
      went = undefined
      stood = on.layout === 'cards' ? on.shown : null
      if (key !== drawnKey) { drawnKey = key; const scroll = el.querySelector('.ui-desk-scroll'); if (scroll) scroll.scrollTop = 0 }
      refocus()
      // Undo ends by itself: its button is locked when the time is over.
      if (undoKey(p.undo) !== undoNow) { undoNow = undoKey(p.undo); undoAfter = runs }
      const sign = p.undo ? undoKey(p.undo) + '\n' + p.undo.until : ''
      if (sign !== undoSign) {
        undoSign = sign
        clearTimeout(undoTimer)
        if (undoBad) { undoBad = ''; self.render() }
        const left = p.undo?.until == null ? NaN : time(p.undo.until) - Date.now()
        if (left > 0) undoTimer = setTimeout(() => self.render(), Math.min(left + 20, 2 ** 31 - 1))
      }
      if (!!draft !== writing) { writing = !!draft; p.onWriting?.(writing) }
      if (cur?.id !== told) {
        told = cur?.id
        // What came from the host is not said back to it: the two would go on answering each other.
        if (knows !== told) {
          knows = told
          if (p.current !== undefined) echoes = [...echoes.filter(step => step.until > Date.now()), { id: told, until: Date.now() + 2000 }]
          p.onCurrent?.(told)
        }
      }
    },
    handle: {
      show(id) {
        const item = on?.byId.get(id)
        if (!item) return
        if (!on.ids.has(id)) {
          const filters = on.p.filters || [], next = filters.find(filter => filter.all) || filters.find(filter => filter.id === item.filter)
          if (next && next.id !== on.filterId) { own.filter = next.id; on.p.onFilter?.(next.id) }
        }
        step(id)
        want = { row: true }
        self.render()
      },
      focus(options) {
        if (!el) return
        const target = el.querySelector(on.layout === 'cards' ? '.ui-desk-card[data-current] :is(.ui-action, .r-check)' : '.ui-item-whole[aria-current]') || el
        hold(target, options)
      },
    },
  }
  return e
}

export function view(p, h, self) {
  const e = self.e, f = e.sync(p, h), words = f.words, cards = f.layout === 'cards', before = [...list(p.before), e.salvage()].filter(Boolean), bare = !f.shown.length && !p.loading
  return h('div', {
    ref: self.root, id: p.id, className: cls('ui-desk', p), role: 'region', 'aria-label': p.label || words.review, tabIndex: -1,
    'data-layout': f.layout, 'data-running': e.running ? '' : undefined, 'data-locked': p.locked ? '' : undefined, 'data-picked': cards && f.batch ? '' : undefined, 'aria-busy': p.loading || e.running ? 'true' : undefined, onKeyDown: e.keys, onPointerDown: e.wake, onClick: e.wake, onFocus: e.focused,
  },
    h('span', { key: 'say', className: 'ui-spoken', role: 'status' }, p.loading ? words.loading : f.marked.size ? words.reviewMarked(f.marked.size) : null),
    before.length ? h('div', { key: 'before', className: 'ui-desk-before' }, ...before) : null,
    cards
      ? h('div', { key: 'frame', className: 'ui-desk-frame' }, e.head(true), h('div', { key: 'work', className: 'ui-desk-work' }, h('div', { key: 'items', className: 'ui-desk-items' }, bare ? h('div', { key: 'none', className: 'ui-desk-empty' }, ...list(p.empty)) : e.grid()), e.picked()))
      : h('div', { key: 'frame', className: 'ui-desk-frame' },
        h('div', { key: 'rail', className: 'ui-desk-rail' }, e.head(false), h('div', { key: 'items', className: 'ui-desk-items' }, e.listed())),
        bare ? h('div', { key: 'none', className: 'ui-desk-empty' }, ...list(p.empty)) : e.detail()),
    e.undoBar(),
    self.dom ? h('span', { key: 'menu', className: 'ui-desk-menu', ref: e.host }) : null)
}

const defaults = { items: [] }
export const definition = { view, make: self => make(self, menu), defaults }
export const reviewDesk = /* @__PURE__ */ dom(definition)
