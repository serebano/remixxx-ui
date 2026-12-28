import type { ChangeHandler, Control, IconName, Point, RootOptions } from './shell-types.js'

export interface TreeNode {
  id: string
  label: string
  /** Without it a file shows a coloured mark for the end of its name, for example '.json', and a branch only its arrow. */
  glyph?: IconName
  /** A second line under the label, for example a path. */
  hint?: string
  /** At the end of the row, for example a size or a count. */
  meta?: string
  /** The node changed: its name and `meta` take the colour of the change, and a box with its sign ends the row. */
  change?: 'added' | 'deleted' | 'modified'
  /** Present: the node is a branch. `true` means its children are not loaded yet: see onLoad. */
  children?: readonly TreeNode[] | true
}

export interface TreeLabels {
  /** Spoken while the children of a branch load. */
  loading: string
  /** Button on a branch whose children failed to load. */
  retry: string
  /** Name of a row's menu button, built from the row's label. Needed with onMenu. */
  menu?: (node: string) => string
  /** Spoken after the name of a changed node. */
  added?: string
  deleted?: string
  modified?: string
}

export interface TreeOptions extends RootOptions {
  /** Accessible name of the tree. */
  label: string
  /** The top level. Children set through onLoad or setChildren are kept while their node keeps its ID and still has `children: true`. */
  items: readonly TreeNode[]
  /** IDs of the expanded branches. */
  expanded: readonly string[]
  onExpandedChange: ChangeHandler<readonly string[]>
  /** ID of the selected node. */
  selected?: string
  /**
   * Enter, Space or a click on a row. On a branch these also open or close it. Never called when only
   * focus moves, so holding an arrow key opens nothing.
   */
  onSelect?: ChangeHandler<string>
  labels: TreeLabels
  /**
   * The open branches above the first row in view stay at the top, over at most half of the tree. A press
   * on one goes to its row, and a press on its arrow closes it. @default true
   */
  pinned?: boolean
  /**
   * Loads the children of a branch. Called for every expanded branch whose children are not loaded
   * once it can be seen: at mount, after it is expanded, after setChildren(id, true) and for Retry.
   * The branch shows as loading until the promise settles. A rejection shows its message and Retry.
   * Needed when a node has `children: true`. The signal aborts when the branch is collapsed, hidden or removed. The result of an aborted call is
   * ignored, and a late answer never replaces the state of a newer call.
   */
  onLoad?: (id: string, signal: AbortSignal) => Promise<readonly TreeNode[]>
  /**
   * The user asked for the menu of a row. Each row then has a menu button. `anchor` is that button, the
   * row for the keyboard (Shift+F10), or the point of a right click. Pass it to menu as `anchor`.
   */
  onMenu?: (id: string, anchor: Element | Point) => void
}

export interface TreeHandle {
  /**
   * For changes the host learns about by itself, such as a file watcher or a Reload button. An array
   * replaces the children of a branch. `true` drops them and marks the branch as not loaded, which
   * calls onLoad again if it is expanded.
   */
  setChildren(id: string, children: readonly TreeNode[] | true): void
}

/**
 * Only the rows of expanded branches exist, in a virtual list, so the tree needs a height from its
 * container. A name that is too long loses its middle and keeps its end. Styles: tree.css and
 * virtual-list.css. The older treeView in surfaces.d.ts stays as it is.
 *
 * Roles tree and treeitem, with aria-level, aria-setsize and aria-posinset for each row and
 * aria-expanded on branches only. One Tab stop. Up and Down move focus, Right opens a branch or goes to
 * its first child, Left closes it or goes to its parent, Home, End and typing move focus. When the
 * focused row goes away because a parent closes, focus moves to that parent. A loading branch has
 * aria-busy, and its error is announced once.
 */
export function tree(options: TreeOptions): Control<TreeOptions, TreeHandle>
