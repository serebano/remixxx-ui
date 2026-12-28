/**
 * React form of the review desk: the same options, with ReactNode as content. The rules at the top of react-shell.d.ts hold here too.
 * Undo is a bar inside the desk, so it needs no toaster.
 */
import type { JSX, ReactNode, Ref } from 'react'
import type { RootProps } from './react-shell.js'
import type { ReviewDeskHandle, ReviewDeskOptions } from './review.js'

export type ReviewDeskElement = HTMLElement & ReviewDeskHandle
export type ReviewDeskProps = ReviewDeskOptions<ReactNode> & RootProps & { ref?: Ref<ReviewDeskElement> }

export declare function ReviewDesk(props: ReviewDeskProps): JSX.Element
