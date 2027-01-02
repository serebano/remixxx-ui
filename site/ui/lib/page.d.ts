import type { Control, DomContent, RootOptions } from './shell-types.js'

export interface PageOptions<Content = DomContent> extends RootOptions {
  /** The title of the page. It names the region when it is text. */
  title: Content
  /** Accessible name of the region when the title is not text. */
  label?: string
  /** Heading level of the title, 1 to 6. @default 1 */
  level?: 1 | 2 | 3 | 4 | 5 | 6
  /** One line under the title. */
  hint?: Content
  /** A small mark before the title, such as an icon. */
  mark?: Content
  /** Controls beside the title, such as a filter button and a search field. On a narrow page they stand under the title and the search field takes the room. */
  tools?: Content | Content[]
  /** The main buttons of the page. They stay beside the title on a narrow page too. */
  actions?: Content | Content[]
  /** PageTabs beside the title. Commands stay in actions. Defaults width to fill. */
  tabs?: Content
  /** Edge-to-edge content in a sized page, with a floating status strip and toolbar. */
  variant?: 'canvas'
  strip?: Content
  toolbar?: Content
  /** A row under the title, for the tabs of the page. Page tabs are free pills here. */
  bar?: Content | Content[]
  /** Small controls at the end of that row, such as view buttons. An `hr` element between two of them is a short line. */
  barEnd?: Content | Content[]
  /** The content, in one column with the inset of the title. */
  content?: Content | Content[]
  /** 'small' for a page in a side pane: a smaller title and a line under the head. */
  size?: 'small'
  /** How wide the page is. 'fill': as wide as its frame, 24 (--ui-page-margin) from both sides, for tables, lists, galleries and logs. 'text': a column of
   * 760 (--ui-text-measure) that starts 24 from the left, for text and forms. Without it the inset follows the width of the page, as before. @since 2.133.0 */
  width?: 'fill' | 'text'
  /** More room above the title and under it: the title stands 23 lower and the tabs 13 under it, not 9. For a page that opens with its name and tabs
   * alone, such as a gallery. */
  headRoom?: boolean
}

export interface PageSectionOptions<Content = DomContent> extends RootOptions {
  title: Content
  /** Accessible name of the section when the title is not text. */
  label?: string
  /** Heading level of the title. @default 2 */
  level?: 2 | 3 | 4 | 5 | 6
  /** A suggestion, not a part of the content: its heading is quieter. @default false */
  quiet?: boolean
  /** With it a small button after the title sends the section away. */
  onDismiss?: () => void
  /** Name of that button. Needed with `onDismiss`. */
  dismissLabel?: string
  content?: Content | Content[]
}

export interface ItemColumn {
  id: string
  tooltip?: string
  /** The name over the column. Without names the list has no heading row. */
  label?: string
  /** Width of a column after the first, in px or as a CSS length. The first column takes the room that is left. */
  width?: number | string
  /** The name is a button that asks the host to sort. @default false */
  sortable?: boolean
}

export interface Item<Content = DomContent> {
  id: string
  /** The name. A link with `href`, a button with `onOpen`, text otherwise. */
  title: Content
  /** Accessible name of the row's button when it must say more than the title, such as a file name with its ending. */
  label?: string
  href?: string
  /** A picture or a mark before the name. A picture is a small sheet. In the kind 'files' an icon stands on a tile. */
  leading?: Content
  /** Short facts under the name, with a point between them. */
  meta?: Content[]
  /** One cell for each column after the first. */
  cells?: Content[]
  /** A small mark before the cells, such as "scheduled". */
  status?: Content
  /** Buttons at the end of the row that always show. */
  actions?: Content | Content[]
  /** Buttons at the end of the row that show with the pointer, with the focus, while one is pressed or its menu is open, and always on a touch screen. */
  quiet?: Content | Content[]
  /** The row that is open elsewhere, such as in a pane beside the list. @default false */
  current?: boolean
  /** With `onSelect`: whether the row is selected. @default false */
  selected?: boolean
  /** Name of the box that selects the row. Needed with `onSelect`. */
  selectLabel?: string
  /** The box is locked: it says so (aria-disabled) and keeps its Tab stop. The host leaves a press on it without effect. @default false */
  selectLocked?: boolean
  /** What the row holds. With it the row has a button that opens and closes it. */
  children?: Item<Content>[]
  /** Whether the children show. The host keeps it. @default false */
  expanded?: boolean
  /** A text button under the children, such as "Show more". */
  more?: string
  /** Name of the button that opens this row, in place of the list's `toggleLabel`. */
  toggleLabel?: string
}

export interface ItemListOptions<Content = DomContent> extends RootOptions {
  /** Accessible name of the list. */
  label: string
  /**
   * 'files': tall rows with a picture, two lines and a rule over each. 'table': columns of one width under their names; without
   * room for them each row is two lines. 'outline': rows that open, with a button before the name. 'feed': what happened, in a
   * narrow pane: rows over the whole width with a picture of 44, the name and two lines about it, under the name of the first column,
   * such as a day. @default 'files'
   */
  kind?: 'files' | 'table' | 'outline' | 'feed'
  /** 'small' for files in a dialog or a side pane: rows of 50 that keep inside the list, with a short rule between them. For the kind 'files'. */
  size?: 'small'
  columns?: ItemColumn[]
  items: Item<Content>[]
  /** The column the host sorted by. Its name shows an arrow. */
  sort?: { id: string, order: 'ascending' | 'descending' }
  /** Accessible name of the sorted column's button, such as "Updated, newest first". @default the word `sortedBy` of labels.js: "Updated, descending" */
  sortLabel?: (label: string, order: 'ascending' | 'descending') => string
  /** The name of a sortable column was pressed. The host sorts and passes the items again. */
  onSort?: (id: string) => void
  /** A name was pressed, or the row when `whole` is set. */
  onOpen?: (id: string) => void
  /** The whole row is one button, named by its title. Cells stay text. @default false */
  whole?: boolean
  /**
   * With it each row of the first level has a box that selects it. It shows with the pointer, with the focus, once it is set, and
   * always on a touch screen. In a page wide enough it stands in the margin, else inside the row.
   */
  onSelect?: (id: string, selected: boolean) => void
  /** The button that opens a row was pressed. */
  onToggle?: (id: string) => void
  /** Name of the buttons that open a row. Needed when a row has children. */
  toggleLabel?: string
  /** The text button under the children of a row was pressed. */
  onMore?: (id: string) => void
  /** The rows have buttons at their end: the heading row leaves their room free, and so do the rows that are still loading. @default false */
  hasActions?: boolean
  /** 'square': the pictures of the rows are squares of 35, as in a list of images. @default sheets of 28 by 33 */
  pictures?: 'square'
  /**
   * Rows are on their way. No stand-in rows are drawn: the waiting mark of the library stands in the middle of the
   * place the rows will take, eight rows high or the number given. Rows already in the list stay, with the mark under them.
   */
  loading?: boolean | number
  /** What a screen reader hears while rows load. */
  loadingLabel?: string
}

/**
 * One page of an app beside its sidebar: the title with its tools, a row for tabs, the content in one column. It scrolls by itself
 * and its head stays in view. The page is a container: under 800 px wide the tools move under the title.
 */
export function page(options: PageOptions): Control<PageOptions>
/** A part of a page with a small heading: a suggestion that can be sent away, or a group above a list. */
export function pageSection(options: PageSectionOptions): Control<PageSectionOptions>
/**
 * The things of a page, one per row: files, tasks, projects. Rows are a list; names are links or buttons, and every control has
 * a name. Sorting, selecting, opening and loading more are the host's: the list says what was asked and draws what it is given.
 */
export function itemList(options: ItemListOptions): Control<ItemListOptions>
