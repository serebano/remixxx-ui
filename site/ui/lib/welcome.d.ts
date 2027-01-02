import type { Control, DomContent, RootOptions } from './shell-types.js'
import type { IconName } from './index.js'
import type { ActionButton, TypedAction } from './action-bar.js'

export type Slot<Content> = Content | readonly Content[]

export interface WelcomeLayoutOptions<Content> extends RootOptions {
  /** The name of the app beside its mark, and the accessible name of the panel. `mark` is the address of a picture of 34. */
  /**
   * The name of the app and the address of its mark. With `form: 'mark'` the mark stands alone at the top of the panel, between 44 and
   * 72 high with the window (40 in a narrow one), its start edge on the edge of the title; the name is not written and stays said.
   * `remixxxMark` of `@remixxx/ui/welcome-mark` is the Remixxx mark for this panel. @default form 'name'
   */
  brand?: { name: string, mark?: string | Content, form?: 'name' | 'mark' }
  /** The title of the panel; a line break starts a new line: 'Welcome to\nRemixxx'. */
  title: string
  /** One letter of the title whose dot is drawn in rose: 'i'. Its last place in the title is taken. */
  dot?: string
  /** One or two sentences under the title. */
  subtitle?: string
  /** The numbered steps, in order. Those before `current` are done. */
  steps?: readonly { id: string, label: string }[]
  /** The id of the step at hand. */
  current?: string
  /** The steps before the current one were left out, not done: a dash in place of the check. @default false */
  skipped?: boolean
  /** Accessible name of the list of steps, and the words said after a step that is done or left out. @default 'Steps', 'done', 'left out' */
  stepsLabel?: string
  doneLabel?: string
  skippedLabel?: string
  /** The screen fills a window that draws under the window buttons of macOS: narrower than 720, the band starts below their row. Inside a window with data-window-controls this holds by itself. @default false */
  windowControls?: boolean
  /** At the foot of the panel: a build number, a small note. */
  footer?: Slot<Content>
  /**
   * The way to the step before, above the heading at the start of the column: 'Back'. `disabled` while a step works:
   * it keeps its place and the focus, is said as unavailable and calls nothing, so the content under it does not move.
   */
  back?: { label: string, disabled?: boolean, action?: TypedAction['action'], args?: TypedAction['args'], onPress?: (typed?: TypedAction) => void }
  /** A small button at the upper far corner with a dot in the colour of its tone: 'System check · 4 of 7', 'Back to setup'. */
  corner?: { label: string, name?: string, tone?: 'ok' | 'warn' | 'error', action?: TypedAction['action'], args?: TypedAction['args'], onPress?: (typed?: TypedAction) => void }
  /** The heading of the step and one or two sentences under it. */
  heading?: string
  detail?: Slot<Content>
  /** The step itself: a checkList, choiceCards, fields, then welcomeActions. */
  content?: Slot<Content>
}

export interface CheckItem {
  id: string
  /** What is checked: 'Node.js'. */
  name: string
  /** 'ok' has a green check, 'missing' and 'optional' a dash, 'busy' a turning ring, 'error' a red sign. The state is also said in words. @default 'missing' */
  state?: 'ok' | 'missing' | 'optional' | 'busy' | 'error'
  /** A few words at the far end of the row: 'Local engine', 'v22.23.4', 'Optional for a remote cluster'. */
  detail?: string
  /** A command that installs or repairs it, shown under the row with a Copy button. */
  command?: string
  /** Accessible names of the command and of its Copy button. @default the name of the item, 'Copy' */
  commandLabel?: string
  copyName?: string
  /** The step it is at while `state` is 'busy', in the place of the detail: 'Step 2 of 4 · Download…'. It is announced. */
  step?: string
  /** A state in a word at the end of the row, in its tone: 'Missing', 'Broken', 'Not running', 'Installing', 'Optional'. */
  pill?: { text: string, tone?: 'ok' | 'warn' | 'error' | 'busy' }
  /** Up to three small buttons at the end of the row: 'Install', 'Show log'. The first is the main one unless it has a tone of its own. */
  actions?: readonly ActionButton[]
}

export interface CheckItemContent<Content> extends CheckItem {
  /** Under the row, after its command: the log of an install that failed, its steps with a bar. */
  content?: Slot<Content>
}

export interface CheckListOptions<Content> extends RootOptions {
  /** The accessible name of the list: 'System check'. */
  label: string
  items: readonly CheckItemContent<Content>[]
  /** A button of a row was pressed. */
  onAction?: (item: string, action: string, typed?: TypedAction) => void
  /** Copies the command of an item for the host. Omitted: it goes to navigator.clipboard. */
  onCopy?: (text: string, source: string | undefined) => void | Promise<void>
  /** Your own drawing of the command of an item, in place of the command line. The React form uses it for `CommandLine`. */
  command?: (item: CheckItem) => Content
  /** The words said for each state. @default ready, missing, optional, in progress, failed */
  labels?: Partial<Record<'ok' | 'missing' | 'optional' | 'busy' | 'error', string>>
}

export interface ChoiceCard {
  id: string
  title: string
  /** One line under the title. */
  detail?: string
  /** A sign on a square before the words. */
  glyph?: IconName
  disabled?: boolean
  /** The typed action of choosing it, as 'setup.hub'. Set as data-action. */
  action?: TypedAction['action']
  args?: TypedAction['args']
}

export interface ChoiceCardsOptions extends RootOptions {
  /** The accessible name of the group: 'Where the Hub runs'. */
  label: string
  items: readonly ChoiceCard[]
  /** The id of the chosen card. The host owns it and changes it in onChange. */
  value?: string
  onChange?: (id: string) => void
}

export interface WelcomeActionsOptions extends RootOptions {
  /** False leaves out the turning ring of a busy main action, for a host that shows the progress beside it. The action stays locked and marked busy. @default true */
  showMark?: boolean
  /** The main action, over the whole width, with an arrow after its words. `busy` shows a turning ring and locks it. `glyph: false` leaves the arrow out. */
  primary?: { label: string, busy?: boolean, disabled?: boolean, glyph?: IconName | false, action?: TypedAction['action'], args?: TypedAction['args'], onPress?: (typed?: TypedAction) => void }
  /** What went wrong, under the main action. It is announced when it appears and when it changes. */
  error?: string
  /** A quiet second action in words, in the middle: 'Continue without a Hub'. */
  secondary?: { label: string, disabled?: boolean, action?: TypedAction['action'], args?: TypedAction['args'], onPress?: (typed?: TypedAction) => void }
}

/**
 * The first screen of an app, in two zones: a brand panel with the title, a line about it and numbered steps, and a narrow column
 * for the step at hand, in the middle of the rest.
 *
 * Seen: the panel takes 43% of the width, up to 650, and is dark in both themes, with a ribbon of rose and purple lines at its foot.
 * The current step has a rose mark, a done one a green check. The column is up to 464 wide. Narrower than 720 the panel is a band
 * over the column. The rose is the accent of this screen alone.
 * Spoken: the panel is a complementary region with a heading of level 1 and an ordered list; the current step is marked as such
 * and a done one says so. The column is the main region with a heading of level 2.
 */
export function welcomeLayout(options: WelcomeLayoutOptions<DomContent>): Control<WelcomeLayoutOptions<DomContent>>
/** A list of checks: a mark for the state, the name, a few words at the far end, a hairline between rows, and under a row the command that repairs it, with Copy. */
export function checkList(options: CheckListOptions<DomContent>): Control<CheckListOptions<DomContent>>
/**
 * Cards to choose one of, as a group of radio buttons: one Tab stop, the arrow keys move the choice and the focus with it.
 * The chosen card has the line and a light fill of the accent, and a filled mark at its far end.
 */
export function choiceCards(options: ChoiceCardsOptions): Control<ChoiceCardsOptions>
/** The main action of a step over the whole width, what went wrong under it, and a quiet second action in words. */
export function welcomeActions(options: WelcomeActionsOptions): Control<WelcomeActionsOptions>
