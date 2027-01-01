import type { Definition } from './core.js'
import type { Control, RootOptions } from './shell-types.js'
import type { ClusterLayout } from './cluster-canvas.js'
import type { IconName } from './icons.js'

type Item = { id: string, label: string }
type Card = { label: string, summary?: string, icon?: IconName, description?: string,
  facts?: readonly (readonly [string, string])[], fields?: readonly RoutingField[] }
export type RoutingField = Item & (
  | { type: 'threshold', value: number, min: number, max: number, unit?: string }
  | { type: 'choice', value: string, options: readonly Item[] }
  | { type: 'toggle', value: boolean }
  | { type: 'phrases', value: readonly string[] })
export type RoutingLine = Item & Card & { to: string | null, keep?: boolean, fallback?: readonly string[] | null }
export type RoutingDestination = Item & Card & {
  /** Required for each gated destination. Only the host can grant permission. */
  permission?: { allowed: boolean, warning: string }
  usage?: { percent: number, label: string, tone?: 'near' | 'almost' }
}
export type RoutingPreset = Item & {
  ready?: boolean, description?: string, changed?: boolean, usedIn?: readonly string[]
  preview?: {
    changes: readonly string[], highlight?: readonly string[], warning?: string
    /** Proposed rows and order. Permissions always come from the live destination groups. */
    routes?: Partial<Pick<RoutingState, 'kinds' | 'difficulty' | 'rules' | 'fallback' | 'criteria' | 'thresholds'>>
  }
}
export type RoutingNode = 'message' | 'reading' | 'kinds' | 'difficulty' | 'rules' | 'criteria' | 'destinations' | 'fallback' | 'answer'
export interface RoutingTrial {
  /** Change id for a new playback. All decisions, including failed attempts, come from the host. */
  id: string
  score?: number
  status: string
  marks?: readonly { id: string, text: string, tone?: 'on' | 'say' | 'ok' | 'skip' | 'none', order?: number }[]
  steps: readonly {
    line?: string, title: string, answer: string, detail?: string, warning?: string
    attempts: readonly { destination: string, outcome: 'answered' | 'skipped' | 'blocked', reason: string }[]
    /** Explicit result. null means there was no answer. */
    winner: string | null
  }[]
}
export interface RoutingState {
  /** Row IDs are unique across the graph, distinct from node names. */
  cards: Record<RoutingNode, Card>
  /** Optional host confirmation. Return this and select "allowLine" for a pending assignment. */
  pendingLine?: { id: string, to: string, title: string, accept: string, cancel: string }
  message?: string
  kinds: readonly RoutingLine[]
  difficulty: readonly RoutingLine[]
  thresholds: readonly (RoutingField & { type: 'threshold' })[]
  rules: readonly RoutingLine[]
  criteria: readonly (Item & Card & { enabled: boolean, fixed?: boolean })[]
  groups: readonly { label: string, warning?: string, destinations: readonly RoutingDestination[] }[]
  fallback: readonly string[]
  presets: readonly RoutingPreset[]
  preset: string
  counts: string
  defaultPreset: string
  projects: readonly (Item & { preset: string | null })[]
  project: string | null
  samples: readonly (Item & { text: string })[]
  whatIf: readonly (Item & { enabled: boolean })[]
  draft: string
  picture: boolean
  sample?: string
  canUndo?: boolean
  canRedo?: boolean
  status?: string
  trial?: RoutingTrial | null
}

export type RoutingChange =
  | { type: 'set-line', id: string, to: string | null }
  | { type: 'confirm-line', id: string, to: string }
  | { type: 'move-criterion', id: string, index: number }
  | { type: 'toggle', target: 'criterion' | 'permission' | 'keep' | 'what-if' | 'field', id: string, value: boolean }
  | { type: 'threshold', id: string, value: number }
  | { type: 'choice', id: string, value: string }
  | { type: 'phrases', id: string, value: string[] }
  | { type: 'rule', action: 'add', kind: string, difficulty: string | null, to: string }
  | { type: 'rule', action: 'remove', id: string }
  | { type: 'fallback', kind: string | null, order: string[] | null }
  | { type: 'preset', action: 'save' | 'revert' | 'delete' | 'open' | 'export' | 'import', id: string }
  | { type: 'preset', action: 'rename' | 'duplicate' | 'saveAs', id: string, name: string }
  | { type: 'preset', action: 'use', id: string | null, project: string | null }
  | { type: 'project', id: string | null }
  | { type: 'draft', text: string }
  | { type: 'picture', value: boolean }
  | { type: 'try', text: string, sample?: string }
  | { type: 'undo' | 'redo' | 'reset' }

export type RoutingLabels = Partial<Record<
  | 'preset' | 'more' | 'counts' | 'changed' | 'save' | 'saveAs' | 'revert'
  | 'rename' | 'duplicate' | 'delete' | 'usedIn' | 'export' | 'import' | 'ready'
  | 'own' | 'name' | 'preview' | 'open' | 'use' | 'everywhere' | 'inherit'
  | 'cancel' | 'close' | 'undo' | 'redo' | 'reset' | 'help' | 'keys'
  | 'tools' | 'canvas' | 'list' | 'arrange' | 'fit' | 'in' | 'out'
  | 'fullScreen' | 'exitFullScreen'
  | 'zoom' | 'noLine' | 'first' | 'answers' | 'cannot' | 'next' | 'none'
  | 'allow' | 'off' | 'always' | 'keep' | 'add' | 'remove' | 'moveUp'
  | 'moveDown' | 'addRule' | 'any' | 'destination' | 'custom' | 'phrases' | 'project'
  | 'noProject' | 'picture' | 'whatIf' | 'try' | 'input' | 'waiting' | 'trial'
  | 'nextMessage', string>>
export interface RoutingCanvasOptions extends RootOptions {
  label: string
  labels?: RoutingLabels
  /** Reports entry into and exit from the in-page full screen view, including cleanup. */
  onFullScreen?: (fullScreen: boolean) => void
  state: RoutingState
  onChange: (change: RoutingChange) => void
  visible?: boolean
  layout?: ClusterLayout | null
  onLayout?: (layout: ClusterLayout) => void
  selected?: string | null
  onSelect?: (id: string | null) => void
}
/** A sized .rx2 host with ui.css then routing-canvas.css. Tab to all controls, Enter opens,
 * Escape closes and returns focus. Arrows navigate, Alt+Up/Down reorders, +/- zoom, 0 fits.
 * Outside fields, F toggles Full screen. Escape closes a menu first, then restores the prior view and focus.
 * Replace state on change. Call dispose() on removal. */
export function routingCanvas(options: RoutingCanvasOptions): Control<RoutingCanvasOptions>
export const definition: Definition<RoutingCanvasOptions>
