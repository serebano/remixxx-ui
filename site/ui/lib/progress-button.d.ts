/** A round button that shows how far a background task is. One definition on core.js; the React form is ProgressButton in react-shell. */
import type { Definition } from './core.js'
export interface ProgressButtonProps {
  /** The accessible name and tooltip: the task and its state, such as "Downloading update, 80%". */
  label: string
  /** 0 to 1. Leave it out while the amount is unknown: the ring then turns. */
  value?: number
  onPress?: (event: Event) => void
  disabled?: boolean
  id?: string
  className?: string
}
export const definition: Definition<ProgressButtonProps>
export function progressButton(label: string, options?: Omit<ProgressButtonProps, 'label'>): HTMLButtonElement
