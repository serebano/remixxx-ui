import type { Definition } from './core.js'
import type { Control, DomContent, RootOptions } from './shell-types.js'
import type { IconName } from './index.js'
import type { TypedAction } from './action-bar.js'

export type Slot<Content> = Content | readonly Content[]

export interface AnnotationButtonOptions extends RootOptions {
  glyph: IconName
  /** The accessible name and the tooltip: the button shows its sign alone. */
  label: string
  /** Present: the button is a switch, with a fill while it is on. */
  selected?: boolean
  /** The main action: the action colour with a white sign. Grey while disabled. */
  primary?: boolean
  /** A red sign, for what removes something. */
  destructive?: boolean
  disabled?: boolean
  action?: TypedAction['action']
  args?: TypedAction['args']
  onPress?: (typed?: TypedAction) => void
}

export interface AnnotationGripOptions extends RootOptions {
  /** What it moves, after 'Move' in its name: 'editor', 'toolbar'. */
  title: string
  /** The dots lie down, for a control that is wider than high. @default false */
  horizontal?: boolean
  /** Move the control by this many pixels: 12 for an arrow key, 1 with Shift, and what the pointer moved while dragging. */
  onMove?: (x: number, y: number) => void
  /** Put the control back where it stands by itself: Home, Enter or a double press. */
  onReset?: () => void
  labels?: { move?: string, help?: string, hint?: string }
}

export type AnnotationProperty = 'color' | 'backgroundColor' | 'opacity' | 'fontFamily' | 'fontSize' | 'fontWeight'

export interface AnnotationInspectorOptions<Content> extends RootOptions {
  /** What is styled, in the head: 'button.primary'. */
  title: string
  label?: string
  /** The six values as text, as typed: '#1A1A1A', '0.8', 'Inter', '14', '600'. '' is the default of the element. */
  values: Partial<Record<AnnotationProperty, string>>
  /** What is wrong with a value, under its row; its box is red. */
  invalid?: Partial<Record<AnnotationProperty, string>>
  /** The fonts to choose from. */
  fonts?: readonly string[]
  /** A value was typed, picked or stepped with the arrow keys (opacity by 0.01 in 0 to 1, size by 0.5 in 8 to 72). */
  onChange?: (property: AnnotationProperty, value: string) => void
  /** With it the head has 'Reset style'. */
  onReset?: () => void
  /** A grip for the head, when the inspector floats. */
  grip?: Slot<Content>
  labels?: Partial<Record<AnnotationProperty | 'reset' | 'default' | 'choose' | 'swatch', string>>
}

export type AnnotationEditorAction = 'style' | 'cancel' | 'delete' | 'picture' | 'voice' | 'commit' | 'voiceCancel' | 'voiceFinish' | 'voiceInsert'

export interface AnnotationEditorOptions<Content> extends RootOptions {
  label?: string
  /** The note. The host owns it and changes it in onText. */
  text: string
  /** The most characters a note may have; above it a red line says so and the note cannot be saved. @default 2000 */
  limit?: number
  /** The inspector is shown under the words, and 'Edit style' is on. */
  expanded?: boolean
  /** False where the note has no style to edit, such as a saved note whose element is no longer chosen: no Edit style button, no inspector and no reminder to check values. @default true */
  canStyle?: boolean
  inspector?: Slot<Content>
  /** Some style value is not valid: with the inspector closed, 'Check style values' opens it. */
  incomplete?: boolean
  /** The note exists already: it can be deleted. */
  saved?: boolean
  /** A picture of the element can be taken, and whether it goes along. */
  canPicture?: boolean
  picture?: boolean
  /** The host can dictate: a microphone button. */
  canDictate?: boolean
  /** While dictating: 'recording' with the levels of the wave (0 to 1) and the time, 'working' while the words are made, 'review' with the words to insert. @default idle */
  voice?: { phase: 'idle' | 'recording' | 'working' | 'review', levels?: readonly number[], duration?: string, transcript?: string, message?: string }
  /** The note has style changes: the main button says 'Review annotation' in place of 'Save annotation'. */
  review?: boolean
  /** false locks the main button. */
  ready?: boolean
  /** Saving or sending: the editor is dimmed and takes no input. */
  busy?: boolean
  onText?: (text: string) => void
  /** A button was pressed. Enter in the note is 'commit'; Escape is 'cancel', or 'voiceCancel' while dictating. */
  onAction?: (action: AnnotationEditorAction) => void
  labels?: Record<string, string>
}

export type AnnotationBarAction = 'select' | 'hide' | 'compare' | 'undo' | 'clear' | 'send' | 'close'

export interface AnnotationBarOptions<Content> extends RootOptions {
  label?: string
  /** A few words at the start: 'Select an element'. Left out with `compact`. */
  title?: string
  /** For a narrow place, under 400 wide: no words, less padding. @default false */
  compact?: boolean
  grip?: Slot<Content>
  /** Elements are being picked; annotations are hidden; the original is shown in place of the changes. */
  selecting?: boolean
  hidden?: boolean
  comparing?: boolean
  canUndo?: boolean
  canClear?: boolean
  canSend?: boolean
  /** How many notes Send takes along: 'Send 3'. */
  count?: number
  /** The key of Send, for the tooltip and for assistive technology: '⌘↩', 'Meta+Enter'. The key itself is the host's. */
  sendShortcut?: string
  sendKeys?: string
  onAction?: (action: AnnotationBarAction) => void
  labels?: Record<string, string>
}

/** A round button of 28 with a sign alone: a switch with `selected`, the main action with `primary`, red with `destructive`. */
export function annotationButton(options: AnnotationButtonOptions): Control<AnnotationButtonOptions>
/** Six dots of 23 by 26 that move a floating control: the arrow keys by 12, with Shift by 1; dragging; Home, Enter or a double press put it back. */
export function annotationGrip(options: AnnotationGripOptions): Control<AnnotationGripOptions>
/** Six style values of one element: text colour and background with a swatch and a hex value, opacity, font, size in px and weight. */
export function annotationInspector(options: AnnotationInspectorOptions<DomContent>): Control<AnnotationInspectorOptions<DomContent>>
/**
 * The note of one element: Edit style and the words, the inspector when it is open, then Cancel, Delete, the picture, the
 * microphone and the main button. While dictating it shows the wave, then the words to insert. Place it beside or under the
 * page it marks: it does not need to lie over it.
 */
export function annotationEditor(options: AnnotationEditorOptions<DomContent>): Control<AnnotationEditorOptions<DomContent>>
/** The bar of a session: select or pause, hide, compare with the original, undo, delete all, Send and Close. A toolbar. */
/** One note as the review shows it: the element in short, the words of the note, the changed values and a screenshot. */
export interface AnnotationReviewNote {
  id?: string
  short: string
  change?: string
  edits?: Partial<Record<AnnotationProperty, string>>
  /** The address of the screenshot, such as a data or blob address. */
  picture?: string
}
export interface AnnotationChangeLine { mark?: '+' | '-' | ' ', text: string }
/** The lines of a change between two texts that differ in one place, with `context` unchanged lines around it. @default 3 */
export function changeLines(before: string, after: string, context?: number): AnnotationChangeLine[]
export type AnnotationReviewKind = 'discard' | 'clear' | 'remove' | 'retarget' | 'styles' | 'apply' | 'send'
export type AnnotationReviewAction = 'cancel' | 'save' | 'confirm'
/**
 * What is about to happen, before anything is written, sent or removed. `kind` gives the title, the sentence and the name of the main
 * button; discard, clear and remove have a red one. `styles` shows `note` and a second button, Save note. `apply` is wider and shows
 * `plan`: the path of the one stylesheet and the lines of the change, each marked '+', '-' or ' '. `send` shows `notes`, numbered.
 * `retarget` shows `target`. `busy` locks the buttons and shows a spinner. The host puts it in a dialog and closes it.
 * `labels` replaces any text: `cancel`, `save`, and per kind `<kind>Title`, `<kind>Detail`, `<kind>Action`.
 */
export interface AnnotationReviewOptions extends RootOptions {
  kind: AnnotationReviewKind
  project?: string
  message?: string
  busy?: boolean
  target?: string
  note?: AnnotationReviewNote
  notes?: readonly AnnotationReviewNote[]
  /** The lines as they are, or the two texts of the stylesheet: the review then shows the place where they differ, with three lines around it. */
  plan?: { path: string, lines?: readonly AnnotationChangeLine[], before?: string, after?: string }
  onAction?: (action: AnnotationReviewAction) => void
  labels?: Record<string, string>
}
export function annotationBar(options: AnnotationBarOptions<DomContent>): Control<AnnotationBarOptions<DomContent>>
export const buttonDefinition: Definition<AnnotationButtonOptions>
export const gripDefinition: Definition<AnnotationGripOptions>
export const inspectorDefinition: Definition<AnnotationInspectorOptions<unknown>>
export const editorDefinition: Definition<AnnotationEditorOptions<unknown>>
/** In a dialog of `surface: 'bare'` the cross of the dialog is left out, as it would lie on the title of the review: Cancel and Escape close it. */
export function annotationReview(options: AnnotationReviewOptions): Control<AnnotationReviewOptions>
export const reviewDefinition: Definition<AnnotationReviewOptions>
export const barDefinition: Definition<AnnotationBarOptions<unknown>>
export const definition: Definition<AnnotationBarOptions<unknown>>
