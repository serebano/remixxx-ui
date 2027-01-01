import type { Control, DomContent, RootOptions } from './shell-types.js'
import type { FieldResult } from './form-field.js'

/** One item, or several that stand in a row with 8 between them. In React a list needs no keys. */
export type Slot<Content> = Content | readonly Content[]

export interface SettingsPageOptions<Content> extends RootOptions {
  /** The heading of the page, and its accessible name. */
  title: Content
  /** The accessible name, when `title` is not text. */
  label?: string
  /** One sentence under the title: text, or text and links. */
  hint?: Slot<Content>
  /** A badge under the title that says what holds for the whole page: 'Installed'. With `dot` it is a filled pill in the color of its tone. */
  status?: Slot<Content>
  /** Buttons at the end of the title, aligned with its top. */
  actions?: Slot<Content>
  /** The bar of a page that was opened from another page: `settingsHeader`. It does not move the title. */
  header?: Content
  /** Page tabs between the title and the first section. They stay in view. A search field may follow them, at the end of the line. */
  tabs?: Slot<Content>
  /**
   * A search field, filter chips or tabs that stay in view while the page scrolls under them. Several
   * items stand below each other.
   */
  bar?: Slot<Content>
  /** Sections, rows and texts, in order. */
  content?: Slot<Content>
  /** Level of the heading. Sections use the next one. @default 2 */
  level?: 1 | 2 | 3
  /** 'compact' sets rows 61 high instead of 69, on the whole page. A section can ask for it alone. @default rows of 69 */
  rows?: 'compact'
  /** 'close' sets sections 24 apart instead of 40, with lower headings. Under a directory head they are 22 apart, with rows of 68. @default sections 40 apart */
  /** 'window': the page of a settings window, as the macOS app has it: the title 18 under the bar of the window, a quiet line 4 under it, and blocks 14 apart. */
  /** 'page': a page inside the frame of an app, on the lines of a page header: the sides and the space above the title are --ui-page-inset (set by the frame; else the page inset of the theme), the title is 400 22px/27px, and the first block stands 22 under the head. */
  spacing?: 'close' | 'window' | 'page'
  /** With spacing 'page': the page is on the lines of `page` with the same `width`. The edge is 24 (--ui-page-margin), the title, its line and the buttons
   * beside it are those of a page header, and the column starts at the left. 'text': a column of 760 (--ui-text-measure). 'fill': as wide as the frame.
   * Without it the column of 760 stays in the middle. @since 2.133.0 */
  width?: 'fill' | 'text'
}

export interface SettingsHeaderOptions<Content> extends RootOptions {
  /** The user pressed Back. Without it there is no such button. */
  onBack?: () => void
  /** @default the word `back` of `labels()`: 'Back' */
  backLabel?: string
  /** The way to this page, first page first. The last one is this page. With two or more, Back shows its arrow only. A page with `href` is a link. */
  trail?: readonly { id: string, label: string, href?: string }[]
  /** The user pressed a page of the trail that has no `href`. */
  onTrail?: (id: string) => void
  /** Name of the trail. @default the word `breadcrumb` of `labels()`: 'Breadcrumb' */
  label?: string
  /** Buttons at the end of the bar: Cancel and Save. */
  actions?: Slot<Content>
}

export interface SettingsSectionOptions<Content> extends RootOptions {
  /** The heading. Without it the section draws no head: give `label`. */
  title?: Content
  /** The accessible name of a section without a heading. */
  label?: string
  /** A sentence under the heading: text, or text and links. */
  hint?: Slot<Content>
  /** The heading in 16 instead of 14, for the main part of a page. @default false */
  large?: boolean
  /** The heading in 13 without a rule, 24 below what stands before it, for a part of the section above. Its level stays `level`. @default false */
  small?: boolean
  /** Controls beside the heading: a button, a dropdown. */
  actions?: Slot<Content>
  /** Rows, texts, tables. */
  content?: Slot<Content>
  /** The rule under the heading. Turn it off above a text area, or where the content has its own frame. @default true */
  rule?: boolean
  /** 'compact' sets the rows of this section 61 high instead of 69. 'apart' sets them 12 from each other without rules, for things to choose from. @default what the page says */
  rows?: 'compact' | 'apart'
  /**
   * 'close' sets the section 16 below the one before it, for rows that belong together without a heading.
   * 'group' sets it 38 below, for sections with a heading that form one group. @default 40
   */
  spacing?: 'close' | 'group'
  /** Level of the heading. @default 3 */
  level?: 2 | 3 | 4
}

/** One line of a row that has several, such as the key bindings of one command. */
export interface SettingsRowLine<Content> {
  id: string
  /** From the start of the line: a keycap, a button. */
  content: Slot<Content>
  /** At the end of the line: a button that removes it. */
  end?: Slot<Content>
}

export interface SettingsRowOptions<Content> extends RootOptions {
  title: Content
  /** The description under the title: text, or text and links. Text and title keep a column of 584. */
  hint?: Slot<Content>
  /** A dot before the description, in the color of its tone. `label` says in one word what the color means: 'Installed'. Pass null to take it away. Without a `hint` the label stands there as the description. Not with `result`. */
  state?: { label: string; tone?: 'success' | 'warning' | 'error' | 'neutral' } | null
  /**
   * What a check of this setting gave: a mark and one sentence in the place of the hint, which keeps its room, so
   * the row keeps its height. While it is shown it describes every control of the row (aria-describedby).
   * Pass null while there is no result yet, so that the first one is announced politely. Omitted: no line.
   */
  result?: FieldResult | null
  /** The text takes all the room beside the control, for a long description. @default false: a column of 584 */
  wide?: boolean
  /** The title is a text that a person wrote: one line in regular type, cut at its end. @default false */
  truncate?: boolean
  /** A short warning above the title, in the warning color and with a shield: 'Elevated risk'. */
  caution?: string
  /** An icon, logo or avatar before the text, 12 from it. Give it its size; it is decoration. */
  lead?: Content
  /** The row belongs to the row above it. An elbow stands in the place of `lead`. @default false */
  child?: boolean
  /** What stands at the end of the row: a switch, a dropdown, a button, a field. */
  control?: Slot<Content>
  /** The width of the control, for fields and for dropdowns that stand below each other: 160, 224, 288. @default a text field 224, others as wide as their content */
  controlWidth?: number
  /**
   * A second control under `control`, at the same edge: the file name under the dropdown of the store. Pass null
   * while there is none, so that `control` keeps its element when the second one comes and goes. Not with `lines`.
   * With `controlWidth` fields and dropdowns of both take that width.
   */
  controlBelow?: Slot<Content> | null
  /** With `controlBelow`: the spoken name of the first control or controls, as a group: 'Store'. */
  controlLabel?: string
  /**
   * The spoken name of what stands below, as a group: 'File name of the store'. It has no label to show, so
   * give it this name, and a single field its own name too (formField with labelHidden).
   */
  controlBelowLabel?: string
  /** Several lines at the end instead of `control`. They take a column of 384. */
  lines?: readonly SettingsRowLine<Content>[]
  /** The whole text of the row is a link. A `control` stays beside it, with its own name. */
  href?: string
  target?: string
  /** The whole text of the row is a button that opens something. Use `href` or `onPress`, not both. */
  onPress?: () => void
  /** The button of `onPress` cannot be pressed. @default false */
  disabled?: boolean
}

export interface SettingsTextOptions<Content> extends RootOptions {
  /** Text, or text and links. */
  content: Slot<Content>
  /**
   * 'body': a paragraph of the page. 'lead': the opening text of a page, in full ink. 'caption': small, inset by 16, under a table or a frame.
   * 'empty': centered, in the place of rows that are not there yet.
   * 'loading': a busy mark and the text in the place of the first row, while the rows are fetched. It has the role status. @default 'body'
   */
  tone?: 'body' | 'lead' | 'caption' | 'empty' | 'loading'
  /** Buttons at the end of the line: 'Try again'. */
  actions?: Slot<Content>
  /** Changes of the text are announced. @default false */
  live?: boolean
}

export interface SettingsTableOptions<Content> extends RootOptions {
  /** The accessible name of the table. */
  label: string
  /** `width` in points. Columns share what is left over. The first column takes at most 30 % of a narrow page. @default 192 for the first, 174 for the others */
  columns: readonly { id: string, title: Content, tooltip?: string, width?: number }[]
  /** One item of `cells` per column. The first one names the row. */
  rows: readonly { id: string, cells: readonly Slot<Content>[] }[]
  /** No frame and no fill, only rules between the rows, for a table beside a picture or in a narrow column. @default false */
  plain?: boolean
  /** One width in points for every dropdown in the cells, with its text at the start and its arrow at the end. @default as wide as its text */
  controlWidth?: number
}

export interface SettingsUsagePart {
  id: string
  label: string
  /** How much it takes. Parts without anything are left out. */
  value: number
  /** The amount in words, under the label: '7 GB'. */
  text?: string
  /** A CSS color. @default four colors in turn */
  color?: string
}

export interface SettingsSplitOptions<Content> extends RootOptions {
  /** Rows, a plain table or text. */
  content: Slot<Content>
  /** A picture or a short film of what the settings do. Give it an `alt` text, or an empty one when the rows say it all. */
  media: Slot<Content>
  /** Width of the picture in points. @default 318 */
  mediaWidth?: number
}

export interface SettingsIntroOptions<Content> extends RootOptions {
  title?: Content
  /** Level of the title. @default 3 */
  level?: 2 | 3 | 4 | 5 | 6
  /** One paragraph per item. */
  text?: Slot<Content>
  /** Buttons under the text: 'Turn on'. Without a title and a text they stand in the lower corner of the picture. */
  actions?: Slot<Content>
  /** A picture, a film or a live sample. It fills its half; without a title and a text it stands in the middle of the whole width. */
  media: Slot<Content>
}

export interface SettingsUsageOptions<Content> extends RootOptions {
  /** The accessible name of the list of parts. In a card it names the bar and is also the visible title, unless `title` is given. */
  label: string
  /** The sum in words, over the bar: '32 GB used'. */
  title?: Content
  /** Buttons at the end of the title: 'Refresh'. */
  actions?: Slot<Content>
  parts: readonly SettingsUsagePart[]
  /** All there is, in the unit of `value`. The rest of the bar then stays empty. 0 is a limit too: any amount is over it. @default the sum of the parts */
  total?: number
  /**
   * 'card' is one limit in a frame: title, a line with `hint` and `text`, and a thin bar with the role meter. It has no list of parts.
   * One part is blue. Several take the colors of the usual bar, but nothing names them: say in `text` what they are.
   */
  look?: 'card'
  /** Of a card: what happens next, at the start of the line: 'Resets in 5 days'. */
  hint?: Content
  /**
   * Of a card: the amount in words, at the end of the line and as the value of the bar: '40% left', '120 of 100'.
   * A card should have it: the bar alone has little contrast with its track, and above `total` it is only full.
   */
  text?: string
  /** A line under the parts that opens a list of names and amounts, such as what one part is made of. Not in a card. */
  details?: SettingsUsageDetails
}

export interface SettingsUsageDetails {
  /** The words of the line, and the name of the list. */
  label: string
  items: readonly { id: string, label: string, text: string }[]
  /** Present: the host owns whether the list is open, and changes it in onOpenChange. Omitted: the part keeps it itself. */
  open?: boolean
  /** Open at first, when the part keeps the state itself. @default false */
  defaultOpen?: boolean
  onOpenChange?: (open: boolean) => void
}

export interface SettingsGroupOptions<Content> extends RootOptions {
  title: string
  /** Rows, in order. Closing hides them, so what they hold stays. React draws them at the first opening. */
  content?: Slot<Content>
  /** Level of the heading. @default 4 */
  level?: 3 | 4 | 5 | 6
  /** Present: the host owns whether the group is open, and changes it in onOpenChange. Omitted: the group keeps it itself. */
  open?: boolean
  /** Open at first, for a group that keeps the state itself. @default false */
  defaultOpen?: boolean
  onOpenChange?: (open: boolean) => void
}

export interface SettingsOutputOptions<Content> extends RootOptions {
  /** The accessible name: 'Answer of the server'. */
  label: string
  /** The text as it came. Its line breaks stay and long lines wrap. Text added at the end keeps what is selected. For a long log use the log block. */
  text: string
  /** What it means, under the text. A change of it is announced. */
  message?: Slot<Content>
  /** 'error': the message is red, and is announced at once, also when the output appears with it. */
  tone?: 'error'
  /** Buttons at the end of the message: 'Try again'. */
  actions?: Slot<Content>
  /** Copies for the host, for example through its own clipboard command. Omitted: the text goes to navigator.clipboard. */
  onCopy?: (text: string) => void | Promise<void>
}

/**
 * A page of settings: a title with its sentence and buttons, tabs or a bar that stays in view, then sections.
 * It is the scrolling region, up to 768 wide and centered. `settingsPage` of the main entry is the
 * short form of it, with a title, a sentence and children.
 */
export function settingsPage(options: SettingsPageOptions<DomContent>): Control<SettingsPageOptions<DomContent>>
/** The bar of a page that was opened from another page: Back, the way here, and the buttons that end it. */
export function settingsHeader(options: SettingsHeaderOptions<DomContent>): Control<SettingsHeaderOptions<DomContent>>
/** A titled group of rows, with a description and controls beside the heading. */
export function settingsSection(options: SettingsSectionOptions<DomContent>): Control<SettingsSectionOptions<DomContent>>
/** One setting: its title and description, and the control that changes it. */
export function settingsRow(options: SettingsRowOptions<DomContent>): Control<SettingsRowOptions<DomContent>>
/** Text of a page that belongs to no row. */
export function settingsText(options: SettingsTextOptions<DomContent>): Control<SettingsTextOptions<DomContent>>
/**
 * A framed table for a few rows with controls in their cells. The first column stays while the others scroll, and
 * arrows appear at the end of the head when not all columns fit. For long lists use the virtual list.
 */
export function settingsTable(options: SettingsTableOptions<DomContent>): Control<SettingsTableOptions<DomContent>>
/** Rows beside a picture. On a narrow page the picture stands under them. */
export function settingsSplit(options: SettingsSplitOptions<DomContent>): Control<SettingsSplitOptions<DomContent>>
/** The start of a page that explains one feature: a title, a text and a button beside a picture. On a narrow page the picture stands under the text. */
export function settingsIntro(options: SettingsIntroOptions<DomContent>): Control<SettingsIntroOptions<DomContent>>
/** One bar that shows what takes how much, with its parts under it. */
export function settingsUsage(options: SettingsUsageOptions<DomContent>): Control<SettingsUsageOptions<DomContent>>
/** Rows under a heading that opens and closes, such as one day of a history. Its rows are 43 high with the description beside the title. */
export function settingsGroup(options: SettingsGroupOptions<DomContent>): Control<SettingsGroupOptions<DomContent>>
/** What a check or a command returned, in its own type with a button that copies it, and a sentence and buttons under it. It stands after the row it belongs to. */
export function settingsOutput(options: SettingsOutputOptions<DomContent>): Control<SettingsOutputOptions<DomContent>>
export type { FieldResult }
