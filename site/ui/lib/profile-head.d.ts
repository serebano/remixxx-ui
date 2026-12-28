/** The head of a conversation with one party, or of that party's profile. One definition on core.js; the React form is ProfileHead in react-shell. */
import type { Definition } from './core.js'
export interface ProfileHeadProps<Content = Node | string> {
  /** Shown under the picture. */
  name: string
  /** The host's own picture, 56 by 56 and cut to a disc. Without one the first letter of the name stands there. */
  picture?: Content
  /** The accessible name when the visible name does not say what a press does, such as "Open the profile of Ada". */
  label?: string
  /** 'large': the head of the profile itself, with the name as a title and no arrow. @default a small name on a pill, with an arrow */
  size?: 'large'
  /** Given: the button opens and closes something, such as the profile beside the conversation, and this is its state. */
  expanded?: boolean
  onPress?: (event: Event) => void
  disabled?: boolean
  id?: string
  className?: string
}
export const definition: Definition<ProfileHeadProps<any>>
export function profileHead(name: string, options?: Omit<ProfileHeadProps, 'name'>): HTMLButtonElement
