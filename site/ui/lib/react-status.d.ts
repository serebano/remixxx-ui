/**
 * React form of the status block, progress, log block, step list, action bar, spinner, fact list and code check:
 * the same options, with ReactNode as content. The rules at the top of react-shell.d.ts hold here too.
 * A component with a handle gives it on the element of `ref`. On the server a log renders closed, or
 * open with its last 200 lines.
 */
import type { JSX, ReactNode, Ref } from 'react'
import type { RootProps } from './react-shell.js'
import type { ActionBarOptions } from './action-bar.js'
import type { CodeCheckOptions } from './code-check.js'
import type { CommandLineOptions } from './command-line.js'
import type { MetricTilesOptions } from './metric-tiles.js'
import type { InsightCardOptions } from './insight-card.js'
import type { RouteFlowOptions } from './route-flow.js'
import type { NoticeStripOptions } from './notice-strip.js'
import type { CheckListOptions, ChoiceCardsOptions, WelcomeActionsOptions, WelcomeLayoutOptions } from './welcome.js'
import type { ActionCardOptions } from './action-card.js'
import type { ShareSliderOptions } from './share-slider.js'
import type { ResourceCardsOptions } from './resource-cards.js'
import type { PickListOptions } from './pick-list.js'
import type { LinkLinesOptions } from './link-lines.js'
import type { MachinePanelOptions } from './machine-panel.js'
import type { SizeStepsOptions } from './size-steps.js'
import type { ZoomControlOptions } from './zoom.js'
import type { CapacityCardsOptions } from './capacity-cards.js'
import type { AnnotationBarOptions, AnnotationButtonOptions, AnnotationEditorOptions, AnnotationGripOptions, AnnotationInspectorOptions, AnnotationReviewOptions } from './annotation.js'
import type { FactListOptions } from './fact-list.js'
import type { ListFootOptions } from './list-foot.js'
import type { LogBlockHandle, LogBlockOptions } from './log-block.js'
import type { MachineFooterOptions } from './machine-footer.js'
import type { ProgressOptions } from './progress.js'
import type { SearchButtonOptions } from './search-button.js'
import type { SpinnerOptions } from './spinner.js'
import type { StatusBlockHandle, StatusBlockOptions } from './status-block.js'
import type { StatusStripOptions } from './status-strip.js'
import type { StepListOptions } from './step-list.js'

type Props<Options, Element = HTMLElement> = Options & RootProps & { ref?: Ref<Element> }

export type StatusBlockElement = HTMLElement & StatusBlockHandle
export type LogBlockElement = HTMLElement & LogBlockHandle
export type StatusBlockProps = Props<StatusBlockOptions<ReactNode>, StatusBlockElement>
export type ProgressProps = Props<ProgressOptions>
export type LogBlockProps = Props<LogBlockOptions, LogBlockElement>
export type StepListProps = Props<StepListOptions<ReactNode>, HTMLOListElement>
export type ActionBarProps = Props<ActionBarOptions>
export type SpinnerProps = Props<SpinnerOptions>
export type FactListProps = Props<FactListOptions<ReactNode>>
export type ListFootProps = Props<ListFootOptions>
export type CommandLineProps = Props<CommandLineOptions>
export type StatusStripProps = Props<StatusStripOptions>
export type SearchButtonProps = Props<SearchButtonOptions, HTMLButtonElement>
export type MachineFooterProps = Props<MachineFooterOptions>
export type MetricTilesProps = Props<MetricTilesOptions<ReactNode>>
export type InsightCardProps = Props<InsightCardOptions<ReactNode>>
export type RouteFlowProps = Props<RouteFlowOptions>
export type NoticeStripProps = Props<NoticeStripOptions>
export type WelcomeLayoutProps = Props<WelcomeLayoutOptions<ReactNode>>
export type ActionCardProps = Props<ActionCardOptions>
export type ShareSliderProps = Props<ShareSliderOptions>
export type ResourceCardsProps = Props<ResourceCardsOptions>
export type CapacityCardsProps = Props<CapacityCardsOptions>
export declare function CapacityCards(props: CapacityCardsProps): JSX.Element
export type LinkLinesProps = Props<LinkLinesOptions<ReactNode>>
export declare function LinkLines(props: LinkLinesProps): JSX.Element
export type MachinePanelProps = Props<MachinePanelOptions>
export declare function MachinePanel(props: MachinePanelProps): JSX.Element
export type SizeStepsProps<Value = string> = Props<SizeStepsOptions<Value>>
export declare function SizeSteps<Value = string>(props: SizeStepsProps<Value>): JSX.Element
export { zoomNext, zoomState, zoomStep, zoomSteps } from './zoom.js'
export type { ZoomChange, ZoomState, ZoomStateOptions } from './zoom.js'
export type ZoomControlProps = Props<ZoomControlOptions>
/** The size of the interface with a button at each side. The state and the keys are zoomState of '@remixxx/ui/zoom'. */
export declare function ZoomControl(props: ZoomControlProps): JSX.Element
export type PickListProps = Props<PickListOptions>
export declare function PickList(props: PickListProps): JSX.Element
export type AnnotationBarProps = Props<AnnotationBarOptions<ReactNode>>
export type AnnotationButtonProps = Props<AnnotationButtonOptions>
export type AnnotationEditorProps = Props<AnnotationEditorOptions<ReactNode>>
export type AnnotationReviewProps = Props<AnnotationReviewOptions>
export type AnnotationGripProps = Props<AnnotationGripOptions>
export type AnnotationInspectorProps = Props<AnnotationInspectorOptions<ReactNode>>
export type CodeCheckProps = Props<CodeCheckOptions<ReactNode>>

export declare function StatusBlock(props: StatusBlockProps): JSX.Element
export declare function Progress(props: ProgressProps): JSX.Element
export declare function LogBlock(props: LogBlockProps): JSX.Element
export declare function StepList(props: StepListProps): JSX.Element
export declare function ActionBar(props: ActionBarProps): JSX.Element
export declare function Spinner(props: SpinnerProps): JSX.Element
export declare function FactList(props: FactListProps): JSX.Element
export declare function ListFoot(props: ListFootProps): JSX.Element
export declare function CodeCheck(props: CodeCheckProps): JSX.Element
export declare function AnnotationBar(props: AnnotationBarProps): JSX.Element
export declare function AnnotationButton(props: AnnotationButtonProps): JSX.Element
export declare function AnnotationEditor(props: AnnotationEditorProps): JSX.Element
export declare function AnnotationReview(props: AnnotationReviewProps): JSX.Element
export declare function AnnotationGrip(props: AnnotationGripProps): JSX.Element
export declare function AnnotationInspector(props: AnnotationInspectorProps): JSX.Element
export declare function ResourceCards(props: ResourceCardsProps): JSX.Element
export declare function ShareSlider(props: ShareSliderProps): JSX.Element
export declare function ActionCard(props: ActionCardProps): JSX.Element
export declare function WelcomeLayout(props: WelcomeLayoutProps): JSX.Element
export type CheckListProps = Props<CheckListOptions<ReactNode>, HTMLUListElement>
export type ChoiceCardsProps = Props<ChoiceCardsOptions>
export type WelcomeActionsProps = Props<WelcomeActionsOptions>
export declare function CheckList(props: CheckListProps): JSX.Element
export declare function ChoiceCards(props: ChoiceCardsProps): JSX.Element
export declare function WelcomeActions(props: WelcomeActionsProps): JSX.Element
export declare function NoticeStrip(props: NoticeStripProps): JSX.Element
export declare function RouteFlow(props: RouteFlowProps): JSX.Element
export declare function InsightCard(props: InsightCardProps): JSX.Element
export declare function MetricTiles(props: MetricTilesProps): JSX.Element
export declare function CommandLine(props: CommandLineProps): JSX.Element
export declare function StatusStrip(props: StatusStripProps): JSX.Element
export declare function SearchButton(props: SearchButtonProps): JSX.Element
export declare function MachineFooter(props: MachineFooterProps): JSX.Element
