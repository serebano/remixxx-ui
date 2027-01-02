import type { IconName } from './index.js'

/**
 * With `joined` the buttons stand in one capsule, such as a button and the arrow that opens its other choices.
 * The capsule is 32 px high, 44 on touch, as high as the bar in a bar of controls, and 28 in a resource card. Your own
 * CSS can set another height with `--rk-h` on the group: its rim, round signs and arrow follow it.
 */
export function buttonGroup(label: string, items: readonly HTMLElement[], options?: { joined?: boolean; tight?: boolean }): HTMLDivElement
/**
 * The way to a file as one capsule: a button per step, with a slash between them. The last step is the file.
 * In a toolbar that is too narrow for four or more steps, those between the first and the last ones go into a menu, from the
 * start, until the others are whole. A choice there presses the step itself. A step that opens something stays, and only the
 * longest run of plain steps next to each other folds: plain steps outside that run never do. A path that begins with an
 * icon or with '…' stays as it is. A button with the text '…' and a `label` is the step for what is left out, such as 'Show full
 * file path': it stands on the line of the names and is as wide as an icon. A step with `hidden` is left out, also from the menu.
 */
export function pathGroup(label: string, steps: readonly HTMLElement[]): HTMLDivElement
/** How many lines came and went, green and red. `label` names the pair for screen readers, such as '12 lines added, 4 removed'. */
export function changeTotals(added: number | string, removed: number | string, label: string): HTMLSpanElement

export interface CounterOptions {
  min?: number
  max?: number
  onChange?: (value: number) => void
}
export function counter(label: string, value?: number, options?: CounterOptions): HTMLDivElement
export function chip(label: string, selected?: boolean, onChange?: (selected: boolean) => void, options?: {
  /** The icon before the text. `null` for a filter without one. @default 'tag' */
  glyph?: IconName | null
}): HTMLButtonElement
export function tagGroup(labels: readonly string[], onChange?: (selected: string[]) => void): HTMLDivElement
export function divider(label?: string): HTMLDivElement
export function linkButton(label: string, href: string): HTMLAnchorElement
export function providerButton(label: string, onChoose?: (label: string) => void): HTMLButtonElement
/** The one loading sign of a page or an area: the mark, 32 px, in the middle of the space it is given. The label is spoken. */
export function loading(label: string): HTMLDivElement
/** The waiting mark beside its words, for a short wait inside a line. */
export function spinner(label: string): HTMLDivElement

export type GridValue = string | number
export function editableGrid(
  columns: readonly string[],
  rows: readonly (readonly GridValue[])[],
  onChange?: (row: number, column: number, value: GridValue) => void
): HTMLDivElement

export interface TaskItem { label: string, done?: boolean }
export function taskList(initial: readonly TaskItem[], onChange?: (tasks: TaskItem[]) => void): HTMLDivElement
export interface InboxItem { title: string, hint: string }
export function inbox(items: readonly InboxItem[]): HTMLDivElement
export interface Question { title: string, options: readonly string[] }
export function questionnaire(questions: readonly Question[], onAnswer?: (answers: string[]) => void): HTMLDivElement
