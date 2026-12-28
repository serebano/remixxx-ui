/** Two small rows of a sidebar list, each one definition on core.js. The React forms are NavEmpty and NavMore in react-shell. */
import type { Definition } from './core.js'
export interface NavEmptyProps { text: string; id?: string; className?: string }
export interface NavMoreProps { label?: string; onPress?: (event: Event) => void; expanded?: boolean; disabled?: boolean; id?: string; className?: string }
export const emptyDefinition: Definition<NavEmptyProps>
export const moreDefinition: Definition<NavMoreProps>
/** Words in place of rows, such as "No chats". */
export function navEmpty(text: string): HTMLDivElement
/** The text button after a shortened list. Default label "Show more". */
export function navMore(label?: string, onPress?: (event: Event) => void, options?: Omit<NavMoreProps, 'label' | 'onPress'>): HTMLButtonElement
