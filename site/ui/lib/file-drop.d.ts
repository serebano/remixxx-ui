import type { Control, IconName, RootOptions } from './shell-types.js'
import type { Definition } from './core.js'
import type { Labels } from './labels.js'

export type FileRefusal = 'kind' | 'size' | 'count'

export interface FileDropOptions<Content> extends RootOptions {
  /** The accessible name of the place: 'Key file'. */
  label: string
  /** The sentence over the button, in your words: 'Drop the key file here'. */
  text?: Content
  /** The words on the button, which opens the file chooser of the system: 'Choose a file'. */
  action: string
  /** Another mark on the button. @default 'upload' */
  glyph?: IconName
  /** Under the button: what is taken, in your words, such as 'PEM or JSON, up to 64 KB'. */
  hint?: Content
  /** What you say about what you took: 'Key received. It is sent when you join.' Read when it changes. The part itself never shows a file. */
  status?: Content
  /** An error of yours, in place of the one of the part. */
  error?: string
  /** Kinds that are taken, written as for a file input: '.pem,image/*,application/json'. Without it every kind. */
  accept?: string
  /** The largest size of one file in bytes. */
  maxSize?: number
  /** Several files at once. Without it several files given together are all refused. @default false */
  multiple?: boolean
  /** With a name the files taken are the value of the field in its form, and a reset of the form empties it. */
  name?: string
  disabled?: boolean
  /** The files that passed. They stay in the page: the part reads none and sends none. */
  onFiles?: (files: File[]) => void
  /** A pasted or dropped text, for a secret such as a key. With it the part takes text as well as files. The text goes to this call only: it is not
   * drawn, not kept and not written to the console or into a message of the part. `accept` and `maxSize` are about files and do not look at it.
   * @since 2.75.0 */
  onText?: (text: string) => void
  /** The files that did not pass, each with the reason. The part says the reasons in words under its button. */
  onRefuse?: (refused: { file: File, reason: FileRefusal }[]) => void
  /** Other words for the reasons: fileKind, fileSize, fileCount. */
  labels?: Partial<Labels>
}

/**
 * A place that takes files by a drop, by a paste or by its button, and hands them to you. Text is left alone
 * unless `onText` is given: only files are taken. It never draws
 * what it received: say what happens with `status`. A file of another kind, too large or one too many is
 * refused in words, as an alert. The browser never opens a file dropped on the part, also while it is disabled.
 * Keys: the button is the one Tab stop; Enter and Space open the chooser, and a paste gives copied files.
 */
export function fileDrop(options: FileDropOptions<import('./shell-types.js').DomContent>): Control<FileDropOptions<import('./shell-types.js').DomContent>>
export const definition: Definition<FileDropOptions<any>>
/** Whether a file is of a kind in `accept`. */
export function fits(file: File, accept?: string): boolean
