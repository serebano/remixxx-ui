import type { Definition } from './core.js'
import type { Control, DomContent, RootOptions } from './shell-types.js'


/** `Content` is an element of the page in the DOM form. In React, pass `ProviderRowOptions<ReactNode>`. */
export interface ProviderRowOptions<Content = DomContent> extends RootOptions {
  /** The mark of the agent or the provider, from the host: an SVG drawn in currentColor, 20 by 20. It is not spoken. */
  icon?: Content
  name: string
  /** A small tag beside the name: the plan, as 'Pro'. */
  tag?: string
  /** One more line under the name: the account or what it is. It is cut at the end of the row, with the whole text as its tooltip. */
  detail?: string
  /** The state, with a dot: grey, or the colour of its tone. */
  state?: { label: string, tone?: 'ok' | 'warning' | 'error' }
  /** Work under way. It stands where the state was: its words, a bar and one percentage. Without `value` the bar is empty and no number is written. */
  progress?: { label: string, /** From 0 to 1. */ value?: number }
  /** The one action of the row. Every row gives it the same width: `--ui-provider-action`, 96 by default. */
  action?: { label: string, /** Spoken name where the label alone does not say what it acts on: 'Sign out of Northwind Agent'. */ name?: string, onPress?: () => void, disabled?: boolean, /** @default 'outline' */ tone?: 'outline' | 'primary' | 'danger' }
  /** The rest of the actions: a menu button of the host, as `menu` of `@remixxx/ui/menu`. */
  menu?: Content
}

/**
 * An agent or a provider in one row of 56.
 *
 * Speech: the icon is silent; the name, the tag, the second line and the state are read in order. Work under way is a
 * progressbar with its words as its name. Nothing is said twice: the state and the work never stand together.
 * Layout: the name and the second line are cut at the end, never wrapped. The action has one width in every row.
 * Styles: ui.css and provider-row.css.
 */
export function providerRow(options: ProviderRowOptions): Control<ProviderRowOptions>

export interface ProviderListOptions<Content = DomContent> extends RootOptions {
  /** Accessible name of the list: 'Agents'. */
  label: string
  /** Rows are matched by their ID, so a row that changes keeps its element and its focus. */
  rows: readonly (ProviderRowOptions<Content> & { id: string })[]
}
/** Provider rows as a list, a line between them. */
/** For `react(definition, React)` of `@remixxx/ui/core`: the list. `rowDefinition` is one row. */
export const definition: Definition<ProviderListOptions<any>>
export const rowDefinition: Definition<ProviderRowOptions<any>>
export const listDefinition: Definition<ProviderListOptions<any>>
export function providerList(options: ProviderListOptions): Control<ProviderListOptions>
