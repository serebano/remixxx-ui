import type { Definition } from './core.js'
import type { Control, DomContent, RootOptions } from './shell-types.js'
import type { IconName } from './icons.js'

type SymbolName = IconName | 'mini' | 'question'
type Value = string | number | null
type Point = { x: number, y: number }
type Tone = 'ok' | 'warn' | 'danger' | 'off' | 'plan'
type Line = 'copy' | 'behind' | 'down' | 'outside' | 'planned' | 'leaving' | 'work' | 'idle'
type Dot = 'same' | 'new' | 'gone'

export interface ClusterLayout {
  version: 1
  nodes: Record<string, Point>
  view?: Point & { k: number }
}

export interface ClusterAction {
  id: string
  label: string
  icon?: SymbolName
  main?: boolean
  danger?: boolean
  disabled?: boolean
  reason?: string
}

export interface ClusterDetails {
  title?: string
  text?: string
  facts?: readonly (readonly [label: string, value: Value, tone?: 'no' | 'wait'])[]
  groups?: readonly { title: string, rows: readonly (readonly [label: string, value: Value, note?: string])[] }[]
  legend?: readonly (readonly [kind: Line, description: string])[]
  actions?: readonly ClusterAction[]
  note?: string
}

export interface ClusterPart {
  /** Stable, nonempty and unique across the canvas, including nested parts and links. */
  id: string
  label: string | null
  value?: Value
  icon?: SymbolName
  tone?: Tone
  details?: ClusterDetails
}

/** A box of the canvas in world units, as the lines see it. */
export interface ClusterBox { x: number, y: number, width: number, height: number }
/** One line as a cubic curve in world units: from `p0` to `p1`, bent by `c0` and `c1`. The arrow points along the end of the curve. */
export interface ClusterRoute { p0: readonly [x: number, y: number], p1: readonly [x: number, y: number], c0: readonly [x: number, y: number], c1: readonly [x: number, y: number] }

export interface ClusterNode<Content = DomContent> extends ClusterPart {
  /** The host's own content under the rest of the card: a small chart, a meter, a line of text. The card grows with it. In React pass ClusterNode<ReactNode>. */
  content?: Content
  state?: string | null
  style?: 'leader' | 'worker' | 'off' | 'stranger' | 'joining' | 'leaving'
  badge?: { label: string, icon?: SymbolName }
  services?: readonly ClusterPart[]
  summary?: ClusterPart
  satellites?: readonly ClusterPart[]
  /** A dashed placeholder with its own details and actions. */
  slot?: boolean
}

export interface ClusterLink extends ClusterPart {
  from: string
  to: string
  kind?: Line
  highlightFor?: readonly string[]
  /** One pass on a false to true change. Supply true only for a real transfer. */
  moving?: boolean
}

export interface ClusterPlan {
  title: string
  text: string
  warning?: string
  before?: readonly Dot[]
  after?: readonly Dot[]
  target?: string
  actions: readonly ClusterAction[]
}

export interface ClusterCanvasOptions<Content = DomContent> extends RootOptions {
  /** Accessible name of the view. */
  label: string
  nodes: readonly ClusterNode<Content>[] | null
  labels?: Partial<Record<'fullScreen' | 'exitFullScreen' | 'fit' | 'arrange' | 'canvas' | 'list' | 'zoom' | 'in' | 'out' | 'keys' | 'legend', string>>
  /** What the lines mean, always shown at the foot of the canvas, also in the list view. `labels.legend` names the group. */
  legend?: readonly (readonly [kind: Line, description: string])[]
  /**
   * The host's route of a line or flow, called on every draw with the boxes of all parts by id. Return nothing to keep the
   * route of the canvas. A route with a value that is not a finite number is not used. Keep it pure and fast.
   */
  edgeRoute?: (edge: ClusterLink, boxes: ReadonlyMap<string, ClusterBox>) => ClusterRoute | null | undefined
  /** Reports entry into and exit from the in-page full screen view, including cleanup. */
  onFullScreen?: (fullScreen: boolean) => void
  /** Node placed above the others. Defaults to the first. */
  anchor?: string
  links?: readonly ClusterLink[]
  /** Additional directed paths shown only for the given selections. */
  flows?: readonly (ClusterLink & { showFor: readonly string[] })[]
  status?: ClusterPart
  secondary?: ClusterPart
  help?: ClusterPart
  tools?: readonly ClusterAction[]
  plan?: ClusterPlan | null
  empty?: string
  /** Short live feedback from the host. */
  message?: string
  /** Also set false for an inactive view in a visible document. */
  visible?: boolean
  /** Omit for internal selection. Pass null to control an initially closed view. */
  selected?: string | null
  onSelect?: (id: string | null) => void
  /** Tools and plan actions have a null part. No actions are enabled without this callback. */
  onAction?: (action: string, part: string | null) => void
  /** Initial or replacement layout. World positions are keyed by node id. */
  layout?: ClusterLayout | null
  /** After placement, pan, zoom, fit or arrange. Arrange clears all manual positions. */
  onLayout?: (layout: ClusterLayout) => void
}

/**
 * Load cluster-canvas.css after ui.css inside a sized .rx2 host. Tab to the view controls
 * or nodes. Arrows navigate, Alt+arrows move, Enter opens, Escape closes and restores focus.
 * Arrows on the ground pan, +/- zoom and 0 fits. List view starts below 600 CSS pixels.
 * Outside fields, F toggles Full screen. Escape closes details first, then restores the prior view and focus.
 * The host supplies all content and handles permissions, data updates and persistence.
 * Call dispose() before removing the view.
 */
export function clusterCanvas(options: ClusterCanvasOptions): Control<ClusterCanvasOptions>
export const definition: Definition<ClusterCanvasOptions<any>>
