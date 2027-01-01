import type { Control, DomContent, RootOptions } from './shell-types.js'
import type { ActionButton, TypedAction } from './action-bar.js'
import type { Labels } from './labels.js'

export interface ListColumn extends Partial<TypedAction> {
  id: string
  tooltip?: string
  /** The name over the column. It is read with every cell, so each column has one: with `headHidden` it is only read. */
  label: string
  /**
   * A number of pixels or a CSS track: '1fr', 'minmax(0, 1.4fr)'. 'auto' is as wide as the widest cell; a virtual list
   * draws only some of its rows, so it needs a width there. @default the first column takes two shares, the others one
   */
  width?: number | string
  /** 'end' for numbers and buttons. @default 'start' */
  align?: 'start' | 'end'
  /** The name is a button that sorts. `action` and `args` make it a typed action. @default false */
  sortable?: boolean
  /** The order of the first press. @default 'ascending' */
  first?: SortOrder
  /**
   * Where the list is narrower than 560 px and the cells stand under the name: 'label' puts the name of the column
   * before the cell, 'plain' does not, 'hide' leaves it out. @default 'label' with align 'end', else 'plain'
   */
  narrow?: 'label' | 'plain' | 'hide'
}
export type SortOrder = 'ascending' | 'descending'

/** What stands in a cell: a text, a link, a button, a mark with a text. A function is called when the row is drawn. */
export type Cell<Content> = Content | readonly Content[] | (() => Content | readonly Content[]) | null | undefined

/**
 * One row. The list draws a row again when it gets another object for it, and never compares what is inside. So keep the
 * object of a row that did not change, and make a new one for a row that did.
 */
export interface ListRow<Content = DomContent> extends Partial<TypedAction> {
  /** Stays with the row. */
  id: string
  /** The cell of the first column: the name of the row, and its link or button when the row opens something. */
  title: Cell<Content>
  /** Accessible name of the row, where the title is not text or does not say enough. */
  label?: string
  /** The page of the row. The name is a link, so Command-click, the middle button and the menu of links work. */
  href?: string
  /** With onOpen: false for a row that opens nothing. @default true */
  opens?: boolean
  /** A mark or a picture before the name. It is decoration: say in the text what it means. */
  leading?: Cell<Content>
  /**
   * What the row is, in a few words. It stands under the name, or with `metaColumn` in a column of its own after the name: one
   * line there, cut with an ellipsis, and a text is whole in the tooltip.
   */
  meta?: Cell<Content>
  /** One for each column after the first. */
  cells?: readonly Cell<Content>[]
  /** Small buttons at the end, with `actionsColumn`. Give each a `name` that says what it acts on: 'Delete Garden'. */
  actions?: readonly ActionButton[]
  /** With onToggle: whether `detail` shows. Left out for a row that does not fold. */
  expanded?: boolean
  /** What folds open under the row. */
  detail?: Cell<Content>
  /** The row whose page is open beside the list. @default false */
  current?: boolean
  /** Its box cannot be changed: a part that is needed, a row that is not yours. The text of the row says why. @default false */
  locked?: boolean
}

/**
 * What is chosen. Without `all` the rows in `ids`. With it every row the host has, also those that were never loaded,
 * except the ones in `ids`.
 */
export interface RowSelection { all?: boolean, ids: ReadonlySet<string> }

/**
 * The four looks of a list. Each is a set of the six settings below and nothing else, so a list behaves the same in all of them.
 *
 * 'plain': no frame and no fill, heads in the weight of a heading, a rule under every row, one line in a cell, `meta` in its
 * column. For a table on a page and in an answer: it starts on the line of the heading over it.
 * 'framed': a frame, quiet heads, rows of two lines. For a list that stands among other framed blocks.
 * 'framed-strong': 'framed' with heads and names in the weight of a heading and roomy rows.
 * 'framed-header': 'framed-strong' with a fill behind the heads, for a long list whose heads stay in view.
 */
export type ColumnListLook = 'plain' | 'framed' | 'framed-strong' | 'framed-header'
/** The names of the looks, in their order. */
export const columnListLooks: readonly ColumnListLook[]

export interface ColumnListOptions<Content = DomContent> extends RootOptions {
  /** Accessible name of the table. */
  label: string
  /** ID of an element that says more about it. */
  describedBy?: string
  columns: readonly ListColumn[]
  /**
   * The rows in their order. A place without a row (undefined) is a row that is on its way: it is drawn as a quiet block.
   * So a host that loads pages passes an array of the full length and fills it in.
   */
  rows: readonly (ListRow<Content> | undefined)[]
  /** The names of the columns are read but not drawn. @default false */
  headHidden?: boolean
  /**
   * One of four ready looks. Changing it moves no data and keeps what is chosen, sorted and folded open. @default 'plain'
   * @since 2.132.0
   */
  look?: ColumnListLook
  /** A line around the list. Without one the words start on the edge of the list. @default by the look: false in 'plain' */
  framed?: boolean
  /** A quiet fill behind the heads. @default by the look: true in 'framed-header' @since 2.132.0 */
  headFill?: boolean
  /** Heads in the weight of a heading and in the colour of the words, with a rule under them. @default by the look: false in 'framed' @since 2.132.0 */
  headStrong?: boolean
  /** The name of a row in the weight of a heading. @default by the look: true in 'framed-strong' and 'framed-header' @since 2.132.0 */
  nameStrong?: boolean
  /**
   * 'compact': rows of 36 with one line in every cell, cut with an ellipsis. 'regular': rows of 44 for two lines. 'roomy': rows
   * of 56. `rowHeight` replaces the number. @default by the look: 'compact' in 'plain', 'regular' in 'framed', else 'roomy'
   * @since 2.132.0
   */
  density?: 'compact' | 'regular' | 'roomy'
  /**
   * Where `meta` of a row stands: 'column' in the column that `metaColumn` names, 'under' the name. Below 560 px it is
   * under the name in both. @default by the look: 'column' in 'plain', else 'under' @since 2.132.0
   */
  meta?: 'column' | 'under'
  /**
   * The column for `meta`, after the first one: `label` is its name over the column, `width` as for a column. It takes two
   * shares of the room and is the first to give way, so give the other columns a length. Without it `meta` stays under the
   * name. @default none @since 2.132.0
   */
  metaColumn?: { label: string, width?: number | string }
  /** An arrow at the end of each row that opens a page. @default false */
  chevron?: boolean
  /** Room for the buttons of the rows. `label` is the spoken name of the column, `width` as for a column. @default none, 96 wide */
  actionsColumn?: { label?: string, width?: number | string }

  /**
   * The name of a row was pressed, or the row beside its controls. `typed` is there for a row with `action` or `args`. On a
   * link it is called for a plain press only and the page does not change; without onOpen the browser follows the link.
   */
  onOpen?: (id: string, typed?: TypedAction) => void
  /** Present: rows with `expanded` fold. The host changes `expanded`. */
  onToggle?: (id: string, expanded: boolean) => void
  /** A button of a row was pressed. */
  onAction?: (id: string, action: string, typed?: TypedAction) => void

  /** The column the host sorted by. While `loading`, its arrow is the busy mark. */
  sort?: { id: string, order: SortOrder }
  /** The name of a sortable column was pressed. The host sorts and passes the rows again; a virtual list then goes to the top. */
  onSort?: (column: string, order: SortOrder, typed?: TypedAction) => void

  /** Present: each row has a box. Shift takes all rows up to the one pressed before. The host passes the value back. */
  onSelect?: (selection: RowSelection) => void
  selection?: RowSelection
  /** How many rows the host has, when it passed only some. With all of them chosen the bar offers the rest: 'Select all 589'. */
  total?: number
  /** Buttons for what is chosen. */
  selectionActions?: readonly ActionButton[]
  onSelectionAction?: (action: string, selection: RowSelection, typed?: TypedAction) => void

  /** Rows are on their way. Without rows, quiet blocks stand for them: five, or the number given. @default false */
  loading?: boolean | number
  /** Shown when there are no rows, such as an emptyState. */
  empty?: Cell<Content>
  /** What went wrong, such as a statusBlock. It stands over the rows, or alone when there are none. A text is announced. */
  error?: Cell<Content>
  /** The line under the rows: how much is shown, and the button for more. */
  foot?: { text: string, actions?: readonly ActionButton[] }
  onFootAction?: (id: string, typed?: TypedAction) => void

  /**
   * Arrow keys between the cells: the rows are one tab stop, and the table is a grid for screen readers. The keys are those of
   * DataTable, and in a virtual list they also reach rows that are not drawn. Enter in a cell without controls and Space in
   * every other cell do what the name of the row does. The focus stays with its row, by `id`, when the rows are sorted or
   * others come and go; when its row goes, the row that takes its place has it. @default false
   */
  grid?: boolean

  /** Height of a row in pixels: the least in columnList, the exact one in virtualColumnList. @default by `density`: 36, 44 or 56 */
  rowHeight?: number
  labels?: Partial<Pick<Labels, 'loading' | 'rowActions' | 'rowDetails' | 'selectRow' | 'selectAll' | 'selectEvery' | 'selectedRows' | 'clearSelection'>>
}

export interface VirtualColumnListOptions<Content = DomContent> extends ColumnListOptions<Content>, RootOptions {
  /**
   * For more columns than fit: the list scrolls sideways, the heads move along, and the first column stays in view with the box before
   * it. A width in pixels or another length is exact. A column without one, or with '1fr', is at least 140 wide and takes a share
   * of what is left; the first is 240 wide. A cell that gets the focus is brought into view beside the first column. Under
   * 560 px the cells stand under the name as in every list. @default false
   */
  sideways?: boolean
  /** Height of a row where the list is narrower than 560 px. @default 80 */
  rowHeightNarrow?: number
  /** The rows in or near view, both included: load the pages that hold them. At most once per frame. */
  onRangeChange?: (first: number, last: number) => void
}

export interface ColumnListHandle {
  /** The host changed rows in place, in the array it passed: draws all shown rows again. */
  refresh(): void
  /** @default 'nearest' */
  scrollToRow(id: string, align?: 'nearest' | 'start' | 'center' | 'end'): void
}

/**
 * Rows with columns whose cells hold links and buttons.
 *
 * Roles: a real table. Links, buttons and boxes are ordinary Tab stops; there are no arrow keys, because it is no grid. With
 * `grid` it is one, with one Tab stop for the rows and arrow keys between the cells.
 * A press: on a control it is that control's. Beside them it does what the name of the row does, with the keys that
 * were held. A row that opens nothing toggles its box. Dragging over text selects it and presses nothing.
 * Focus stays on its control when rows move. When the row with the focus goes, the row that takes its place has it.
 * Work: a row whose object stayed the same is not drawn again, so a sort moves rows and a box changes one.
 * Narrow (under 560 px of its own width): the name with the buttons, under it the cells. Heads that sort stay.
 * It draws every row. From a few hundred rows on use virtualColumnList.
 */
export function columnList(options: ColumnListOptions): Control<ColumnListOptions, ColumnListHandle>
/**
 * The same list for thousands of rows: only the rows in view are in the document. It fills the height of its container
 * and scrolls itself, its heads stay in view. Rows have one height, so text that does not fit is cut; what folds open has
 * its own. Give cells that are elements as functions, so they are made when their row is shown.
 */
export function virtualColumnList(options: VirtualColumnListOptions): Control<VirtualColumnListOptions, ColumnListHandle>
