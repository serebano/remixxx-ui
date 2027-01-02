import type { ChangeHandler, Control, DomContent, RootOptions } from './shell-types.js'

/**
 * What ties a custom control to its field. Put `id` on the element that takes the focus. In React,
 * spread the whole object on it. In DOM, the field keeps the aria attributes of the element with
 * this `id` in step by itself.
 */
export interface FieldLink {
  id: string
  /** IDs of the hint, of the result and of the error, while each is shown. */
  'aria-describedby'?: string
  'aria-invalid'?: true
  'aria-required'?: true
}

/** What a check of the value gave: one sentence with a mark. */
export interface FieldResult {
  /** 'passed' is a check in a circle, 'failed' the stop sign, 'working' the busy mark. The sentence says the same in words. */
  tone: 'passed' | 'failed' | 'working'
  /** 'Read and write passed · it answers in 3 ms', 'Testing the store…'. */
  text: string
}

export interface FormFieldOptions<Content> extends RootOptions {
  /** Label above the control, a <label> for it. A press on it focuses the control. See `labelHidden`. */
  label: string
  /**
   * The label is only spoken: it still names the control and takes no room. For a field whose
   * purpose is clear from its place, such as the only field of a dialog. @default false
   */
  labelHidden?: boolean
  /**
   * Height of the frame in points, with the corner the reference gives it: 32 (radius 10), 36 (8),
   * 40 (12) or 48 (16, text at 21 from the edge). At 48 the text of the built-in input is 14.
   * Never lower than the density or a coarse pointer asks. @default 32, and 36 inside a dialog
   */
  height?: 32 | 36 | 40 | 48 | (number & {})
  /** The space in points between the label and the control: 6 on a page and 8 in a dialog. */
  gap?: number
  /** One line of help under the control. It stays when an error is shown. */
  hint?: string
  /** 'above' draws the help between the label and the control, as the reference does in Settings. @default 'below' */
  hintPlace?: 'below' | 'above'
  /**
   * The host's validation result. The field runs no validators and writes no messages of its own.
   * Text marks the control invalid (aria-invalid), is shown under it and is read with it. It is
   * announced once, as an alert, when it appears or changes. Omitted or '' means valid.
   */
  error?: string
  /**
   * What a check of the value gave, under the control: a mark and one sentence. It stands in the place of the
   * hint, which keeps its room, so nothing under the field moves; with the hint above, or without one, it is a
   * line of its own. While it is shown it describes the control (aria-describedby) in place of that hint.
   * Pass null while there is no result yet: the line is then in the document, and the first result is announced
   * politely, as every change of it. Omitted: no line. `error` stays the result of validating the value.
   */
  result?: FieldResult | null
  /** Shows the mark for a required field and sets `required` on the control. @default false */
  required?: boolean
  /** Type of the built-in input. 'password' masks the text. 'time' is a time of day. @default 'text' */
  type?: 'text' | 'email' | 'url' | 'number' | 'password' | 'time'
  /**
   * Text of the built-in input. Present: the host owns it and passes each change back. Omitted: the
   * input keeps its own text, and the host reads it once from the form by `name`. Use that for a
   * secret, so it is never held in page state. The field never copies the text anywhere.
   */
  value?: string
  /** The user changed the text of the built-in input. */
  onChange?: ChangeHandler<string>
  /** Several lines: the built-in input is a text area of this many rows, with a corner of 16. `type` does not apply, `height` is the least height. */
  rows?: number
  /** The text is code: it is shown in the fixed-width font. @default false */
  code?: boolean
  /** Name of the built-in input in its form, for FormData. */
  name?: string
  placeholder?: string
  /** The HTML autocomplete value, for example 'email', 'current-password' or 'off'. @default the platform's */
  autocomplete?: string
  /** Capital letters the system puts in by itself, where it has a keyboard that does: 'off' for names of things, addresses and codes. @default the platform's */
  autoCapitalize?: 'off' | 'none' | 'sentences' | 'words' | 'characters'
  /** False stops the system from replacing typed words, for a code, a key or an address. @default the platform's */
  autoCorrect?: boolean
  /** False stops the marks under words the system does not know. @default the platform's */
  spellCheck?: boolean
  /** A dialog that opens with this field gives it the first focus. @default false */
  autofocus?: boolean
  /** @default false */
  disabled?: boolean
  /**
   * Inside the frame, before and after the control: a unit, a glyph, a button that shows the text.
   * A button of the library as the prefix is a cell of its own with a line after it.
   */
  prefix?: Content
  suffix?: Content
  /**
   * A control of the host instead of the built-in input: a select, a group of choices.
   * `type`, `value`, `onChange`, `name`, `placeholder`, `autocomplete` and `autofocus` then belong to
   * that control. In DOM it is called once. If no element carries link.id afterwards, the field puts
   * it on the returned element when that can take a label, else on the first control inside it, and
   * else names the returned element as a group.
   */
  control?: (link: FieldLink) => Content
}

/**
 * A control with its label, hint and error. The existing field() in index.d.ts stays the bare input.
 *
 * Linked for assistive technology: <label for>, aria-describedby with the IDs of hint and error,
 * aria-invalid, and `required` (aria-required on a custom control). The element for the error
 * exists from the start, so a new error is announced.
 * Platform: `type` and `required` are the native attributes, and `error` is also set with
 * setCustomValidity. So form.checkValidity(), :invalid and a submit of the form agree with the
 * host. The browser's own message bubble is suppressed, because its text is in the browser's
 * language: the only message shown is `error`. The invalid look follows `error` alone.
 * 'number' is the native number input. Its value is the string the platform gives, with a point.
 * Limits and steps are the host's validation.
 * 'time' is the native time input: one field that shows the time as the system writes it. Its value is
 * 'HH:MM' in 24 hours, and '' while it is not complete.
 */
export function formField(options: FormFieldOptions<DomContent>): Control<FormFieldOptions<DomContent>>
