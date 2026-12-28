export interface InputOptions<Value> {
  label: string
  value?: Value
  onChange?: (value: Value) => void
}

export interface ComboOptions extends InputOptions<string> {
  items: readonly string[]
  placeholder?: string
}

export interface RadioOption<Value extends string = string> {
  label: string
  value: Value
  detail?: string
  /** Shown under the row while it is the chosen one: its fields. */
  content?: Node
  /** The option stays in the list and cannot be chosen. */
  disabled?: boolean
  /** Why it cannot be chosen, under its name and read with it. */
  reason?: string
  /** At the end of the row, outside its label: a button such as Download. It goes under the row where there is no room. */
  end?: Node
}

export interface CodeOptions extends Omit<InputOptions<string>, 'value'> {
  length?: number
  /** Suggest system one-time codes on the first field. Defaults to true. */
  autofill?: boolean
  onComplete?: (code: string) => void
}

export function combobox(options: ComboOptions): HTMLDivElement
export function radioGroup<Value extends string>(
  options: InputOptions<Value> & {
    items: readonly RadioOption<Value>[]
    /** One bordered box with a line between the rows, each row 42.5 high and a target as a whole. @default false */
    grouped?: boolean
    /** 'fill' takes the width of its place. Default: at most 344 px, in the middle. */
    width?: 'fill'
    /** The label names the group and is not shown. @default false */
    labelHidden?: boolean
    /** Makes the label a heading too, so that a long list of groups can be read by its headings. It looks the same. */
    level?: 2 | 3 | 4
  }
): HTMLFieldSetElement
export function tokenInput(options: InputOptions<readonly string[]> & { placeholder?: string }): HTMLDivElement
export function oneTimeCode(options: CodeOptions): HTMLFieldSetElement
export function colorPicker(options: InputOptions<string> & {
  swatches?: readonly string[]
  /** Restrict choices to the supplied palette, without a free-form color field. */
  swatchesOnly?: boolean
  /** One line of marks of 20 pt with 8 between, the chosen one in a ring of the action colour. It wraps only where there is no room. */
  compact?: boolean
  /** With `swatchesOnly`: a colour wheel as the first mark, which opens the colour picker of the system. The word is its name. */
  custom?: string
  /** Hex code to accessible name and tooltip. Unnamed colors use their hex code. */
  names?: Readonly<Record<string, string>>
}): HTMLDivElement
/** Dates use YYYY-MM-DD in the local calendar. */
export function monthCalendar(options?: Omit<InputOptions<string>, 'label'>): HTMLDivElement
export function datePicker(options: InputOptions<string>): HTMLDivElement
/** Values use 24-hour HH:MM, regardless of display locale. */
export function timeField(options: InputOptions<string>): HTMLDivElement
export function fileDrop(options: Omit<InputOptions<readonly File[]>, 'value'>): HTMLFieldSetElement
