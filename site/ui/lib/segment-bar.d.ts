import type { Control, IconName, RootOptions } from './shell-types.js'
import type { TypedAction } from './action-bar.js'

export interface SegmentItem<Value = string> {
  /** What the host gets when it is chosen: a width in points, the ID of a view. */
  value: Value
  /** The words of the segment. With `only` they are its name and its tooltip, and are not drawn. */
  label: string
  /** An icon before the words. */
  glyph?: IconName
  /** Icon alone. The label is then spoken and shown on hover: 'Phone, 390 px wide'. @default false */
  only?: boolean
  /** A number at the end of the segment, as how many errors a view holds. 0 is drawn; leave it out for none. */
  count?: number
  /** A sign before the count, or alone: the stop sign, the triangle or the check mark. Only the sign is coloured. */
  tone?: 'error' | 'warning' | 'done'
  /** The spoken name where the words alone do not say it: 'Console, 2 errors'. Without it the label and the count are read. */
  name?: string
  /** Kept in its place, skipped by the arrows, and a press does nothing. @default false */
  disabled?: boolean
  /** The typed action of the host that choosing it runs, set as data-action. */
  action?: TypedAction['action']
  /** Its arguments, set as data-args in JSON: { width: 390 }. */
  args?: TypedAction['args']
}

export interface SegmentBarOptions<Value = string> extends RootOptions {
  /** Accessible name of the group: 'Width of the page'. */
  label: string
  items: readonly SegmentItem<Value>[]
  /** The chosen value. The host owns it and sets it again in onChange. */
  value: Value
  /** Another segment was chosen. `typed` is there for an item with `action` or `args`. */
  onChange?: (value: Value, typed?: TypedAction) => void
  /** The whole bar is locked, as the widths of a preview that has no page. It keeps its Tab stop. @default false */
  disabled?: boolean
  /** Equal parts in a filled track, as wide as the place there is: two ways to do a thing, in a dialog or a form. For a few short labels. @default false */
  fill?: boolean
  /** A filled track as wide as its choices, for 2 to 5 ways to see the same view: 24h, 7d, 30d. Its radius is the radius of a choice plus the inset, computed. @default false */
  track?: boolean
  /** A floating pill of round places for icons alone (give each item `only`): the tools of a surface. @default false */
  pill?: boolean
}

/**
 * One choice among a few, in the look of `segmented`: words, icons alone, or words with a sign and a count.
 *
 * Speech: a group of radio buttons with the name `label`. Each segment says its name and whether it is
 * chosen, so the chosen value is spoken, also for icons. A count is part of the name; give `name` to say
 * what is counted.
 * Keys: one Tab stop, on the chosen segment. The arrows move the choice and wrap, Home and End go to the
 * ends. Left and right are swapped in right-to-left text.
 * Updates: segments are matched by their value, so a new count or a new sign keeps the element and its focus.
 * Styles: ui.css and segment-bar.css.
 */
export function segmentBar<const Value = string>(options: SegmentBarOptions<Value>): Control<SegmentBarOptions<Value>>
