import type { IconName } from './index.js'

export type AgentLabel = 'allow' | 'decline' | 'allowed' | 'declined' | 'retry' | 'pending' |
  'changes' | 'keep' | 'discard' | 'kept' | 'discarded' | 'sources' | 'chooseSource' |
  'dictation' | 'insert' | 'transcript' | 'inserted' | 'draft' | 'remove' | 'attach' |
  'removed' | 'profile' | 'write' | 'submitted' | 'conversations' | 'budget' | 'used' |
  'local' | 'fallback' | 'halt' | 'done' | 'current' | 'queued' | 'next' | 'command' |
  'search' | 'noMatch' | 'target' | 'project' | 'selected' | 'effort' | 'results' |
  'appearance' | 'system' | 'light' | 'dark' | 'section' | 'label' | 'reference' |
  'typeHint' | 'tab' | 'chooseTab' | 'files' | 'chooseFile'

export interface AgentOptions { labels?: Partial<Record<AgentLabel, string>> }
export interface ModelSelection { index: number; model: string; file: string | null }
type Strings = readonly string[]
type Pairs = readonly (readonly [string, string])[]
type IconList = { glyphs?: readonly IconName[] }
type Selectable = AgentOptions & { selected?: number }
type Handler<T> = (value: T) => void

export function toolConsent(options: AgentOptions & {
  title: string; path: string; scope?: string; resettable?: boolean; decide?: Handler<boolean>
}): HTMLDivElement
export function changeReview(options: AgentOptions & {
  file: string; before: string; after: string; decide?: Handler<boolean>
}): HTMLDivElement
export function sourceAnswer(options: AgentOptions & {
  answer: string; sources: Strings; open?: Handler<number>
}): HTMLDivElement
export function voiceDraft(options: AgentOptions & {
  levels?: readonly number[]; duration: string; draft: string; use?: Handler<string>
}): HTMLDivElement
export function modelComposer(options: Selectable & {
  models: Strings; file?: string; value?: string; onInput?: Handler<string>
  onModelChange?: Handler<number>; onAttachmentChange?: Handler<string | null>
  submit?: (value: string, selection: ModelSelection) => void
}): HTMLDivElement
export function threadFamily(options: Selectable & {
  project: string; threads: Strings; activate?: Handler<number>
}): HTMLDivElement
export function spendPolicy(options: AgentOptions & {
  amount: number; budget: number; currency: string; local?: boolean; onChange?: Handler<boolean>
}): HTMLDivElement
export function agentSteps(options: AgentOptions & {
  steps: Strings; current?: number; change?: Handler<number>
}): HTMLDivElement
export function commandPicker(options: AgentOptions & {
  items: Strings; run?: Handler<string>
}): HTMLDivElement
export function executionTarget(options: Selectable & IconList & {
  hosts: Strings; change?: Handler<number>
}): HTMLDivElement
export function projectPicker(options: Selectable & {
  projects: Strings; choose?: Handler<string>
}): HTMLDivElement
export function attachmentTray(options: AgentOptions & {
  files: Strings; onChange?: Handler<string[]>
}): HTMLDivElement
export function reasoningPicker(options: Selectable & {
  levels: Strings; selectLevel?: Handler<string>
}): HTMLDivElement
export function projectFiles(options: Selectable & {
  folder: string; files: Pairs; open?: Handler<string>
}): HTMLDivElement
export function accountMenu(options: IconList & {
  name: string; plan: string; entries: Strings; choose?: Handler<string>
}): HTMLDivElement
export function resultShelf(options: AgentOptions & {
  results: Pairs; choose?: Handler<string>
}): HTMLDivElement
export function themePreview(options?: AgentOptions & {
  sample?: string; choose?: Handler<'system' | 'light' | 'dark'>; onReference?: Handler<boolean>
}): HTMLDivElement
/** One row of a section of the launcher. `end` replaces the arrow at its end, for example a keycap. The row is a button, so `end` holds no control. */
export interface LauncherRow { name: string; glyph?: IconName; detail?: string; disabled?: boolean; end?: Node; activate?: () => void }
/** A caption with rows under it, or a node of the host as it is, such as a message. */
export type LauncherSection = { title?: string; rows: readonly LauncherRow[] } | Node
/**
 * The page of a new tab in place of a list: a tile for each name under a caption. Put it alone in a window body.
 * Keys: Down goes from the field to the first choice and Return opens it. Arrows, Home and End move among the choices,
 * Up from the first line goes back to the field, and so does a letter, which is typed there.
 * With place: 'top' and searchField(name, { size: 'large', glyph: false }) it is the denser page with a field of 44 without
 * an icon. `--ui-search-height` on the page or above it sets another height of the field.
 */
export interface LauncherPage {
  title: string
  /** Stands above, for example searchField(name, { size: 'large' }). The host searches and calls show(). */
  search?: HTMLElement
  /** At the end of the caption. */
  tools?: Node | readonly Node[]
  /** A line under each name, in the order of the names. */
  details?: readonly (string | undefined)[]
  /** Tiles that cannot be opened now. Say why in `details`. */
  disabled?: readonly boolean[]
  /** Sections above the tiles. */
  before?: readonly LauncherSection[]
  /** Stays at the lower edge while the rest scrolls. */
  foot?: Node | string
  /** 'top' starts at the upper edge and is denser: a field of 44, smaller distances, at most 544 wide. Without it a quarter of the height stays free above. */
  place?: 'top'
}
export function tabLauncher(options: AgentOptions & IconList & {
  names: Strings; activate?: Handler<string>; page: LauncherPage
}): HTMLDivElement & {
  /**
   * Puts sections, such as results, in place of the tiles. `null` brings the tiles back. The focus stays on the same choice,
   * or goes to the field. Call it at each input, also while a search still runs: until then Return opens the choice that shows.
   */
  show(sections: readonly LauncherSection[] | null): void
}
export function tabLauncher(options: AgentOptions & IconList & {
  names: Strings; activate?: Handler<string>; page?: undefined
}): HTMLDivElement
export function changeSummary(options: AgentOptions & {
  files: readonly (readonly [string, number, number])[]; open?: Handler<string>
}): HTMLDivElement
