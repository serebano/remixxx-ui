import type { Control, RootOptions } from './shell-types.js'

export interface TerminalLabels {
  /**
   * Tells how to leave the terminal with the keyboard, for example 'Press Control+Shift+Tab to leave the terminal'.
   * It is written under the rows while the terminal has the focus. A host that writes it somewhere else sets the
   * custom property --ui-term-hint: none on the terminal, and it is still spoken.
   */
  exitHint: string
}

export interface TerminalOptions extends RootOptions {
  /** Accessible name of the terminal. */
  label: string
  /** Lines kept above the screen. Older lines are dropped. Required, so the limit is the host's setting. */
  scrollback: number
  /**
   * The session has ended: no input and no cursor. The output stays and can be selected and copied. @default false
   * The queries of the output are not answered either. Old output of a session that goes on is written with `replay`.
   */
  readOnly?: boolean
  labels: TerminalLabels
  /**
   * Text ready to send to the process: keys, accepted pastes, and the terminal's answers to the size,
   * cursor position and device queries of the process. Already encoded for a terminal.
   */
  onInput: (data: string) => void
  /**
   * The user pasted this text. The host returns the text to send, or null to refuse it, and shows its
   * own notice. So the paste limit is the host's setting. Omit to send every paste. What is sent goes
   * through onInput, wrapped as a paste when the process asked for that. Control characters other than
   * tab and line end are taken out of it, so a paste cannot press keys or end its own wrapping.
   */
  onPaste?: (text: string) => string | null
  /**
   * The size in character cells: once after mount, then whenever columns or rows change, at most once
   * per frame. During a pane drag the last size is always reported. Never called with 0, below
   * minCols or minRows, or while the terminal is hidden. When it is shown again, the size is reported if it changed.
   */
  onResize: (cols: number, rows: number) => void
  /** @default 2 and 1 */
  minCols?: number
  minRows?: number
}

export interface TerminalHandle {
  /**
   * Output of the process, with its escape sequences. Bytes are decoded as UTF-8 across calls, so a
   * chunk may end in the middle of a character. The data is read into the bounded buffer in time slices
   * that do not wait for frames, so nothing piles up while the window is hidden. Only drawing waits
   * for a frame. `done` is called when this data has been read, so the host can hold the process back
   * when too much is waiting.
   *
   * `replay`: this is old output that the host writes again, after a reload or a gap. No query in it is answered,
   * so onInput gets nothing from it, while real keys pressed meanwhile still pass. The last bytes of a sequence that
   * began in a replay belong to it. Tested: a cursor position query written as replay gives no onInput.
   * Limits of the first host: up to 60 writes a second, and at most 4 KB per call of onInput. A longer paste comes
   * in several calls, one after the other, each with whole characters.
   */
  write(data: string | Uint8Array, done?: () => void, options?: { replay?: boolean }): void
  /**
   * Empties the screen and the kept lines, after the output written so far. The line of the cursor stays and
   * moves to the top, because the process does not write its prompt again. With readOnly that line goes too. The
   * picture of a full-screen program stays, because only the program can draw it again.
   */
  clear(): void
  scrollToEnd(): void
  focus(options?: FocusOptions): void
}

/**
 * A surface only. The process, its folder and its lifetime stay in the host. After a real unmount the
 * output is gone, and the host writes it again from its own bounded copy.
 *
 * Safety: sequences that write to the clipboard, set a title or make a link are dropped and reach
 * neither the page nor the host. The terminal answers no query whose answer contains text chosen by
 * the output.
 * Keyboard: Tab and Escape go to the process. Control+Shift+Tab moves focus out, and labels.exitHint,
 * linked with aria-describedby, says so. Command shortcuts are never sent to the process, and
 * Command+C copies the selection.
 * The pointer selects text. A program that asks for the pointer gets it, and Shift keeps it for the selection.
 * The wheel moves through the kept lines, and in a full-screen program it sends the arrow keys.
 * Speech: the rows in view are exposed as text. New output is announced in batches, and not at all
 * while a lot arrives.
 * Size: it fills the height of its container, and without one it has none. Another number of columns cuts long
 * lines again, except the one the cursor is on: the shell draws that one itself.
 * Colours: --ui-term-0 to 15 for text and --ui-term-fill-0 to 15 behind text. The type is --ui-term-font.
 */
export function terminal(options: TerminalOptions): Control<TerminalOptions, TerminalHandle>
