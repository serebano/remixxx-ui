/**
 * React form of the shell components: the same options with ReactNode as content.
 * A changed prop does what update() does in the DOM form. `ref` gives the element with the same handle.
 *
 * Rules of the React form:
 * - Render functions. renderPane, renderPanel and renderRow run on every render of the component, for
 *   mounted panes, tabs that were selected and rows in view only. 'Called once' in the option comments
 *   is the DOM form. Their results are keyed by ID, so React updates them in place and they are mounted
 *   once. A new function, handler, labels object or array on every render costs nothing by itself.
 * - State in the instance. Loaded branches, messages added through the handle, scroll position and the handle object are created once, not in an effect.
 *   React may tear effects down and set them up again on the same instance (StrictMode, a hidden
 *   Activity). Tear-down only detaches listeners and observers, and nothing is lost.
 * - Hiding. Panels of unselected tabs and collapsed panes are hidden with CSS, never with Activity, so
 *   `ref` stays set and handles keep working while hidden.
 * - Server. Server output and the first client render depend on props only, never on window, media
 *   queries or a measured size. Element IDs come from useId. The virtual list renders
 *   `initialRows` rows.
 *   onResize and onLoad are called in the browser only.
 */
import type { JSX, ReactNode, Ref } from 'react'
import type { WizardOptions } from './wizard.js'
export { paneReflow, type PaneReflow, type PaneReflowOptions } from './pane-group.js'
import type { PaneGroupOptions } from './pane-group.js'
import type { TabStripOptions } from './tab-strip.js'
import type { MenuOptions } from './menu.js'
import type { ThreadOptions, ThreadHandle } from './thread.js'
import type { VirtualListOptions, VirtualListHandle } from './virtual-list.js'
import type { ColumnListHandle, ColumnListOptions, VirtualColumnListOptions } from './column-list.js'
import type { LogListOptions, LogListHandle } from './log-list.js'
import type { TreeOptions, TreeHandle } from './tree.js'
import type { DiffOptions, DiffHandle } from './diff.js'
import type { MarkdownViewOptions } from './markdown-view.js'
import type { ResourceCardOptions } from './resource-card.js'
import type { CodeEditorOptions, CodeEditorHandle } from './code-editor.js'
import type { CodeViewOptions, CodeViewHandle } from './code-view.js'
import type { TerminalOptions, TerminalHandle } from './terminal.js'

/** On the root element of every component. */
export interface RootProps {
  id?: string
  className?: string
}

/** What `ref` gives: the root element with the handle's methods, as in the DOM form without update and dispose. */
export type ThreadElement = HTMLElement & ThreadHandle<ReactNode>
export type VirtualListElement = HTMLElement & VirtualListHandle
export type ColumnListElement = HTMLElement & ColumnListHandle
export type LogListElement = HTMLElement & LogListHandle
export type TreeElement = HTMLElement & TreeHandle
export type CodeEditorElement = HTMLElement & CodeEditorHandle
export type CodeViewElement = HTMLElement & CodeViewHandle
export type TerminalElement = HTMLElement & TerminalHandle

type Props<Options, Element = HTMLElement> = Options & RootProps & { ref?: Ref<Element> }

export type WizardProps = Props<WizardOptions<ReactNode>>
export type PaneGroupProps = Props<PaneGroupOptions<ReactNode>>
export type TabStripProps = Props<TabStripOptions<ReactNode>>
export type MenuProps = Props<MenuOptions>
export type ThreadProps = Props<ThreadOptions<ReactNode>, ThreadElement>
export type VirtualListProps = Props<VirtualListOptions<ReactNode>, VirtualListElement>
export type ColumnListProps = Props<ColumnListOptions<ReactNode>, ColumnListElement>
export type VirtualColumnListProps = Props<VirtualColumnListOptions<ReactNode>, ColumnListElement>
export type LogListProps = Props<LogListOptions, LogListElement>
export type TreeProps = Props<TreeOptions, TreeElement>
export type DiffElement = HTMLElement & DiffHandle
export type DiffProps = Props<DiffOptions, DiffElement>
export type MarkdownViewProps = Props<MarkdownViewOptions>
export type ResourceCardProps = Props<ResourceCardOptions<ReactNode>>
export type CodeEditorProps = Props<CodeEditorOptions, CodeEditorElement>
export type CodeViewProps = Props<CodeViewOptions, CodeViewElement>
export type TerminalProps = Props<TerminalOptions, TerminalElement>

export declare function Wizard(props: WizardProps): JSX.Element
export declare function PaneGroup(props: PaneGroupProps): JSX.Element
/** Dragging or cancelling leaves selection to the host. A click on a draggable tab selects on release. */
export declare function TabStrip(props: TabStripProps): JSX.Element
export declare function Menu(props: MenuProps): JSX.Element
export declare function Thread(props: ThreadProps): JSX.Element
export declare function VirtualList(props: VirtualListProps): JSX.Element
export declare function Tree(props: TreeProps): JSX.Element
export declare function Diff(props: DiffProps): JSX.Element
export declare function MarkdownView(props: MarkdownViewProps): JSX.Element
export declare function ResourceCard(props: ResourceCardProps): JSX.Element
export declare function CodeEditor(props: CodeEditorProps): JSX.Element
export declare function CodeView(props: CodeViewProps): JSX.Element

import type { SearchPickerOptions, SearchPickerHandle } from './search-picker.js'
export type SearchPickerElement = HTMLElement & SearchPickerHandle
export type SearchPickerProps = Props<SearchPickerOptions, SearchPickerElement>
/** A field that filters, the rows found and commands under them: the content of a pop-up that chooses among many. */
export declare function SearchPicker(props: SearchPickerProps): JSX.Element

import type { NavEmptyProps, NavMoreProps } from './nav.js'
/** Words in place of rows of a sidebar list. */
export function NavEmpty(props: NavEmptyProps): JSX.Element
/** The text button after a shortened sidebar list. */
export function NavMore(props: Omit<NavMoreProps, 'onPress'> & { onPress?: (event: unknown) => void }): JSX.Element
import type { DuoIconOptions } from './duo-icon.js'
/** A sign whose second colour is its meaning: the bars of a split diff, the dot on the sidebar. */
export function DuoIcon(props: DuoIconOptions & { ref?: Ref<SVGSVGElement> }): JSX.Element
import type { ProgressButtonProps } from './progress-button.js'
/** A round button that shows how far a background task is. */
export function ProgressButton(props: Omit<ProgressButtonProps, 'onPress'> & { onPress?: (event: unknown) => void }): JSX.Element
import type { ProfileHeadProps } from './profile-head.js'
/** The head of a conversation or of a profile: a picture with the name under it, as one button. */
export function ProfileHead(props: Omit<ProfileHeadProps<ReactNode>, 'onPress'> & { onPress?: (event: unknown) => void }): JSX.Element
import type { AvatarOptions } from './avatar.js'
export type AvatarProps = Props<AvatarOptions<ReactNode>, HTMLSpanElement>
/** A picture, or initials on a disc whose colour comes from a key. */
export declare function Avatar(props: AvatarProps): JSX.Element
import type { BrandMarkOptions } from './brand-mark.js'
export type BrandMarkProps = Props<BrandMarkOptions, HTMLSpanElement>
/** A non-interactive square for a logo. Supply a label when the mark stands alone. */
export declare function BrandMark(props: BrandMarkProps): JSX.Element
import type { MarkOptions } from './mark.js'
export type MarkProps = Props<MarkOptions, HTMLSpanElement>
/** Three layers form one x. Supply a label when the mark stands alone. */
export declare function Mark(props: MarkProps): JSX.Element
export declare function ColumnList(props: ColumnListProps): JSX.Element
export declare function VirtualColumnList(props: VirtualColumnListProps): JSX.Element
export declare function LogList(props: LogListProps): JSX.Element
export declare function Terminal(props: TerminalProps): JSX.Element

import type { AnchorCardOptions, PinOptions, PreviewFrameHandle, PreviewFrameOptions } from './preview.js'
export type PreviewFrameElement = HTMLElement & PreviewFrameHandle
export type PreviewFrameProps = Props<PreviewFrameOptions<ReactNode>, PreviewFrameElement>
export type PinProps = Props<PinOptions>
export type AnchorCardProps = Props<AnchorCardOptions<ReactNode>>
/** The box of a running page: toolbar, the page at its scale with its caption, pins and a card over it. */
export declare function PreviewFrame(props: PreviewFrameProps): JSX.Element
/** A number in a circle: ready, sent, or its element is gone. A button with onPress. */
export declare function Pin(props: PinProps): JSX.Element
/** A small card that stays beside a rectangle and inside its container. */
export declare function AnchorCard(props: AnchorCardProps): JSX.Element
import type { SegmentBarOptions } from './segment-bar.js'
export type SegmentBarProps<Value = string> = Props<SegmentBarOptions<Value>>
/** One choice among a few: words, icons alone, or words with a sign and a count. */
export declare function SegmentBar<const Value = string>(props: SegmentBarProps<Value>): JSX.Element
import type { ShadePickerOptions } from './shade-picker.js'
export type ShadePickerProps = Props<ShadePickerOptions>
/** The React form of shadePicker. */
export declare function ShadePicker(props: ShadePickerProps): JSX.Element
import type { SymbolPickerOptions } from './symbol-picker.js'
export type SymbolPickerProps = Props<SymbolPickerOptions>
/** The mark of a thing: its kind, a search, its colour and the symbol itself. */
export declare function SymbolPicker(props: SymbolPickerProps): JSX.Element
import type { PromptChipsHandle, PromptChipsOptions } from './prompt-chips.js'
export type PromptChipsElement = HTMLElement & PromptChipsHandle
export type PromptChipsProps = Props<PromptChipsOptions, PromptChipsElement>
/** What goes with the next message, as chips in the message field: each with a body to press and its own cross. */
export declare function PromptChips(props: PromptChipsProps): JSX.Element
