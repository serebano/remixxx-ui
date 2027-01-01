import type { Control, RootOptions } from './shell-types.js'

/** The four built-in routes or an agent program ID from the host. */
export type SourceId = 'auto' | 'mac' | 'hub' | 'api' | (string & {})
export type SourceState = 'ready' | 'signed_out' | 'missing' | 'too_old' | 'limit' | 'offline' | 'off' | 'unknown'
export type Permission = 'ask' | 'edit' | 'project'
export interface Model {
  id: string
  name: string
  version?: string | null
  detail?: string | null
  context?: number | null
  efforts?: readonly { id: string, name: string }[] | null
  default_effort?: string | null
  abilities?: Partial<Record<'pictures' | 'files' | 'tools' | 'thinking' | 'web', boolean | null>> | null
}
export interface UsageLimit {
  id: string
  name: string
  minutes?: number | null
  used_percent?: number | null
  /** Display time supplied by the host. */
  resets_at?: string | null
}
export interface Source {
  id: SourceId
  name: string
  provider?: string | null
  program?: { version?: string | null } | null
  state: SourceState
  message?: string | null
  models?: readonly Model[] | null
  model?: string | null
  effort?: string | null
  context?: { used?: number | null, size?: number | null } | null
  limits?: readonly UsageLimit[] | null
  plan?: string | null
  credits?: string | null
  permissions?: { value?: Permission | null, options?: readonly (Permission | { value: Permission })[] | null } | null
  /** Tokens per second and memory in GB. */
  run?: {
    speed?: number | null
    memory_used?: number | null
    memory_total?: number | null
    loaded?: boolean | null
    quantization?: string | null
    mac?: string | null
    busy?: number | null
    places?: number | null
    waiting?: number | null
  } | null
  spend?: {
    tokens_in?: number | null
    tokens_out?: number | null
    cost?: number | null
    currency?: string | null
    estimate?: boolean | null
  } | null
  read_at?: string | null
}
export interface SourceChoice {
  source: SourceId
  model?: string | null
  effort?: string | null
}
export interface SourceChange {
  source?: SourceId
  model?: string
  effort?: string
  permissions?: Permission
}
export interface SourceOptions extends RootOptions {
  sources: readonly Source[]
  chosen: SourceId
  answering?: SourceChoice | null
  next?: SourceChoice | null
  /** Optional decision supplied by the host while Auto is chosen. */
  auto?: SourceChoice & { mode: 'would' | 'chose' } | null
  /** Changed fields only. The host supplies the chat id, applies defaults and returns the new snapshot. */
  onChange: (change: SourceChange) => void
  onAction?: (action: 'sign_in' | 'setup', source: SourceId) => void
}
export interface UsageOptions extends RootOptions {
  source: Source
  note?: string
}
export interface FactRowOptions extends RootOptions {
  label: string
  value?: string | number | null
  /** Who did not report a missing value. */
  by?: string
}
export interface MeterRowOptions extends FactRowOptions {
  /** Percent used. Only the painted length is capped at 100. */
  value?: number | null
  detail?: string
  /** Occupancy such as memory or busy slots, without account limit warnings. */
  capacity?: boolean
  reset?: string | null
}
export interface Attachment {
  id: string
  name: string
  kind: 'file' | 'image'
  warning?: string | null
}
export interface AttachmentChipOptions extends RootOptions, Omit<Attachment, 'id'> {
  onRemove: () => void
}
export interface AgentComposerOptions extends SourceOptions {
  label?: string
  placeholder?: string
  value: string
  onInput: (text: string) => void
  onSend: (text: string) => void
  canSend?: boolean
  /** Replaces Send. Enter keeps the draft while an answer runs. */
  onStop?: (() => void) | null
  onAdd?: (kind: Attachment['kind']) => void
  attachments?: readonly Attachment[]
  onRemove?: (id: string) => void
}

/** Source menu. Enter, Space or vertical arrows open. Right reaches a row action, Left returns.
 * Arrow keys move through effort levels. Use commits a draft. Escape cancels and returns focus. */
export function sourceButton(options: SourceOptions): Control<SourceOptions>
/** About the model. Tab visits visible facts. Each opens its own menu or panel. Usage also reaches folded facts. */
export function factsLine(options: SourceOptions): Control<SourceOptions>
/** Show usage. Hover or keyboard focus gives a summary. Enter opens details, Escape returns focus. */
export function usageRing(options: UsageOptions): Control<UsageOptions>
export function usagePanel(options: UsageOptions): Control<UsageOptions>
export function factRow(options: FactRowOptions): Control<FactRowOptions>
export function meterRow(options: MeterRowOptions): Control<MeterRowOptions>
/** Remove followed by the attachment name. Delete and Backspace also request removal. */
export function attachmentChip(options: AttachmentChipOptions): Control<AttachmentChipOptions>
/** Message. Enter sends, Shift+Enter adds a line. Backspace on an empty draft focuses the last chip.
 * The host owns the draft and attachments, including after a send. */
export function agentComposer(options: AgentComposerOptions): Control<AgentComposerOptions>
