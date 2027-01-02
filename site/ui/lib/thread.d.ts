import type { Action, Changes, Control, DomContent, IconName, TaskState, RootOptions } from './shell-types.js'
import type { ColoredLine } from './code-editor.js'
import type { DiffFile, DiffTextLabels } from './diff.js'

/** The action in the card of the rail. The host decides what it does and remembers its state. `message` is the ID of the message of the user. */
export interface RailAction {
  label: string
  glyph: IconName
  /** Given: a toggle button. Asked each time the card is drawn. */
  pressed?: (message: string) => boolean
  onPress: (message: string, button: HTMLElement) => void
}

export interface ToolCall<Content = never> {
  id: string
  label: string
  glyph?: IconName
  /** One line under the label, for example a path or a query. */
  hint?: string
  /** At the end of the row, for example the time taken and the model. */
  meta?: string
  /** idle is shown as waiting. @default { status: 'done' } */
  state?: TaskState
  /** Present: the row can be opened and shows these parts, for example its diff, its source or its live text. */
  parts?: readonly ThreadPart<Content>[]
  /** A small picture in place of the icon, for example the mark of an agent. A URL your content policy allows. */
  picture?: string
  /** The row is a button and onOpenCall reports the press, for example to open the chat of an agent. A call with parts opens these instead. */
  opens?: true
}

/** One row of a 'files' part. */
export interface ThreadFile {
  path: string
  added: number
  removed: number
}

/** A button under a message. */
export interface ThreadAction extends Action {
  /** It opens a menu of the host. The third argument of onAction is the button to place it at. */
  popup?: boolean
  /** Given: the button is a switch, and this is its state. */
  pressed?: boolean
}

/** The pieces of a message, shown in order. Part IDs are unique inside their message, tool calls included. */
export type ThreadPart<Content = never> =
  /** Shown as written. */
  | { kind: 'text', id: string, text: string }
  /** Rendered Markdown. HTML in it is shown as text. Links are reported through onOpenLink. */
  | { kind: 'markdown', id: string, text: string }
  | { kind: 'code', id: string, text: string, language?: string, title?: string }
  /**
   * A command line, its output and its state. Only the last options.maxOutput lines of the output are kept.
   * `title` stands above the command line, for example the name of the shell. @default state { status: 'done' }
   */
  | { kind: 'command', id: string, command: string, title?: string, output?: string, state?: TaskState }
  /**
   * Tool calls folded under one line. It starts closed unless defaultExpanded is true. `glyph` stands
   * before the line. Omitted: the glyph of the first call that has one.
   */
  | { kind: 'tools', id: string, label: string, glyph?: IconName, items: readonly ToolCall<Content>[], defaultExpanded?: boolean }
  /**
   * Any parts folded under one line, for example 'Worked for 2m 40s' over all that led to the answer.
   * It starts closed unless defaultExpanded is true. The host can put parts that are shown into a group
   * when the turn ends: tool calls that the user opened stay open. Groups can stand in groups.
   * With a `glyph` it looks like one tool call, its parts indented under it, for example 'Viewed 2 images'.
   */
  | { kind: 'group', id: string, label: string, glyph?: IconName, parts: readonly ThreadPart<Content>[], defaultExpanded?: boolean }
  /** The files a turn changed, with their totals. A row reports its path through onOpenLink, a button through onAction. */
  | { kind: 'files', id: string, label: string, files: readonly ThreadFile[], actions?: readonly Action[] }
  /** One line in the conversation that belongs to no author, between two rules, for example that a limit was reached. */
  | { kind: 'note', id: string, text: string, glyph?: IconName }
  /** One file, always in the unified view and without a view switch. */
  | { kind: 'diff', id: string, file: DiffFile }
  /** `label` is the text alternative. With width and height, in CSS pixels, nothing moves when the picture loads. */
  | { kind: 'image', id: string, src: string, label: string, width?: number, height?: number, /** Buttons over its top corner, for example the menu of a diagram. The picture then stands in the middle of the column. */ tools?: Content }
  /** Anything from the host: an artifact card, a render job, sources, a table. */
  | { kind: 'content', id: string, content: Content }

export interface ThreadMessage<Content = never> {
  id: string
  from: 'assistant' | 'user'
  /** Shown above the message, for example the name of the model that answers. */
  label?: string
  /** One line above the message that says where it comes from. The link is reported through onOpenLink. */
  origin?: { text: string, glyph?: IconName, link?: { label: string, href: string } }
  /**
   * A line of its own before the message, for example the day and the time after a break. The host
   * formats both words. `label` is drawn a little stronger than `detail`.
   */
  separator?: { label?: string, detail?: string }
  parts: readonly ThreadPart<Content>[]
  /**
   * One line beside the buttons under the message, for example the time or the speed. It shows while the pointer or
   * the focus is in the message, on touch with the buttons. Without buttons it stays under the last message. What must stay visible, such as 'Generation stopped', is a `note` part.
   */
  hint?: string
  /**
   * Buttons under the message, for example copy, retry, edit. The thread shows no result of its own:
   * after a copy the host changes the action's glyph and label through updateMessage, and back.
   */
  actions?: readonly ThreadAction[]
  /**
   * pending: the message is being written, is marked aria-busy and hides its actions.
   * error: the message is marked as failed and shows the error text. Its actions stay, for retry and edit.
   * @default { status: 'done' }
   */
  state?: TaskState
}

export interface ThreadLabels {
  /** Spoken names of the two authors. */
  assistant: string
  user: string
  /** Copy button of code and command blocks, and its name right after a copy. */
  copy: string
  copied: string
  /** Spoken state of commands and tool calls: idle, pending, done, error. */
  waiting: string
  running: string
  done: string
  failed: string
  /** Name of the button that returns to the end. It appears when the user has scrolled away from it. */
  toEnd: string
  /** Shown in a command block that dropped its oldest lines. */
  trimmed: (lines: number) => string
  diff: DiffTextLabels
  /**
   * The words below switch their control on. Without a word there is no such control.
   * Both given: a message of the user with more than three lines shows two of them until it is opened.
   */
  showMore?: string
  showLess?: string
  /** Spoken name of the group of buttons of a message, such as 'Message actions'. Without it the buttons stand in no group. */
  actions?: string
  /** Buttons at a table: copy it as Markdown, and ask the host to show it large (onExpandTable). */
  copyTable?: string
  expandTable?: string
  /**
   * A switch in the head of a code block: long lines wrap. It is on until it is pressed. A block with very many lines never wraps and has no switch.
   */
  wrapCode?: string
  /** Button in the head of a code block that asks the host to show what the code makes (onPreviewCode). */
  previewCode?: string
  /** Button that copies the output of a command. */
  copyOutput?: string
  /** Button that copies the lines of a diff, each with its sign: '+', '-' or a space. */
  copyDiff?: string
  /** Another name for the button that copies the command line. @default labels.copy */
  copyCommand?: string
  /** Spoken while older messages load (loadingOlder). */
  loadingOlder?: string
  /**
   * Name of one mark in the rail: one mark per message of the user, at the start edge, where the view
   * is wider than 880 px. A mark goes to its message, and shows its first line and the start of the answer.
   */
  toMessage?: (number: number) => string
}

/** A piece of a line of code with its meaning, which decides its colour. */
export interface CodeWord {
  /** 'name' is what is called or defined, 'value' a number or a constant. 'punctuation' is for signs and for words that say little. */
  kind: 'keyword' | 'name' | 'tag' | 'variable' | 'value' | 'string' | 'comment' | 'punctuation'
  text: string
}

/** A picture that was pressed. */
export interface ThreadImage {
  src: string
  label: string
  message: string
  part: string
}

export interface ThreadOptions<Content> extends RootOptions {
  /** Accessible name of the conversation. */
  label: string
  /**
   * The complete conversation. Messages are matched by ID, their parts and tool calls by ID. What is
   * equal is not touched, so open rows, focus and selection stay. When the new text of a part starts
   * with the text shown, only the rest is added. The host can pass a full copy on every tick.
   * A message that is not in a new list is removed, also one added through the handle. The same array
   * as before does nothing.
   */
  messages: readonly ThreadMessage<Content>[]
  /** Shown while there are no messages, for example a list of example prompts. */
  empty?: Content
  /** Lines kept in the output of one command part. The host's setting. */
  maxOutput: number
  labels: ThreadLabels
  /** An action button of a message or of its changed files was pressed. `button` is where a menu can be placed. */
  onAction: (message: string, action: string, button: HTMLElement) => void
  /** A link in Markdown was pressed. The thread never navigates by itself. */
  onOpenLink: (href: string) => void
  /**
   * The view stopped or started following the end. Called once for each change. `source` is 'user' when the person scrolled or
   * pressed the button to the end, and 'program' for scrollToEnd() of the handle and for a jump to a message.
   */
  onFollowChange?: (change: { following: boolean, source: 'user' | 'program' }) => void
  /**
   * The sign of a pending message that has no part yet. 'auto' shows the turning mark in its place until the first part comes;
   * 'none' shows nothing, for a host with its own sign. @default 'auto'
   */
  pendingMark?: 'auto' | 'none'
  /** Copy was pressed on a code or command block. Omit to let the thread write to the clipboard itself. */
  /**
   * Copies the text of a block. Without it the part writes to the clipboard itself. The button says 'Copied' at once
   * when this returns nothing; when it returns a promise, only after that gives true, and not at all on false or a failure.
   */
  onCopy?: (text: string) => void | boolean | Promise<boolean | void>
  /** A button at the end of the title in the card of the rail, for example to keep a message at hand. Tab reaches it from the mark. */
  railAction?: RailAction
  /** Given: pictures are buttons. The host shows the picture, for example with viewer(). */
  onOpenImage?: (image: ThreadImage) => void
  /** Given: a tool call with `opens` is a button. The host opens what the call stands for. */
  onOpenCall?: (call: { id: string, label: string, message: string }, button: HTMLElement) => void
  /**
   * The button of labels.expandTable was pressed. The host shows the table, for example with viewer() and its
   * frame 'card': a copy of `table` in an element with the class ui-md, or `markdown` through the markdown entry.
   */
  onExpandTable?: (markdown: string, table: HTMLTableElement) => void
  /** The button of labels.previewCode was pressed. `button` is where something can be placed. */
  onPreviewCode?: (code: string, language: string | undefined, button: HTMLElement) => void
  /**
   * Colours the code blocks: the lines of the code, each as its pieces in order, and nothing left out. Without a result the
   * code has one colour. It is called again when the text of a block changed, so give the same function each time.
   */
  highlight?: (code: string, language: string | undefined) => readonly (readonly (string | CodeWord)[])[] | undefined
  /** Colours one line of a diff: the `highlight` of the code editor, the code view and the diff. `language` is that of the file. The built-in colours apply to known formats by default. */
  highlightLine?: (line: string, language: string | undefined, state: unknown) => ColoredLine
  /**
   * 'chat': a conversation with an assistant. Links have no line and the weight of the text, a link to a file is its name with a
   * dotted line, and a code block is a large card with its name and round buttons over the code. Omit it for work on code.
   * 'messages': a conversation between people. Both parties write in bubbles that fit their text, the other party at the start of
   * the line. A separator is a small line in the middle, and the buttons of a message stand beside its bubble while the pointer or
   * the focus is there. A button with `popup` is where the host opens what it offers, such as a menu of reactions.
   * A finished message of paragraphs alone that wraps is as wide as its longest line; one with a list, code or a picture keeps its room.
   */
  look?: 'chat' | 'messages'
  /**
   * Stays at the upper edge, in the middle, over the messages, which fade out behind it: for example profileHead() with the
   * picture and the name of the other party.
   */
  head?: Content
  /**
   * The first message is less than one view away. The host loads older ones, says so with loadingOlder
   * and adds them with prependMessages. Called once, and again after older messages came or loadingOlder ended.
   * Leave it out once there are no older ones.
   */
  onReachStart?: () => void
  /** A ring above the first message. @default false */
  loadingOlder?: boolean
  /**
   * The thread fills its window body behind the bar before it and the composer after it, and keeps room
   * for both. Messages fade out below the bar and go on behind the composer. With 'composer' they end at the
   * bar, which then has a line, as beside an open side panel. The three are children of one windowBody, in this order.
   * @default false
   */
  under?: boolean | 'composer'
}

/** The fast path while a reply is streaming. Each method touches only the part or message it names. */
export interface ThreadHandle<Content> {
  /** Adds a message at the end. The view follows it while the user is at the end. */
  addMessage(message: ThreadMessage<Content>): void
  /** Adds older messages at the start. What the user sees does not move. */
  prependMessages(messages: readonly ThreadMessage<Content>[]): void
  /**
   * Adds text to the end of a text, Markdown or code part, or to the output of a command part. The text
   * is stored at once. The view changes at most once per frame, whatever the number of calls. In
   * Markdown only the last open block is parsed and rendered again.
   */
  appendText(message: string, part: string, text: string): void
  /** Replaces the part with the same ID, also one inside a tool call, by the rules of `messages`. An unknown ID is added at the end of the message. */
  setPart(message: string, part: ThreadPart<Content>): void
  /** Changes a message without sending its parts again, for example its state and actions when the reply is complete. */
  updateMessage(message: string, change: Changes<Omit<ThreadMessage<Content>, 'id' | 'from' | 'parts'>>): void
  removeMessage(message: string): void
  scrollToEnd(): void
}

/**
 * The host starts and stops generation. The thread only shows it.
 *
 * Speed: messages off screen cost no layout and no paint, but find, selection across messages and focus
 * keep working. A code, output or diff part with many lines has a largest height and uses the virtual
 * list inside, so one message never creates thousands of elements. The code for that list, and the one for
 * diffs, changed files and the rail, is fetched when the first of them is drawn.
 * Speech: the list has role log with aria-live off. Each message is an article named by its author and
 * `label`. When a pending message completes, one polite announcement is made. Arrow keys are not
 * captured, and message actions are reached with Tab.
 * After a real unmount the conversation is gone. The host passes it again from its own copy.
 */
export function thread(options: ThreadOptions<DomContent>): Control<ThreadOptions<DomContent>, ThreadHandle<DomContent>>
