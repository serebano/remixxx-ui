import type { ChangeHandler, Control, DomContent, DragItem, RootOptions } from './shell-types.js'

export interface Pane {
  kind: 'pane'
  id: string
  /** Folded away. The pane keeps its share in the parent's `sizes` and returns to it. @default false */
  collapsed?: boolean
}

export interface PaneSplit {
  kind: 'split'
  id: string
  /** 'x' places the children side by side, 'y' stacks them. Same meaning as in splitter. */
  axis: 'x' | 'y'
  /** Two or more. A binary layout { axis, ratio, a, b } is a split with two children. */
  children: readonly PaneLayout[]
  /** One share per child, from 0 to 1, adding up to 1. */
  sizes: readonly number[]
}

/** A tree: splits in both directions, nested to any depth. Plain data that the host saves as it is. */
export type PaneLayout = Pane | PaneSplit

export interface PaneReflowOptions {
  /** Available inline size in CSS pixels. An unmeasured or hidden group keeps its normal layout. */
  width: number
  /** Below this width, render the shared tab strip in compactPane. */
  compactBelow: number
  compactPane: string
  /** Opt in for a four-pane preset. At this width X(Y(a,b),Y(c,d)) becomes X(a,Y(c,X(d,b))). */
  wideAt?: number
}
export interface PaneReflow {
  mode: 'compact' | 'normal' | 'wide'
  layout: PaneLayout
  /** Map a resize back to the original tree. Stale shapes and compact updates leave the tree intact. */
  restore(next: PaneLayout): PaneLayout
}

/** Project an immutable layout for paneGroup. The host supplies tab order, selection and breakpoints. */
export function paneReflow(layout: PaneLayout, options: PaneReflowOptions): PaneReflow

/** Settings of a pane. They are not part of the saved layout, so an old layout never overrides a changed setting. */
export interface PaneLimits {
  /**
   * Smallest and largest size along the parent's axis, in CSS pixels. Give one number for both axes, or
   * one for each when a pane can stand in a row and in a column. @default 0 and no limit
   */
  min?: number | { x: number; y: number }
  max?: number
  /** The pane folds away when dragged under half of `min`, and with Enter on its separator. @default false */
  collapsible?: boolean
}

/** Settings of a split. */
export interface SplitRules {
  /**
   * Only for axis 'x': when the split is narrower than this many CSS pixels its children are shown
   * stacked. The layout does not change, and onLayoutChange still reports axis 'x'.
   */
  stackBelow?: number
  /** Shares a double click on a separator of this split returns to. @default equal shares */
  reset?: readonly number[]
}

export type PaneEdge = 'left' | 'right' | 'top' | 'bottom'

export interface PaneDrop {
  item: DragItem
  /** The pane under the pointer. */
  pane: string
  /** The edge the item is on: the outer quarter on that side of the pane, below its tab row. 'center' is the rest. In a corner the nearer edge wins. */
  edge: PaneEdge | 'center'
}

export interface PaneGroupLabels {
  /** Name of a separator, built from the name of the pane it resizes. */
  resize: (pane: string) => string
}

export interface PaneGroupOptions<Content> extends RootOptions {
  /** Accessible name of the group. */
  label: string
  layout: PaneLayout
  /** Name of a pane, for its region and its separator. Names stay out of the saved layout. */
  paneLabel: (pane: string) => string
  /**
   * What a pane shows, for example a tab strip. DOM form: called once for each pane ID. The content
   * stays mounted and keeps its state while the pane is moved, resized or collapsed. It is removed,
   * and disposed, when the ID leaves the layout.
   */
  renderPane: (pane: string) => Content
  /**
   * Content of the tabs in the tab strips inside this group, by tab ID. Those strips are created
   * without a renderPanel of their own and only place the content. It then belongs to the group, so a tab
   * that moves to another pane, also by a drop on an edge, keeps its page, terminal or draft. DOM form:
   * called once for each tab ID, when the tab is first selected. The content is removed, and disposed,
   * when its ID is a tab in no strip of the group after an update.
   */
  renderPanel?: (tab: string) => Content
  labels: PaneGroupLabels
  /** Read when a drag starts and when the group resizes. @default no limits */
  paneLimits?: (pane: string) => PaneLimits
  splitRules?: (split: string) => SplitRules
  /**
   * The user changed sizes, collapsed or restored a pane, or reset a split. Called once, at release or
   * after a key press, with the complete new layout to save. Never called while dragging.
   */
  onLayoutChange: ChangeHandler<PaneLayout>
  /** Kinds of dragged items the panes accept. Needs onDrop. @default none */
  accepts?: readonly string[]
  /**
   * Asked while an accepted item is over a pane, at most once for each pane and edge of a drag.
   * false shows 'not allowed' and the drop does nothing. For example at the largest number of panes.
   * @default every drop is allowed
   */
  canDrop?: (drop: PaneDrop) => boolean
  /**
   * An accepted item was dropped. The host answers with a new layout, for example a new pane on that
   * edge. Dragging is not the only way: the host offers the same result as a command, for example in
   * the tab's menu.
   */
  onDrop?: ChangeHandler<PaneDrop>
}

/**
 * Structure: all panes, separators and tab contents are direct children of the group. They keep their
 * DOM order and get their place from CSS, so a new layout never moves, remounts or reloads content.
 * A collapsed pane and a hidden tab are hidden with CSS and made inert. Because the DOM order can differ
 * from what is seen, F6 and Shift+F6 move between panes in visual order.
 *
 * Sizes: shares are applied as given. `min` and `max` are kept while both fit. A nested split has a minimum
 * too: along its own axis the sum of its children's minimums and the separators between them, across it
 * the largest of theirs. No separator can therefore push a pane at any depth below its minimum. A
 * collapsed pane counts as 0. When the group is too small for the minimums, the shares win. The size of the group comes from a ResizeObserver, and the
 * limits are not found by measuring panes.
 *
 * Dragging a separator: the group applies sizes itself, once per frame, and reads no layout. Only the
 * two sizes next to the separator change. Escape ends the drag, restores the sizes and does not call
 * onLayoutChange. A layout that arrives during a drag is applied at release, but a layout without one
 * of the two panes ends the drag at once. A double click resets the split.
 *
 * Separators: role separator, one for each pair of neighbours. Its pane is the collapsible neighbour,
 * or the one before it when both or neither can collapse. It is named by labels.resize and has
 * aria-controls, aria-valuenow, aria-valuemin and aria-valuemax for that pane. Arrow keys resize, Home
 * and End go to the limits, Enter collapses and restores.
 *
 * Drop: the marker of the target moves with transform only.
 */
export function paneGroup(options: PaneGroupOptions<DomContent>): Control<PaneGroupOptions<DomContent>>
