/** Controlled React 19 forms. Keyboard and callback contracts match agent-field. */
import type { JSX, Ref } from 'react'
import type { SourceOptions, UsageOptions, FactRowOptions, MeterRowOptions, AttachmentChipOptions, AgentComposerOptions } from './agent-field.js'

type Props<T> = T & { ref?: Ref<HTMLElement> }
export type SourceButtonProps = Props<SourceOptions>
export type FactsLineProps = Props<SourceOptions>
export type UsageRingProps = Props<UsageOptions>
export type UsagePanelProps = Props<UsageOptions>
export type MeterRowProps = Props<MeterRowOptions>
export type FactRowProps = Props<FactRowOptions>
export type AttachmentChipProps = Props<AttachmentChipOptions>
export type AgentComposerProps = Props<AgentComposerOptions>

export declare function SourceButton(props: SourceButtonProps): JSX.Element
export declare function FactsLine(props: FactsLineProps): JSX.Element
export declare function UsageRing(props: UsageRingProps): JSX.Element
export declare function UsagePanel(props: UsagePanelProps): JSX.Element
export declare function MeterRow(props: MeterRowProps): JSX.Element
export declare function FactRow(props: FactRowProps): JSX.Element
export declare function AttachmentChip(props: AttachmentChipProps): JSX.Element
export declare function AgentComposer(props: AgentComposerProps): JSX.Element
