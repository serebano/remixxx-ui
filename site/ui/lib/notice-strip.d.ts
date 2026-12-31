import type { Control, RootOptions } from './shell-types.js'
import type { TypedAction } from './action-bar.js'

export interface NoticeStripPart {
  id: string
  /** What needs a look, in a few words: 'Autopilot does not answer'. */
  text: string
  /** 'busy' has a blue sign, 'warn' a yellow one and 'error' a red one; the words of a warning and of an error have the colour too. Without a tone there is no sign. */
  tone?: 'busy' | 'warn' | 'error'
  /** Accessible name where the words alone do not say what opens. */
  name?: string
  /** The typed action of a press, as 'navigation.open'. Set as data-action and handed to onOpen. */
  action?: TypedAction['action']
  args?: TypedAction['args']
  /** A press on this part, before onOpen of the strip. */
  onPress?: (event: MouseEvent) => void
}

export interface NoticeStripOptions extends RootOptions {
  /** The accessible name of the strip: 'Needs a look'. */
  label: string
  /** The parts, in order. With none the strip is hidden and takes no room. */
  parts: readonly NoticeStripPart[]
  /** A part was pressed: open what it is about. */
  onOpen?: (id: string, typed?: TypedAction) => void
}

/**
 * One line under the bar of a window for what needs a look. Each part is a small button with a sign in the colour of
 * its tone. While all is well the host gives no parts and the strip is not there. statusStrip is the line at the lower
 * edge that is always shown.
 *
 * Seen: as high as a control and two units, on the page colour with a hairline under it. Parts that do not fit are not shown.
 * Spoken: a group named by `label`; each part is a button. The tone is in the words the host gives, never the colour alone.
 */
export function noticeStrip(options: NoticeStripOptions): Control<NoticeStripOptions>
