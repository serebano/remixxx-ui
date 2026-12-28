import type { IconName } from './index.js'
export type PromptAction = ['approval' | 'model' | 'effort', string] | ['attachments', File[]] | ['fast', boolean] | ['pick', PromptEntry]
/** A choice of the approval, model or effort menu. The label is also the value that onAction reports. */
export interface PromptChoice {
  label: string
  hint?: string
  /** 'warning': the choice takes a protection away. It has the accent colour, and so has its button. */
  tone?: 'warning'
}
/** A row of the panel over the composer. */
export interface PromptEntry {
  label: string
  /** Muted words after the label. */
  hint?: string
  glyph?: IconName | Element
  /** A CSS colour for the glyph. */
  color?: string
  /** Heading. It stands above the first entry of each run with the same group. */
  group?: string
  /** Muted words at the end of the row, such as where the entry comes from. */
  detail?: string
  /** Display text only. The host owns the key binding. */
  shortcut?: string
  /** Shows a check mark at the end of the row. */
  checked?: boolean
  /** Only a muted line, for a group that is empty. It cannot be chosen. */
  note?: boolean
  /** Text that takes the place of the typed words, or that goes in at the caret. Add the space after it. */
  insert?: string
  /** Opens the file or folder picker of the system. onAction then reports 'attachments'. */
  pick?: 'files' | 'folder'
  /** Entries that take the place of the list when this one is chosen. */
  items?: readonly PromptEntry[]
  disabled?: boolean
}
/** Gets the words typed after the sign. An empty list closes the panel. A late answer to older words is dropped. */
export type PromptSource = (words: string) => readonly PromptEntry[] | Promise<readonly PromptEntry[]>
export interface PromptOptions {
  /** Controls shown in a bar that rests on the composer's upper edge. */
  rail?: Node[]
  /** Controls of the host after the + button, for example a button with the project this chat works in. */
  tools?: Node[]
  /** Controls of the host before the microphone, for example its own button for several models, with `model: false`. One or a list; empty entries are left out. With `compact: 'row'`, a line that would leave the text less than 144 px opens to two lines. */
  end?: Node | false | null | ReadonlyArray<Node | false | null | undefined>
  value?: string
  placeholder?: string
  /** Accessible name of the text field. @default the placeholder */
  label?: string
  onInput?: (text: string) => void
  onSend?: (text: string) => void
  onAction?: (...change: PromptAction) => void
  /**
   * true: smaller controls and less room. 'row': one row of + , text, model, microphone and send, 44 high. It opens to
   * the two-row form when the text needs a second line or files are attached, and closes when the draft is empty again.
   */
  compact?: boolean | 'row'
  /** The larger box of a new chat. Its send button starts a talk while the draft is empty. @default placeholder 'Describe a task' */
  home?: boolean
  /** The model shown on its button. false: no model button, as in a conversation between people. Without a model, `models` and `levels` there is no button either. @default the first of `models` */
  model?: string | false
  effort?: string
  approval?: string
  attachments?: File[]
  /**
   * The row of `promptChips` (`@remixxx/ui/prompt-chips`), shown above the text. While it holds a chip the
   * one-row form is open, and Send is on with an empty text too: onSend then gets ''. Backspace in the empty
   * text goes to its last chip. The host owns the chips, also after a send.
   */
  chips?: HTMLElement
  /** Entries of the + menu. @default files and folders */
  add?: readonly PromptEntry[]
  /**
   * Entries by the sign that lists them, such as '/', '$' or '@', at the start of a word. They filter as the user
   * types. Up and Down move, Enter or Tab chooses, Escape closes, and the text keeps the focus. The first entry is
   * marked at once. Only the list of '/' opens without a mark: there Enter and Tab do nothing until a word narrows
   * the list or an arrow key marks an entry.
   */
  suggest?: Readonly<Record<string, readonly PromptEntry[] | PromptSource>>
  /** The choices of the access button, from the most careful. The last one is chosen without `approval`. Without them, or with an empty list, there is no button. */
  approvals?: readonly PromptChoice[]
  /** @default 'Approvals' */
  approvalHeading?: string
  /** An underlined link beside the heading of the approval menu. */
  approvalLink?: { label: string, onSelect: () => void }
  /** With two or more, the effort menu offers to change the model. */
  models?: readonly PromptChoice[]
  /** Present: the effort menu has a switch for fast answers, on when true. onAction reports 'fast'. */
  fast?: boolean
  /** Steps of the effort slider, from the lowest. The hint stands above the slider while its step is chosen. Without them, or with an empty list, there is no effort: the button then opens the models. The last one is chosen without `effort`, the second with `home`. */
  levels?: readonly PromptChoice[]
  /**
   * Why the model stays as it is for now, for example 'Your usage is used up until Monday'. The model button then has a lock and
   * a dashed line, and these words as its tooltip. Its menu still opens.
   */
  modelNote?: string
  /** The usage is used up: the effort menu says so above its slider, with buttons of the host, such as one to upgrade, and the slider is locked. */
  modelLimit?: { text: string, actions?: readonly HTMLElement[] }
  /** The model button shows the effort alone, and its name for a screen reader says so: 'Effort Low'. @default false */
  levelOnly?: boolean
  /**
   * With an empty draft the send button starts a talk. onStart runs then; without it the button opens the note of the
   * microphone. `home` alone gives this button too. @default label 'Voice mode'
   */
  voice?: { label?: string, onStart?: () => void, disabled?: boolean }
  /**
   * The host's own dictation: runs in place of the note, with the button that was pressed. That is the microphone, or the
   * voice button of an empty draft without `voice.onStart`. false: no dictation anywhere, so no microphone, and an empty
   * draft of `home` or `voice` without `voice.onStart` shows Send, off, and never the note on system dictation.
   */
  dictate?: false | null | ((button: HTMLButtonElement) => void)
  /** Name of the microphone button. @default 'Dictate' */
  dictateLabel?: string
  /**
   * A reply runs: a Stop button stands in the place of Send, or of the voice button. Enter and a submission then send
   * nothing, and the draft stays. Anything but a function: no reply runs. It changes with `update({ onStop })`.
   */
  onStop?: (() => void) | false | null
  /** Name of the Stop button. @default 'Stop' */
  stopLabel?: string
  /**
   * false: Send is off although there is something to send, as while no model is chosen. A press, Enter and a
   * submission send nothing and the draft stays; Enter in an open list still chooses. Stop and the voice button are
   * not Send. It changes with `update({ canSend })`. @default true
   */
  canSend?: boolean
  /**
   * false: the message takes no files. There is no ⌘U, a dragged file is refused, so that the browser does not open it in
   * place of the page, a pasted file is not taken (text still drops and pastes), entries with `pick` are left out, and the + button too when nothing else is in it. It changes with
   * `update({ files })`; files already attached stay. @default true
   */
  files?: boolean
  /** Shown by the microphone button. */
  dictationNote?: string
}
export interface PromptBoxElement extends HTMLFormElement {
  /**
   * A reply starts or ends: the button changes in its place, and the text, its caret and its selection stay. A focus on
   * Send or Stop goes to the button that replaces it, or to the text while that button is off. `files` turns files off and
   * on in the same way. A key that is left out changes nothing, and so does `files: undefined`; `onStop: undefined` ends
   * the reply, as any value but a function does. `canSend` holds Send back or lets it go; a focus on Send goes to
   * the text when the button goes off. Send and Stop ignore the later clicks of a double click that began on the other one.
   */
  update(next: { onStop?: (() => void) | false | null | undefined, files?: boolean | undefined, canSend?: boolean | undefined }): void
}
/** Draft editor. Access, model and effort are preview selections only. */
export function promptBox(options?: PromptOptions): PromptBoxElement
