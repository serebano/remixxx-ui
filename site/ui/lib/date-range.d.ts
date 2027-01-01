import type { Control, RootOptions } from './shell-types.js'
import type { TypedAction } from './action-bar.js'
import type { Labels } from './labels.js'

/** Both days are 'YYYY-MM-DD' of the local calendar, and both are part of the period. */
export interface DateRangeValue {
  from: string
  to: string
  /** The preset it was chosen by. Gone once a day is chosen in the calendar, or once the preset has other days. */
  preset?: string
}

export interface DatePreset {
  id: string
  /** 'Today', 'Last 7 days'. */
  label: string
  /** The host works the days out, in its own time zone and by its own rules. */
  from: string
  to: string
}

export interface DateRangeOptions extends RootOptions {
  /** What the period is of, for example 'Period'. Names the button and the pop-up. */
  label: string
  /** Present: the host owns the period and changes it in onChange. null: none is chosen. */
  value?: DateRangeValue | null
  /** The first period where the component keeps it itself. */
  defaultValue?: DateRangeValue | null
  /** In the order shown. One that lies outside the limits is locked and says why. */
  presets?: readonly DatePreset[]
  /** The first day that can be chosen. */
  min?: string
  /** The last day that can be chosen. */
  max?: string
  /** The longest period in days, both ends counted: 1 allows single days only. */
  maxDays?: number
  /**
   * Two fields over the calendar, the first and the last day, for a person who types: YYYY-MM-DD, or day, month and year in
   * the order of the language ('24/12/2026' in en-GB, '12/24/2026' in en-US), with a year of two or four figures. Return or
   * leaving the field takes the day by the rules of the calendar (min, max, maxDays, first before last). A day that cannot
   * be taken changes nothing, stays in the field and says why. A new first day that the last day does not fit starts a new
   * period, as a press on a day does. Apply is still what hands the period over.
   * @default true
   */
  fields?: boolean
  /** The day marked as today. @default the local day of the device */
  today?: string
  /** Language tag of names, dates and the first day of the week. @default locale() of labels */
  locale?: string
  /** 0 Sunday to 6 Saturday, in place of what the language says. */
  weekStart?: number
  disabled?: boolean
  /** The typed action of Apply, as 'stats.period.set'. Its args are the value. */
  action?: string
  /** Apply was pressed. Cancel, Escape and a press outside report nothing. */
  onChange?: (value: DateRangeValue, typed?: TypedAction) => void
  onOpenChange?: (open: boolean) => void
  labels?: Partial<Pick<Labels, 'chooseDates' | 'apply' | 'cancel' | 'datePresets' | 'previousMonth' | 'nextMonth' | 'dayCount' | 'chooseFirstDay' | 'chooseLastDay' | 'firstDay' | 'lastDay' | 'beforeFirstDate' | 'afterLastDate' | 'periodTooLong'>>
}

export interface DateRangeHandle {
  open(): void
  /** Closes without taking what was chosen. */
  close(): void
}

/**
 * A button that shows the chosen period and a modal pop-up to choose another: the presets of the host, a calendar
 * for the first and the last day with the days between marked, Cancel and Apply. One month under a window of
 * 520 px, two from there on.
 *
 * Choosing: the first press sets the first day, the second the last one, in either order. The same day twice is a
 * period of one day. Apply is locked until there are both.
 * Limits: a day that cannot be chosen is still reached by the keys, and its name says why.
 * Keys, as in the ARIA date picker pattern: arrows by day and week, Home and End in the week, Page Up and Down by
 * month, with Shift by year, Enter or Space to choose, Escape to leave.
 * In a page from right to left the left and right arrows change places, as the days do.
 * A day that is no 'YYYY-MM-DD', and a period or preset that ends before it starts, throw a RangeError. On a server only the button is drawn.
 */
export function dateRange(options: DateRangeOptions): Control<DateRangeOptions, DateRangeHandle>
