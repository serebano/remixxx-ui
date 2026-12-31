import type { Control, RootOptions } from './shell-types.js'
import type { TypedAction } from './action-bar.js'

export interface Route {
  id: string
  /** The name of the route: 'settings'. */
  title: string
  /** A quiet line under it: 'Engine'. */
  detail?: string
  /** How much goes this way, in words, at the end of the row: '4 calls'. */
  amount?: string
  /** The same as a number: the curve of the largest route is 17 wide, the others narrower by the square root of their share. @default 0 */
  weight?: number
  /** What comes out, in the box at the far end: '0.03 s median'. */
  value: string
  /** The colour of the curve and of the row's line: a meter colour of the palette or any CSS colour. @default by place: ram, gpu, cpu, orange */
  tint?: 'ram' | 'gpu' | 'cpu' | 'orange' | (string & {})
  /** Accessible name. @default the words of the row */
  name?: string
  /** The typed action of a press, as 'overview.route'. Set as data-action and handed to onSelect. */
  action?: TypedAction['action']
  args?: TypedAction['args']
}

export interface RouteFlowOptions extends RootOptions {
  /** The accessible name of the part: 'Task routing'. */
  label: string
  /** The box all routes start from. */
  source: { title: string, detail?: string }
  /** The rows, in order. The host cuts a long list and offers the rest itself. */
  routes: readonly Route[]
  /** A route was pressed: show what is behind it. */
  onSelect?: (id: string, typed?: TypedAction) => void
  /**
   * true while work really arrives. Only then the dashes run, and only for a few seconds after each arrival: without it, as at
   * rest, they stand still and the part costs nothing. @default false
   */
  active?: boolean
  /** Something new arrived: any value that changes with each arrival, as a count of calls or the time of the last one. Without it a changed amount or value of a route counts as an arrival. */
  pulse?: number | string
  /** How long the dashes run after an arrival, in milliseconds. @default 6000 */
  rest?: number
  /** The dashes stand still whatever else is said. @default false */
  still?: boolean
}

/**
 * Where the work of one source goes: a box for the source, a curve to each route as wide as its share, and a row
 * per route with its name, its amount and what comes out.
 *
 * Seen: the source box is 150 wide; curves take 100; a row is 54 high, rows are 12 apart. Each row has the line of
 * its colour and a value box of 148 with a chevron. Dashes run along the curves. The part keeps a width of 605 and
 * scrolls sideways in a narrower place.
 * Spoken: a group named by `label`; each row is a button. The curves are decoration and are silent.
 * Motion: the dashes stand still by default. They run only with `active`, for a few seconds after each arrival, while the part is in
 * view and the page is not hidden; never under prefers-reduced-motion.
 */
export function routeFlow(options: RouteFlowOptions): Control<RouteFlowOptions>
