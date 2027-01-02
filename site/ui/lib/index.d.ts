/** Remixxx glyphs. Each call returns a fresh decorative element. */
export const names: readonly [
  'panelLeft', 'panelRight', 'search', 'plus', 'minus', 'check', 'chevronDown',
  'chevronUp', 'chevronRight', 'chevronLeft', 'close', 'more', 'sun', 'moon',
  'monitor', 'laptop', 'cloud', 'copy', 'download', 'code', 'sliders', 'ruler', 'type',
  'palette', 'grid', 'layers', 'layout', 'sidebar', 'message', 'pencil', 'edit',
  'folder', 'folderOpen', 'folders', 'fileSearch', 'paperclip', 'mic', 'arrowUp', 'arrowRight', 'arrowDown',
  'undo', 'reset', 'redo', 'file', 'filePlain', 'fileCode', 'fileTile', 'dollar', 'target', 'braces', 'terminal', 'gitBranch', 'diff', 'changes',
  'settings', 'moreVertical', 'external', 'eye', 'keyboard', 'pointer', 'toggle',
  'bell', 'info', 'alert', 'circleCheck', 'loader', 'send', 'trash',
  'lock', 'shield', 'shieldAlert', 'globe', 'expand', 'shrink', 'hexagonDot', 'diamondDot', 'box', 'components',
  'clock', 'command', 'link', 'refresh', 'filter', 'wrench', 'sparkles',
  'play', 'image', 'images', 'condense', 'checklist', 'route', 'corners', 'list', 'text', 'wrap', 'cursor', 'history', 'stop',
  'activity', 'cpu', 'database', 'server', 'table', 'chart', 'user', 'users', 'inbox', 'archive', 'upload', 'pause', 'pin', 'package', 'branchMerge', 'calendar', 'tag', 'circleAlert', 'bookmark',
  'eyeOff', 'star', 'unlink', 'heart', 'thumbUp', 'thumbDown',
  'signOut', 'robot', 'share', 'smartphone', 'tablet', 'chevronsUpDown', 'menu', 'network', 'repeat', 'lightning', 'pieChart', 'filterOff', 'doubleCheck', 'playCircle', 'arrowLeft', 'arrowUpRight',
  'panelRightClosed', 'spark', 'chat', 'pullRequest', 'apps', 'plug', 'userCircle', 'gauge', 'shieldCode', 'face', 'paw', 'shortcut', 'key', 'penStroke', 'shapes', 'eraser', 'stopSign', 'antenna', 'wrenchScrewdriver', 'messageText',
  'thumbs', 'atPlugin', 'notebook', 'fileZip', 'record', 'sort', 'reply', 'facePlus', 'filePlus', 'vibrate', 'book', 'shieldLock', 'keyLock', 'clipboard', 'puzzle', 'anchor', 'driveRemote',
  'monitorDots', 'windowPlus', 'cubes', 'egg', 'folderPlus', 'chats', 'window', 'pulseWindow', 'laptopRemote',
]
export type IconName = typeof names[number]
export function icon(name: IconName, size?: number): SVGSVGElement

export type Child = Node | string | null | undefined
export type PressHandler = (
  this: HTMLButtonElement,
  event: HTMLElementEventMap['click'] & { readonly currentTarget: HTMLButtonElement }
) => void
export type ChangeHandler<Value> = (value: Value) => void

export interface IconButtonOptions {
  /** The button's accessible name in place of its text. */
  label?: string
  /**
   * A small mark at the upper corner: true, its words, or tone and words. The words join the button's name.
   * 'running' is green: what the button shows is hidden and still at work, as a preview behind 'Show the site'.
   */
  mark?: boolean | string | { tone?: 'accent' | 'warning' | 'error' | 'running'; label?: string }
  /**
   * `inline` is a link to a page inside a text, with a dotted line. `text` is an action inside a text, without one.
   * `capsule` is a button with a soft fill, for the bar over a file or a page. It is 32 px high, 44 on touch, and as
   * high as the bar in a bar of controls. Your own CSS can set another height with `--rk-h` on the button.
   */
  tone?: 'neutral' | 'ghost' | 'solid' | 'primary' | 'outline' | 'danger' | 'tint' | 'inline' | 'text' | 'pill' | 'well' | 'capsule'
  /** With `only`, 'large' is a button of 36 that draws a sign named by `glyph` at 20; the three dots ('more') stay at 16. */
  size?: 'small' | 'normal' | 'medium' | 'large' | 'title'
  disabled?: boolean
  /** Makes a toggle button and sets its state. */
  pressed?: boolean
  /** Announces that the button opens a menu. */
  popup?: boolean
}

export interface ButtonOptions extends IconButtonOptions {
  /** An icon name, or a node such as a colour dot. */
  glyph?: IconName | Node
  /** 'box': the usual corner of 10 also where a button is a pill by its place, as a small one with an icon in the footer of a dialog. @default 'pill', the corner of the place */
  shape?: 'pill' | 'box'
  /** Quieter words after the text, such as '(default)', or an element. They are cut short first. A `small` element is a name in 12, such as the device behind 'System default'. */
  detail?: string | Node
  /** A glyph after the text, such as the chevron of a title menu. Or a sign of your own, a node: the button then keeps the box of a command, without the room of a dropdown. */
  after?: IconName | Node
  /**
   * The longest words this button will show, or all of them: 'Updating…'. It keeps room for them, so it does not change its width when its text
   * changes. They are not read aloud. The text then stands in a span `.r-button-room`: change its textContent, not that of the button.
   * For a button of words. A sign before them on a pill or a well has its ordinary size then, and a step of a path is not cut with an ellipsis.
   */
  widest?: string | readonly string[]
  /** Initials in a round mark before the text. */
  avatar?: string
  /** Accessible name when it differs from the visible text. */
  label?: string
  /**
   * true: long words go to further lines, and the button grows with them. 'ellipsis': one line, cut with an ellipsis where the place is
   * narrower, never wider than its place. @default one line, as wide as its words
   */
  wrap?: boolean | 'ellipsis'
  only?: boolean
  onPress?: PressHandler
}

export function button(text: string, options?: ButtonOptions): HTMLButtonElement
export function iconButton(
  text: string, glyph: IconName, onPress?: PressHandler, options?: IconButtonOptions
): HTMLButtonElement

export interface Choice<Value = string> {
  label: string
  value: Value
}

export interface Segment<Value = string> extends Choice<Value> {
  glyph?: IconName
  only?: boolean
  /** A line before it, which sets it apart from the ones before. */
  separated?: boolean
}

export interface MenuItem<Value = string> extends Choice<Value> {
  glyph?: IconName
  disabled?: boolean
}

export function segmented<const Value>(
  name: string, items: readonly Segment<Value>[], value: Value, onChange?: ChangeHandler<Value>,
  /** `tone: 'accent'`: the chosen segment has the fill of the main button and white words, as the period of a page of figures. */
  options?: {
    tone?: 'accent'
    /** A filled track around 2 to 5 choices of the same view, as 24h, 7d, 30d. Its radius is the radius of a choice plus the inset, computed in ui.css. */
    track?: boolean
  }
): HTMLDivElement
/** Filters of a list, in the grey track of every choice with the chosen one on the chosen surface. They may wrap onto more rows. */
export function filterPills<const Value>(name: string, items: readonly Segment<Value>[], value: Value, onChange?: ChangeHandler<Value>): HTMLDivElement

/** Returns a span containing the native select and its chevron. */
export interface ListOptions {
  /**
   * Which edge of the list meets the same edge of its trigger. 'end' grows towards the start (leftwards in
   * left-to-right text): it opens upwards before it changes side, and changes side only when the start has no room.
   * Without it the list starts at the trigger's start edge, or at its end edge in a settings row.
   */
  align?: 'start' | 'end'
}
export interface SelectOptions extends ListOptions {
  /**
   * As wide as the chosen value, not as the longest one, for a row of filters. An engine without field-sizing (WebKit
   * before 26.2) keeps the longest. @default false
   */
  fit?: boolean
}
export function select<const Value extends string>(
  name: string, items: readonly Choice<Value>[], value: Value, onChange?: ChangeHandler<Value>, options?: SelectOptions
): HTMLSpanElement

/** Returns a span that owns the trigger and the popover. */
export function menu<const Value>(
  trigger: HTMLButtonElement | HTMLInputElement, items: readonly MenuItem<Value>[], onSelect?: ChangeHandler<Value>, options?: ListOptions
): HTMLSpanElement

export interface FieldOptions {
  /** Capital letters the system puts in by itself, where it has a keyboard that does: 'off' for names of things, addresses and codes. @default the platform's */
  autoCapitalize?: 'off' | 'none' | 'sentences' | 'words' | 'characters'
  /** False stops the system from replacing typed words, for a code, a key or an address. @default the platform's */
  autoCorrect?: boolean
  /** False stops the marks under words the system does not know. @default the platform's */
  spellCheck?: boolean
  value?: string
  placeholder?: string
  search?: boolean
  variant?: 'default' | 'form' | 'control'
  onInput?: ChangeHandler<string>
}

export function field(name: string, options?: FieldOptions): HTMLInputElement
export function toggle(name: string, checked?: boolean, onChange?: ChangeHandler<boolean>): HTMLInputElement
export function checkbox(name: string, checked?: boolean, onChange?: ChangeHandler<boolean>): HTMLInputElement

export type StatusTone = 'success' | 'warning' | 'error'
/** `dot`: no box, but a dot in the color of the tone before the text, for a state beside a control. @default false */
/** `wrap: false` keeps the words of the badge on one line. `wrap: 'lines'` lets them go to further lines where a place sets one line. */
/** `tone: 'accent'` is the tint of a role or a mark of note. `tone: 'code'` is a short code to read aloud or type, in spaced letters of one width, with a frame.
    `plain: true` leaves out the fill and the padding and takes the letters and the colour of its place, as a state among the details of a row. */
export function badge(text: string, tone?: 'neutral' | 'accent' | 'code' | 'mono' | StatusTone, options?: { dot?: boolean, wrap?: boolean | 'lines', plain?: boolean }): HTMLSpanElement
/** `plain`: a box of text without the icon, tinted by its tone, with the text in the ink colour. */
export interface NoticeOptions {
  plain?: boolean
  /** A headline over the text, in ink. The text then has the muted ink. */
  title?: Child | Child[]
  /** Buttons under the text. They wrap when there is no room. */
  actions?: HTMLElement[]
  /**
   * Controls inside the note at the end of its row, as a 'Reconnect' button and a cross that dismisses it. The words take the
   * room that is left and wrap; the controls stay on the first line. @since 2.131.0
   */
  end?: HTMLElement[]
}
/** A string is plain text, never HTML. For a link or code give a list of strings and elements. @since 2.75.0 lists and elements */
export function notice(text: Child | Child[], tone?: 'info' | StatusTone, options?: NoticeOptions): HTMLDivElement
export interface NavRowOptions {
  /** A second line under the text, cut with an ellipsis. The row grows by it. */
  detail?: string
  /** Shown at the end of the row and centred on it, such as a size or an arrow. The text is cut before it. */
  end?: string | Node
  /** The accessible name. By default: text, detail and a string given as end, read as separate parts. */
  label?: string
  /** A number at the end of the row, in muted figures. It is part of the row's name. */
  count?: number
  /**
   * A sign at the end of the row: a dot for something new, a triangle for a warning, a stop sign for an error.
   * `reason` says why: it is part of the row's name and shows as its tooltip. With `count` the number follows the sign.
   */
  mark?: { tone?: 'new' | 'warning' | 'error'; reason?: string }
  /** A row without an icon starts where the text of rows with an icon starts. Pass false to start it at the row's edge. Default true. */
  indent?: boolean
  /** A CSS colour for the icon, such as one per kind of thing. */
  color?: string
  /** An arrow right after the text: the row opens more. It takes the place of `end`. `'end'`: the arrow stands at the end of the row, after a time, number or mark given with `end`, `count` or `mark`, and is never cut. In a section with `rows: 'small'` the first such row stands 2 px closer to the plain row before it. */
  more?: boolean | 'end'
  /** A muted row, such as one that offers what is not there yet. */
  quiet?: boolean
  /** The row stands on the fill of a chosen row without being the current page, as the way back out of a settings list. @default false */
  filled?: boolean
  /** The colour of what stands at the end of the row, such as a state in words: green, yellow or red. The words say the state too. */
  tone?: 'ok' | 'warn' | 'error'
  /** Long words of the row go to further lines, and the row grows with them. @default one line, cut with an ellipsis */
  wrap?: boolean
}
/**
 * One button laid out as a flex row. `glyph` is an icon name, or a node such as an avatar. Apps may append their own
 * content and style it. Directly inside navList or navItem a row without options is a single block line that cuts
 * its text with an ellipsis; give a row with appended content its own `display` there.
 */
export function navRow(text: string, glyph?: IconName | Node | null, selected?: boolean, onPress?: PressHandler, options?: NavRowOptions): HTMLButtonElement
export interface SidebarOptions {
  /**
   * Where the sidebar stands. `'page'`: a second sidebar inside the page, with the background of the page (`--rx-bg`) and one line
   * (`--ui-stroke`) towards the content; rows get a fill under the pointer. `'window'`: the sidebar of the window, with `--ui-side`.
   * Without it the library decides: a sidebar inside `windowBody` or a page is a second one, any other the first. The sidebar of a
   * window nested in the body, of a dialog and of a popover is the first one of that surface.
   *
   * It is written as `data-place`. Any element of your own takes `data-place="page"` too, such as a `nav` or `aside` in a grid: it gets
   * the background, the line, the fill of rows under the pointer, the colours of selected and quiet rows and the surface of sticky
   * section titles. It does not get the width, padding, scrolling, gap or bars of a sidebar. A class wins over the background and the line of your own element; over the background of a `.r-sidebar`
   * it needs `.rx2` and two classes. For another fill under the pointer set `--ui-row-hover` with a class on the sidebar.
   */
  place?: 'page' | 'window'
  /**
   * The side of the line of a second sidebar, written as `data-line`. Default: `'inline-end'`, and `'inline-start'` when the
   * element is the last of several in its row, read from the order in the source without splitters, dialogs, popovers and `hidden` elements:
   * name the side where `order`, `row-reverse` or a class of yours shows the sidebar elsewhere. The line is a plain border: where a query of yours stacks the sidebar above the
   * content, `border-width: 0 0 1px` in that query moves it.
   */
  line?: 'inline-end' | 'inline-start' | 'block-end' | 'block-start' | 'none'
}
/** The sidebar of a window, or a second one inside the page: see `place`. */
export function sidebar(...children: Child[]): HTMLElement
export function sidebar(options: SidebarOptions, ...children: Child[]): HTMLElement
/** The full content surface, including its title bar. Set data-docked next to a visible sidebar. A docked body has a fine line on all four
    sides; `data-line="none"` on it leaves the line out, and the room kept for it, where the window of the host has none. */
export function windowBody(...children: Child[]): HTMLElement
/** A bar. When it starts with a name (words, or a heading or strong element) and has capsules or a joined group, it is the bar over a document: the name stands over the text and the bar has no line. In your own markup, set `data-named` for that. */
/**
 * Options, when given, come before the children: `divider: true` draws a hairline under the bar where its place draws none,
 * `divider: false` leaves it out where its place draws one.
 */
export function toolbar(options: { divider?: boolean }, ...children: Child[]): HTMLElement
export function toolbar(...children: Child[]): HTMLElement
/** Controls in one bar, as above a table: search field, selects, dates, segments and buttons get one height, corner and edge.
    `size` is small (28), normal (32) or large (36); `--ui-bar-control` on the bar sets any other. In React: `<div className="r-controls" role="group" aria-label="…">`.
    `{ control, width }` gives one control a width in px, so that a filter does not change its size with its value; its text then stands at the start and
    its arrow at the end. In React: `data-bar-width=""` and `style={{ '--ui-bar-width': '144px' }}` on the control. */
export function controlBar(name: string, children: (Child | { control: HTMLElement, width?: number })[], options?: { size?: 'small' | 'normal' | 'large' }): HTMLDivElement
/** In a dialog, `data-outline` gives an open frame that keeps the height `--ui-panel-h` while its content loads. An icon button as the last child stands in its lower corner. */
export function panel(...children: Child[]): HTMLElement
/**
 * `pad` is the room inside on all four sides, written as `data-pad`: `'tight'` 10 by 16 for one line of words and buttons, `'even'` 14, `'roomy'` 16.
 * Default: room at the sides only, for rows that bring their own. `tone`, written as `data-tone`: `'side'` has the fill of the sidebar,
 * `'warning'` a yellow tint and frame for what waits for an answer. In React: `<section className="r-panel" data-pad="even" data-tone="side">`.
 */
export function panel(options: { pad?: 'tight' | 'even' | 'roomy', tone?: 'side' | 'warning' }, ...children: Child[]): HTMLElement
export function setting(name: string, control: Node, hint?: string): HTMLDivElement
/** A press outside the dialog closes it, as Escape does. Set the attribute `data-keep` on the returned element for a dialog that only its buttons close. */
export function dialog(title: string, ...children: Child[]): HTMLDialogElement
export function disclosure(title: string | Node, content: string | Node, open?: boolean): HTMLDetailsElement

export interface ComposerOptions {
  value?: string
  placeholder?: string
  actions?: readonly Child[]
  onInput?: ChangeHandler<string>
  onSend?: ChangeHandler<string>
  /**
   * The row of `promptChips` (`@remixxx/ui/prompt-chips`), shown before the text. While it holds a chip, Send is
   * on with an empty text too, and onSend then gets ''. Backspace in the empty text goes to its last chip.
   * The host owns the chips, also after a send.
   */
  chips?: HTMLElement
  /** A short line beside Send, such as why Send is off. Send is described by it, and it is cut with an ellipsis where the row is narrow. Change it later with `setNote`. */
  note?: string
}

export function composer(options?: ComposerOptions): HTMLFormElement & {
  /** Sets or, with '', removes the line beside Send. */
  setNote(text: string): void
}
export function message(content: string | Node, from?: 'assistant' | 'user'): HTMLDivElement
export interface CodeBlockOptions {
  /** Language ID. Otherwise inferred from the title or a recognisable snippet. */
  language?: string
  /** Tint added and removed rows. By default recognise a leading + or -. */
  diff?: boolean
  /** Optional syntax map for static examples. Offsets are half-open UTF-16 positions in the exact input. */
  tokens?: Promise<readonly (readonly [number, number, 'kw' | 'fn' | 'tag' | 'prop' | 'str' | 'num' | 'comment' | 'add' | 'del'])[] | null>
}
export function codeBlock(text: string, title?: string, onCopy?: ChangeHandler<string>, options?: CodeBlockOptions): HTMLElement
export * from './prompt.js'
export * from './preferences.js'
export * from './spotlight.js'
export * from './split.js'
export * from './desktop.js'

export interface NavItemOptions {
  /** A mark at the end of the row, hidden while the actions show. A sign by its name, such as 'clock' or 'link', is drawn at the status size, 14; a node of yours, such as a dot, is taken as it is. */
  status?: Node | IconName
  /** Buttons shown at the end of the row on hover and focus. */
  actions?: HTMLButtonElement[]
  /** A button over the row's icon, for a folder that opens. */
  toggle?: HTMLButtonElement
  /**
   * A 24 px button at the end of the row that is always visible and folds the rows below it. It opens no page.
   * `label` names it. `open` is its first state (default true). The chevron and aria-expanded follow each press.
   */
  fold?: { label: string; open?: boolean; onToggle?: (open: boolean) => void }
  /**
   * A button at the end of the row that is always visible and asks the host to open a menu. The library only gives
   * the button (aria-haspopup="menu") and calls onOpen with it; the menu is the host's.
   */
  menu?: { label: string; glyph?: IconName; onOpen?: (button: HTMLButtonElement, event: Event) => void }
  /** Keep the status mark visible while the actions show; they then stand before it. Its room is --ui-nav-end (34px). */
  keepEnd?: boolean
  /** The actions stand beside the row, not over it: the row ends 8 px before the item and the item draws the fill. While they show, a long name ends before them. */
  beside?: boolean
}
export function navItem(row: HTMLButtonElement, options?: NavItemOptions): HTMLDivElement
export interface NavListOptions {
  /**
   * 'tall': a list in a page. Rows of at least 44 with 2 between them; the sign, the second line (`detail`) and the end are muted, and
   * the name and the second line each stay on one line. Written as `data-rows`. @default rows of a sidebar
   */
  rows?: 'tall'
  /** 'page': the rows get a fill under the pointer, as every row in a page. Written as `data-place`. Not needed inside a second sidebar. A list gets no line by it. */
  place?: 'page'
}
export function navList(...rows: Child[]): HTMLDivElement
export function navList(options: NavListOptions, ...rows: Child[]): HTMLDivElement
export interface NavSectionOptions {
  /** Buttons at the end of the title line. */
  actions?: HTMLButtonElement[]
  /** The title folds the list. With false the title is a plain label. Default true. */
  collapsible?: boolean
  /** Start folded. */
  collapsed?: boolean
  /** 'always': the open section has a chevron after its title too, pointing down. @default 'folded', a chevron on the folded section only */
  chevron?: 'folded' | 'always'
  /** The name of a mark shown at the end of the title while the section is folded, such as "Unread". */
  unread?: string
  /** A number after the title while the section is folded. true counts the rows given. */
  count?: number | boolean
  /** 'close': the rows start 2 under the title instead of 6, as in a list of activity by date. A list that ends with such a section keeps 8 free under its last row. */
  /** 'label': the title is a quiet label in 12 that stands 1 above its one row, as over a workspace picker. Use it with `collapsible: false`. */
  spacing?: 'close' | 'label'
  /**
   * 'small': the parts of a summary, such as outputs and sources. Quiet rows of 28 with text of 13, and buttons in the
   * title line that always show. Put such sections in navScroll in a side pane, or in a popover without a header.
   * 'tall': a list in a page, as in `navList`. @default rows of a sidebar
   */
  rows?: 'small' | 'tall'
  /** 'page': the rows get a fill under the pointer, as in `navList`. */
  place?: 'page'
  /**
   * In navScroll, the title and its buttons stay at the top while the rows of the section scroll under them, until the
   * section ends. For a long list. Not with rows 'small'. On another surface than the sidebar set --ui-nav-surface to its colour. Default false.
   */
  sticky?: boolean
}
/** A titled list of rows. Options, when given, come before the rows. A folded section shows a chevron after its title. */
export function navSection(title: string, ...rows: Child[]): HTMLElement
export function navSection(title: string, options: NavSectionOptions, ...rows: Child[]): HTMLElement
/** Words in place of rows, such as "No chats". Indented under an open folder, at the edge in a section. */
export function navEmpty(text: string): HTMLDivElement
export interface NavMoreOptions { expanded?: boolean; disabled?: boolean; id?: string; className?: string }
/** The text button after a shortened list. Default label "Show more". */
export function navMore(label?: string, onPress?: PressHandler, options?: NavMoreOptions): HTMLButtonElement
export function navScroll(...children: Child[]): HTMLDivElement
/** A round button with a ring that shows how far a background task is, as beside the profile button. `value` is 0 to 1; without it the ring turns. */
export function progressButton(label: string, options?: { value?: number; onPress?: PressHandler; disabled?: boolean; id?: string; className?: string }): HTMLButtonElement
/** The picture and the name of the other party as one button, over a conversation or a profile. See profile-head.d.ts. */
export function profileHead(name: string, options?: Omit<import('./profile-head.js').ProfileHeadProps, 'name'>): HTMLButtonElement
export function dot(name: string, tone?: 'accent' | 'success'): HTMLSpanElement
export function spacer(): HTMLSpanElement
/**
 * The window shell. When the page lies under the window buttons (macOS overlay title bar), set the attribute
 * `data-window-controls` on the returned element: the first bar of its sidebar then leaves `--ui-window-controls`
 * (80px) free. Without a sidebar, with a hidden one, or while it slides away, the first bar of the window body
 * leaves the part of that space the sidebar does not cover, so its buttons move with the sidebar's edge and never
 * jump. This needs the body to be the last child of the window; a body that is the first child always keeps the space.
 * A first bar that is not a child of the body, such as the bar of the first pane, gets the same attribute itself:
 * it then keeps the space while the body is the only child of the window.
 * Remove the attribute while the window is full screen, where macOS hides the buttons.
 * Web views offer no title bar area variables, so only the host can say this. Without it nothing is reserved.
 */
export function appWindow(...children: Child[]): HTMLDivElement
export function greeting(mark: Child, ...content: Child[]): HTMLDivElement
export interface CalloutOptions {
  /** The icon at the start: `info`, or the sign of the tone, unless given. `false`: none. */
  glyph?: IconName | false
  /** Without a title the text stands alone. */
  title?: Child | Child[]
  /** Here and in `title` and `detail`, a string is plain text, never HTML; a list holds strings and elements such as a link or code. @since 2.75.0 lists */
  text?: Child | Child[]
  /** A second line under the text. */
  detail?: Child | Child[]
  actions?: HTMLElement[]
  /** Colours the sign and makes the callout a live region: an alert for 'error', a status for 'warning'. Default: neutral, no role. */
  tone?: 'warning' | 'error'
  /** true puts the buttons under the text, where they wrap. Default: at the end of the row. */
  stack?: boolean
  /** Adds a close button at the end. The host removes the callout. */
  onDismiss?: () => void
  /** Name of the close button. @default 'Dismiss' */
  dismissLabel?: string
}
export function callout(options: CalloutOptions): HTMLDivElement
export interface ComposerDockOptions {
  /** 'middle': a new chat. The dock stands in the middle of the pane and the greeting before it close above. @default the lower edge */
  place?: 'middle'
}
export function composerDock(...children: Child[]): HTMLDivElement
export function composerDock(options: ComposerDockOptions, ...children: Child[]): HTMLDivElement
export function navGroup(title: string, ...rows: Child[]): HTMLElement
/** `fill`: a CSS colour for the disc, such as the colour of a person. */
export function avatar(initials: string, size?: number, fill?: string): HTMLSpanElement
/** `size: 'large'` is the filled field in the middle of a page, 48 high or `--ui-search-height`. `glyph: false` leaves out the icon. */
export function searchField(name: string, options?: FieldOptions & { size?: 'large', glyph?: false }): HTMLLabelElement
export function cluster(...children: Child[]): HTMLSpanElement
/** Blocks under each other with one distance between them, in points. `align: 'center'` puts them on the middle. Alone in a panel it keeps 24 above and below. */
export function stack(options: { gap?: number, align?: 'center' } | undefined, ...children: Child[]): HTMLDivElement
