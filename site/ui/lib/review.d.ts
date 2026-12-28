import type { Control, DomContent, IconName, RootOptions } from './shell-types.js'
import type { Labels } from './labels.js'

/** The colour of the mark of an item: 'active' is blue, 'warning' amber, 'error' red. @default 'neutral' */
export type ReviewTone = 'neutral' | 'active' | 'warning' | 'error'

/** A text the reviewer writes before a decision is sent: the reason of a rejection, or the text to approve. */
export interface ReviewText {
  /** Name of the field: 'Reason for rejecting'. */
  label: string
  /** One line over the field: 'Why is it rejected? The author sees this.' */
  hint?: string
  /**
   * The text the field starts with, as the text of the item for 'Edit and approve'. With it the text of the item is
   * not shown while the field is open. @default ''
   */
  value?: string
  /** The decision cannot be sent while the field is blank. @default false */
  required?: boolean
  /** The most characters, counted as `length` counts them: an emoji is two or more. One that does not fit whole is left out. */
  maxLength?: number
  /** Rows of the field. @default 2 */
  rows?: number
  /** The button that sends: 'Save and approve'. @default the label of the decision */
  submit?: string
}

/** One thing the reviewer can decide about an item. It is drawn as a button, in the order given: put the main one last. */
export interface ReviewDecision {
  /** What onDecide gets: 'approve', 'reject'. Marked items are decided together by the decision they share by this ID. */
  id: string
  /** 'Approve', 'Publish', 'Dismiss report'. */
  label: string
  /**
   * The button for several marked items whose labels differ: 'Approve selection'. A button that acts on the marked items
   * says for how many: 'Reject · 3 marked', 'Approve selection · 3 marked' (the word `reviewForMarked`). It is not used when a marked item
   * is published by the press: then the button names both. @default the labels: 'Approve and dismiss report'
   */
  groupLabel?: string
  /**
   * The decision puts the item out for everybody at once. Set it on each decision that does, and give it a label that says so
   * ('Publish'). Marked together with others, the button says it ('Approve and publish · 3 marked') and so does the line over it
   * ('Approve publishes the render at once.'). The desk never guesses it. @default false
   */
  publishes?: boolean
  /** 'primary' is the main decision: one per item. @default 'neutral' */
  tone?: 'primary' | 'neutral' | 'outline' | 'danger'
  /** One letter. Pressed alone, with the focus in the desk and outside a text field, it starts this decision for the current item: 'a'. In the list layout the button shows it. */
  key?: string
  /** The decision asks for a text first. For several marked items it is asked once, when one of them asks for it. */
  text?: ReviewText
  /** Only for one item, as 'Edit and approve': with several marked items it has no button, in the list and in the bar of the marked cards, and its letter decides nothing. @default false */
  single?: boolean
  /** Locked: the button keeps its place and its focus, and a press does nothing, also one that began while it was locked and ends after. @default false */
  disabled?: boolean
  /** Why it is locked. It stands beside the buttons and is read with the locked button: 'You can publish it once its picture is shown.' */
  why?: string
  /**
   * The same for several marked items, as a link that shows this one: 'Look at “Opening hours 2” first'. Name the item in it. Say only
   * what helps: a decision that waits for something else than this item needs only `why`.
   * @default the title of the item as the link, then `why`: '“Opening hours 2”: You can publish it once its picture is shown.'
   */
  whyMarked?: string
}
/**
 * Several marked items: the button of a decision is locked as soon as one marked item does not have that decision or has it
 * disabled. The desk never sends the others without it. The reason names the first item that stops it, as a link that shows that
 * item with its picture and keeps the marks, and says how many more there are: 'Look at “Opening hours 2” first · 2 more'. A `why` that all marked items
 * share is said once. So a host that keeps Publish disabled until 'shown' has it locked for all marked ones until each picture was in view. The
 * other way is to leave it open and to ask, with `unseen` of the verdict.
 */

/** Who made the item. The line shows '@mira', the note, then the name. Without a handle the `badge` stands first. */
export interface ReviewMaker {
  /** 'Mira Lang'. */
  name: string
  /** Shown as '@mira'. */
  handle?: string
  /** A mark after the handle: 'AI creator'. */
  note?: string
}

export interface ReviewPicture {
  /** Address of the picture, also a data: address. Without it a quiet block stands there and onPicture asks for it. */
  src?: string
  /** A smaller one for the row of the list. @default src */
  thumb?: string
  /** Its size in pixels. With it the place has the right shape before the picture is there. */
  width?: number
  height?: number
  /** One line under the large picture: '3:4 · 1080 × 1440'. */
  note?: string
}

/** One check that ran on the item before it came here. */
export interface ReviewCheck {
  label: string
  state: 'passed' | 'failed' | 'skipped'
  /** One line under the label: what it found. */
  detail?: string
}

/**
 * One item that waits for a decision. Plain values only: the desk knows no store and no queue.
 * The desk draws an item again when it gets another object for it. So keep the object of an item that did not change.
 */
export interface ReviewItem {
  /** Stays with the item. */
  id: string
  /**
   * Changes whenever what the reviewer sees of the item changes. The desk gives it back with every decision and every
   * picture event, as it was when the item was drawn, never as it is now. When it changes, the mark of the item, a text
   * that is open about it, a press that has begun on it and what was said about its picture end. An item without one is the same while its ID stays.
   */
  revision?: string
  title: string
  /** The mark of its row in the list when it has no picture: 'shield' for a report. @default 'message' */
  glyph?: IconName
  /** The ID of the filter it belongs to: 'approval', 'render'. */
  filter?: string
  /** The word of its mark, at the end of its row: 'Post', 'Render'. */
  badge?: string
  /** The colour of that mark. @default 'neutral' */
  tone?: ReviewTone
  /** One line under the title in the list, and in the line of the maker when it has none: where it goes, who sent it. */
  subtitle?: string
  /** How long it waits, written by the host: '5m', '2h'. */
  age?: string
  maker?: ReviewMaker
  /** More marks in the line of the maker: the template, the plan. */
  marks?: readonly string[]
  /** Why it is here. Shown as 'Why it is here: …' in an amber notice. */
  why?: string
  /** The text to review. Line breaks are kept and it can be selected. */
  text?: string
  /** Shown as '#garden #spring'. */
  tags?: readonly string[]
  /** One quiet line under the text: 'Judge 4.2 / 5 · writer-2'. */
  note?: string
  /** Rows of name and value under the text, in the list layout. */
  facts?: readonly { label: string, value: string }[]
  /** They fold open under 'Gate results · 2 of 3 passed'. */
  checks?: readonly ReviewCheck[]
  picture?: ReviewPicture
  /** The buttons of the item. Without them it can only be read and opened, and it has no box to mark. */
  decisions?: readonly ReviewDecision[]
  /**
   * The name of a button that calls onOpen. On an item with decisions it is a quiet button in the text: 'Open decision'.
   * On an item without them it is the main button in the row of buttons: 'Open Image review'.
   */
  open?: string
  /**
   * Why the last decision about it was not taken, as a decision that came back: 'Someone else has probably handled
   * it.' Shown on the item as an alert. The desk sets the same line itself when onDecide fails; a new one of the host
   * takes its place. A new `problem` also says that the last decision was not taken, so the item can be decided again.
   * Take the old one away when a decision starts, so that the same sentence is a new one after it.
   */
  problem?: string
}

export interface ReviewFilter {
  /** 'all', or the `filter` of the items it shows. */
  id: string
  /** 'All', 'Posts'. */
  label: string
  /** This one shows every item. @default false */
  all?: boolean
  /** Marked items of this filter, counted: '1 low score', '2 low scores'. @default the count with the badge of the item, or with the label for several, in small letters: '1 render', '2 renders' */
  counted?: (count: number) => string
  /** The number after the label. null: none. @default the number of items it shows */
  count?: number | null
}

/** An item as it was drawn when the reviewer acted on it or saw it. */
export interface ReviewRef {
  id: string
  /** The `revision` the item had then. Left out for an item without one. */
  revision?: string
}

/** What the reviewer decided. */
export interface ReviewVerdict {
  /** The `id` of the decision. */
  decision: string
  /**
   * The items, in the order of the list: one, or all marked ones. Each as it was drawn when the button was pressed, or
   * when the text field opened. A press that began on other items or on another revision decides nothing. Only items the filter shows: a decision never reaches a hidden one.
   */
  items: readonly ReviewRef[]
  /** The text that was written, when the decision asked for one. */
  text?: string
  /**
   * Those of the items whose large picture was not seen: it was not loaded, or never in view as `onPicture` says for 'shown', or it has
   * another address since. Left out when there is none. An item without a `picture` is never here. In the list layout only the large
   * picture beside the list counts, not the small one in the row. Ask before you publish one of them.
   */
  unseen?: readonly ReviewRef[]
}

/** What a host may fulfil onDecide with: the number of items the store changed. 0 counts as a decision that was not taken, with the word `reviewFailed`. */
export interface ReviewAnswer { changed?: number }

/** A decision that can still be taken back. */
export interface ReviewUndo {
  /** Names the decision. A press on Undo that began on another one takes nothing back. @default the text and the time */
  id?: string
  /** What was decided, with the name of the item: 'Approved “Spring menu”. Goes out at 14:35.' For several, how many: 'Approved 3 items.' The desk adds no name of its own. */
  text: string
  /** Until when it can be taken back: a time in milliseconds, or an ISO date. After it the button is locked. */
  until?: number | string
  /**
   * The items it takes back, as onDecide named them. After onUndo is fulfilled these can be decided again. Without it
   * the desk does not know which items the bar is about and opens none: each stays locked until the host's items answer it.
   */
  items?: readonly ReviewRef[]
}

export interface ReviewDeskOptions<Content = DomContent> extends RootOptions {
  /** Accessible name of the region. @default the word `review`: 'Review' */
  label?: string
  /** The items that wait, in their order. */
  items: readonly ReviewItem[]
  /**
   * 'list': the items in a narrow list, the current one beside it with its buttons at the lower edge.
   * 'cards': every item as a card with its buttons. Without it the desk keeps the choice itself and starts with 'list'.
   */
  layout?: 'list' | 'cards'
  /** With it the bar has the two buttons that change the layout. The host keeps the choice and passes `layout`. */
  onLayout?: (layout: 'list' | 'cards') => void
  /**
   * Asks the reviewer before a decision is sent, where the host wants that. It gets the verdict that onDecide would get. Return true, or a
   * promise of it, and the desk calls onDecide with the same verdict. Any other answer means that the reviewer cancelled: nothing is
   * sent, cleared, locked or shown, the marks and the written text stay, and the focus goes back to the button, row or card it was on.
   * It fits `confirm` as it is: `onAsk: verdict => publishes(verdict) ? confirm({ … }) : true`. Without it no decision asks.
   * No time runs while it asks: `answerSeconds` begins with onDecide. So ask here and never in onDecide, and send nothing from here.
   * The desk decides nothing else meanwhile, so the promise must always end, as the one of `confirm` does, also when the question is taken away.
   * When an item left or changed under the question, or its decision was locked, true sends nothing either and the items that are left
   * say so (the word `reviewFailed`). The same when the promise is rejected, with the message of the error. When the desk left the page, nothing is sent.
   *
   * What a host has to do about decisions that publish:
   * - Several marked items: ask, with Cancel in focus (`danger: true` of `confirm`), and show how many there are and a small picture of each.
   * - One item whose picture was loaded and in view: do not ask. Take the decision, hold it back for some seconds and pass `undo` with a text
   *   that names the item. Send it only when that time is over, so that Undo stops it before anything has left.
   * - One item that is `unseen` in the verdict, or a host that cannot hold a decision back: ask.
   * - The next decision sends the one that is held at once. Do that in onDecide, not here: a cancelled question changes nothing. So Undo is always about the last decision only, and its text names that one.
   * - Offer `undo` only while nothing was sent. Pass null as soon as it is sent. A way back after that is another action with its own name, not Undo.
   * - When a held decision is refused in the end, pass the item again with a `problem`. When the page is left with one held, send it or keep it for the next visit.
   */
  onAsk?: (verdict: ReviewVerdict) => boolean | Promise<boolean>
  /**
   * A decision was made. Return nothing, or a promise. While it runs the items of the decision show the busy mark and
   * every decision is locked and the open text is read-only; the lists and the filters stay usable. When it is fulfilled
   * the marks and the open text field are cleared, and the host passes the items that are left, before or after.
   * An item is decided once: as long as the items still hold it with the same revision it stays locked and says so (the
   * word `reviewTaken`), also in a new object, since that may be an older answer of the queue. It opens again when it
   * left and came back, has another revision or a new `problem`, after an Undo that names it in `items`, and when the
   * answer of onRefresh names it. `loading`, `locked` and new objects do not open it: a picture that arrives makes new
   * objects too. A host that read the queue by itself and still finds it there gives it a `problem`.
   * No item is locked for good: see `answerSeconds`. When it is rejected (or the call throws)
   * nothing is cleared or locked: the items stay, with the text that was written, and show an alert with the message of the
   * error, or the word `reviewFailed`, until the item has another revision. A failed decision is never sent again by itself.
   * Three answers of a store: nothing was changed: reject with the sentence, or fulfil with `{ changed: 0 }`. Some of several items were changed: fulfil,
   * pass the items without those, and the others with a `problem`. It is not known what was changed: set `locked` before
   * you reject, read the queue again, then take `locked` away.
   */
  onDecide: (verdict: ReviewVerdict) => void | ReviewAnswer | Promise<void | ReviewAnswer>
  /**
   * How long a decided item waits for the answer of the queue, and a decision or an Undo for its promise, in seconds: more than 0,
   * up to 3600. The time begins when onDecide is called, never while onAsk asks. Give it more than the time between two reads of your queue. After it the desk goes on by itself. The item says as an
   * alert that the first decision may have arrived (the word `reviewLate`) and can be decided again, one at a time: by a press on a
   * button, which then reads 'Approve again' (`reviewAgain`), never by a letter, by Command-Return alone, by a mark or by Select all.
   * The sentence ends when the queue answers, in each way that opens a decided item. When the promise is fulfilled or rejected after
   * the time, that still counts, as long as nothing else was decided about the item. @default 60
   */
  answerSeconds?: number
  /** The button `open` of an item was pressed. */
  onOpen?: (id: string) => void

  /** The filters of the bar. Without them there is no filter. One Tab stop: the arrows change the filter, Home and End go to the ends. */
  filters?: readonly ReviewFilter[]
  /** The chosen filter. Without it the desk keeps the choice itself and starts with the first. */
  filter?: string
  /** Another filter was chosen. Every mark and an open text end with it. */
  onFilter?: (id: string) => void
  /**
   * The current item. Without it the desk keeps it itself and starts with the first. With it a step of the reviewer is
   * said through onCurrent and is shown at once; the next other value the host passes counts again. A host may answer
   * later: its answer to an older step, within two seconds, does not take the reviewer back.
   */
  current?: string
  /** Another item became the current one, by a press, by the arrows, or because the current one left. Not said for an item the host chose with `current`. */
  onCurrent?: (id: string | undefined) => void
  /**
   * With it the bar has the button that reads the queue again. Fulfil it with the items the queue answered: those of
   * them that were decided before the press and still wait can be decided again. With nothing, or when it is rejected,
   * a decided item stays locked. Give only a fresh answer of the queue, never the items you hold.
   */
  onRefresh?: () => void | Promise<readonly ReviewRef[] | void>
  /** One quiet line under the bar: 'Nothing here has been sent to the site.' */
  hint?: string

  /**
   * The decision that can still be taken back. It is a bar at the lower edge of the desk, a status: the text, then the
   * button Undo with its key. Not shown while `locked`. null: none. With `onUndo` its place is kept free all the time, 60 px high,
   * so that no button moves when the bar comes or goes: pass `onUndo` from the start, not only with the first `undo`.
   * While an Undo is open the host decides whether other items can be decided: the desk itself locks nothing. A host whose
   * store holds only one open decision passes every decision of every item `disabled`, with its `why`, until this one is over.
   * Undo itself works meanwhile. `locked` is not for this: it takes Undo away too.
   */
  undo?: ReviewUndo | null
  /**
   * Undo was pressed, or Command-Z (Control-Z). It gets the decision the bar named then. While its promise runs nothing
   * can be decided. A rejected promise is shown in the bar as an alert.
   */
  onUndo?: (undo: ReviewUndo) => void | Promise<void>
  /**
   * The picture of an item is wanted or was seen. 'thumb' and 'full': its place came into view and the item has no
   * address for it yet; load it and pass the item again. Both are said a little before the place is in view.
   * 'shown': the large picture is loaded and was in view after that, in a page that is not in the background: half of it at once, or, where
   * the room is too low for half of it, at least a quarter that fills the room. What the desk, its bars or the page around it cut off
   * is not in view. A picture with another address, or of another revision, has to be seen again. That something of the host
   * lies over the desk, or that the desk is transparent, is not noticed: hide a desk with `display` or `visibility`. That a reviewer looked at it nobody
   * can say: a picture that is scrolled past counts. In a document without IntersectionObserver, as in a test, 'shown' is never said and every item with a picture is `unseen`.
   * 'failed': it did not load. Each is said once for an item object, with the revision of that object.
   */
  onPicture?: (item: ReviewRef, event: 'thumb' | 'full' | 'shown' | 'failed') => void
  /**
   * Locks every decision of the desk and says why, beside the buttons: 'Read the queue again.' For the time in which
   * the host does not know what the server holds, as after a failed decision. The items stay as they are and can be
   * read, opened and filtered. Marks cannot be changed, the keys of the desk do nothing and Undo is not offered.
   */
  locked?: string
  /** A text field opened (true) or closed (false). A host pauses its background reads while one is open. */
  onWriting?: (open: boolean) => void
  /**
   * What became of an item that left or changed while the reviewer was writing about it: 'Mira rejected “Spring menu” at 14:32.'
   * The desk keeps the text over the lists, with this sentence, and no letter decides while it is open; the buttons do. The notice goes when the
   * reviewer closes it, or when exactly this text was accepted. It never says whether the text was sent. The desk does not ask about an item it
   * decided about itself, nor while the item is there as it was, or `items` is empty or `loading` is set: then it says only that the text is
   * kept. It asks each time it draws, so the answer may come later.
   * It gives the ID and the revision of the item, not the item, which may be gone. @default the words `reviewGone` and `reviewChanged`
   */
  gone?: (item: ReviewRef) => string | undefined

  /** Over the lists: notices of the host, a log. */
  before?: Content | readonly Content[]
  /** Shown when the filter holds no item, such as an emptyState. */
  empty?: Content
  /** The items are on their way: quiet blocks stand for them, and every decision is locked. @default false */
  loading?: boolean
  labels?: Partial<Pick<Labels, 'review' | 'reviewFilter' | 'reviewLayout' | 'reviewAsList' | 'reviewAsCards' | 'reviewRefresh' | 'reviewItems' | 'reviewMarked' | 'reviewForMarked' | 'reviewTaken' | 'reviewLate' | 'reviewAgain' | 'reviewBoth' | 'reviewPublishToo' | 'reviewCounted' | 'reviewSum' | 'reviewPublishes' | 'reviewInBar' | 'reviewNamed' | 'reviewWithout' | 'reviewMore' | 'reviewMark' | 'reviewSelectAll' | 'reviewWhy' | 'reviewChecks' | 'reviewCheckStates' | 'reviewMove' | 'reviewKeys' | 'reviewUndo' | 'reviewFailed' | 'reviewUndoFailed' | 'reviewGone' | 'reviewChanged' | 'reviewKept' | 'reviewKeptFor' | 'reviewPictureFailed' | 'cancel' | 'close' | 'copyText' | 'copied' | 'loading'>>
}

export interface ReviewDeskHandle {
  /** Makes this item the current one, in the filter that shows it, and scrolls it into view. */
  show(id: string): void
  /** Moves the focus into the desk: to the current item, or to the region when there is none. */
  focus(options?: FocusOptions): void
}

/**
 * The desk where waiting items are decided one by one or several at once: a bar with filters, the items as a list
 * with the current one beside it or as cards, the decisions of each item, a text where a decision asks for one, and Undo.
 *
 * It is made of the parts of the library: the bar is a control bar with segment bars (all controls 32 high), the list an
 * item list, the buttons an action bar, the facts a fact list, the checks a step list, the text a form field.
 * So it needs their styles: review.css imports them, ui.css is the host's.
 *
 * Marks: each row and each card of an item with decisions has a box, and Space marks the current item. In a row the box
 * lies over a corner of the picture and shows with the pointer on the row or with the focus, and always on a marked row, which keeps
 * its picture. Only the box marks: its target is 24 by 24 px and never opens the item, the rest of the row, picture included, does.
 * Questions: the host asks before a decision in onAsk, for one item or for several. Cancelled there, everything is as before.
 * A decision of a marked item goes to all marked items; it is locked while one of them cannot take it. In the list layout the buttons
 * beside the list act on the marked items as soon as one is marked. Marked cards have one bar for all of them at the same place, the lower
 * edge of the desk: 'Reject · 3 marked', 'Approve · 3 marked', without the decisions for a single item. It covers no
 * card: the cards scroll above it, and none moves when it comes or goes. In a window too low for both, the desk itself scrolls and the bar stays at its lower edge. It takes no press of the pointer in its first 400 ms. The text of such a decision is written in the bar.
 * The buttons of a marked card are locked and keep their place; its letters act on all marked ones. With marks of several kinds a line says what is marked, and what
 * a press publishes when a decision has `publishes`: '1 low score, 1 render, 1 post. Approve publishes the render at once.'
 * Keys, with the focus in the desk: Up and Down change the current item, Space marks it, the letter of a decision
 * starts it, Command-Z (Control-Z) takes the last decision back. A letter or Space on a focused button, link or summary
 * belongs to that control, except on the row of the current item. In a text field no letter decides: Command-Return
 * (Control-Return) sends, Escape closes it and gives the focus back to the button that opened it. A key that is held
 * down decides nothing, also Return and Space on a button, and the letter that opened a text field is not written into it.
 * One press, one decision: nothing is decided about what has stood on the screen for less than 400 ms, by a letter, Return or a press.
 * That moment begins with the end of each decision, when another item or revision comes up without a step of the reviewer, when the
 * cards before others leave, and when a text field opens. A press that comes too early is dropped and begins the 400 ms again.
 * So a letter pressed twice decides once, and a reviewer waits 0.4 s at most from the moment the next item stands there. A step
 * of the reviewer, by an arrow, by a press on a row or by a mark, begins no such moment.
 * When the text field leaves under the hands of the reviewer, because the text was sent or the item left or changed, the
 * region has the focus and no letter decides until an arrow, Tab, a press or a new focus: the rest of a sentence never
 * decides about the next item. Command-Z still works after a text that was sent.
 * Focus: it stays on its control while items change. When the item with the focus leaves or was decided, the row or the
 * card of the item that takes its place has it, else the region: the letters work there, and a second Return decides
 * nothing. It never goes to a decision button of another item. The desk never takes the focus by itself.
 * Speech: a region with `label`. The list is a list of buttons, the current one has aria-current. Locked buttons keep
 * their Tab stop (aria-disabled) and say why. A failed decision is an alert on its item.
 * Work: an item whose object stayed the same is not drawn again; cards out of view are not laid out. Pictures load
 * when their place comes into view. Motion: opacity and transform only, none with reduced motion.
 * Size: it fills its container, which gives the height, and scrolls inside. Under 690 px of its own width the list
 * stands over the current item. The inset at the sides is
 * --ui-pad, the same in every host: give it the full width, without a padding around it.
 * One desk belongs to one account and one list. When either changes, make a new desk (React: another `key`): kept
 * texts, marks and what this desk decided would otherwise go over to the other list.
 */
export function reviewDesk(options: ReviewDeskOptions): Control<ReviewDeskOptions, ReviewDeskHandle>
