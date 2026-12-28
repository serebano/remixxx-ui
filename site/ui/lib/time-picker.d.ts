import type { Control } from './shell-types.js'
import type { Labels } from './labels.js'

/** Every time is 'HH:MM' on a clock of 24 hours, whatever is shown. */
export interface TimePickerOptions {
  /** Accessible name of the field, its arrow and its list: 'Time'. */
  label: string
  /** The time shown, or '' for none. With it the host changes the time after `onChange`. */
  value?: string
  /** The first time, when the field keeps its own. @default none */
  defaultValue?: string
  /** A time was typed or chosen, and it is another one. Never called for a text that is no time, nor when a form is reset. */
  onChange?: (value: string) => void
  /** The minutes between two times of the list. Any minute can be typed. @default 15 */
  step?: number
  /**
   * The first and the last time that can be used. The list starts at `min`. With `min` later than `max` the range goes
   * over midnight: '22:00' to '02:00' is from ten in the evening to two in the morning.
   */
  min?: string
  max?: string
  /** Shown after the time while the field has no focus: 'Moldova Time'. */
  note?: string
  /** The language of the times, such as 'en-US'. @default the one of setLocale */
  locale?: string
  /** A clock of 12 or of 24 hours, for hosts with a setting for it. @default the one of the language */
  hour12?: boolean
  placeholder?: string
  /** A form around the field sends the time as 'HH:MM' under this name. */
  name?: string
  /** On the text field, so that a label of the host can name it. formField sets it by itself. */
  id?: string
  /** An empty field does not pass the check of its form. */
  required?: boolean
  disabled?: boolean
  className?: string
  'aria-describedby'?: string
  'aria-invalid'?: boolean | 'true' | 'false'
  'aria-required'?: boolean | 'true' | 'false'
  labels?: Partial<Pick<Labels, 'timeInvalid'>>
}

export interface TimePickerHandle {
  /** Moves focus to the text field and selects the time. */
  focus(options?: FocusOptions): void
  open(): void
  close(): void
}

/**
 * A time of day that is typed or taken from a list. It is as high as the other fields and takes the height that
 * formField gives. In the row of a form dialog it has no frame, as the value buttons there.
 *
 * Typing: 9, 930, 9:30, 9.30, 9h30, 9pm and the form of the language. On a clock of 12 hours a time without morning
 * or afternoon keeps the half of the day there was, and 12 is noon, or midnight where `min` and `max` leave only that. Return takes the text. A text that is no time stays, is marked
 * and is said. Leaving the field takes a time and drops anything else. Where `min` and `max` leave only the other half of
 * the day, a bare hour means that one.
 * A new `value` from the host does not touch a text that is being typed: the typed time wins when it is taken, and Escape shows the
 * host's. With nothing typed the new value shows at once.
 * Forms: a reset brings `defaultValue` back, in the text and in what is sent. A `value` of the host stays.
 * Keys: Down and Up open the list and go through it, the Page keys go by an hour, Return takes the marked time,
 * Escape closes the list or gives the former time back, and only then belongs to a dialog around it.
 * Speech: the field is a combobox with a list of options. The marked time is its active descendant.
 */
export function timePicker(options: TimePickerOptions): Control<TimePickerOptions, TimePickerHandle>

/** 'HH:MM' as it is written in a language: '9:00 AM', '09:00'. */
export function timeText(value: string, locale?: string, hour12?: boolean): string

/** A typed time as 'HH:MM', or null when it is none. `near` is the time whose half of the day a bare '9' keeps. */
export function parseTime(text: string, options?: { locale?: string; hour12?: boolean; near?: string }): string | null
