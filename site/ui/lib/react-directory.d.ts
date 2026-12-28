/**
 * React form of the directory page, the head of an entry, a section, the list of entries and the example prompts:
 * the same options, with ReactNode as content. The rules at the top of react-shell.d.ts hold here too.
 */
import type { JSX, ReactNode, Ref } from 'react'
import type { RootProps } from './react-shell.js'
import type { DirectoryHeadOptions, DirectoryListOptions, DirectoryPageOptions, DirectoryPromptsOptions, DirectorySectionOptions } from './directory.js'

type Props<Options, Element = HTMLElement> = Options & RootProps & { ref?: Ref<Element> }

export type DirectoryPageProps = Props<DirectoryPageOptions<ReactNode>>
export type DirectoryHeadProps = Props<DirectoryHeadOptions<ReactNode>>
export type DirectorySectionProps = Props<DirectorySectionOptions<ReactNode>>
export type DirectoryListProps = Props<DirectoryListOptions<ReactNode>, HTMLUListElement>
export type DirectoryPromptsProps = Props<DirectoryPromptsOptions<ReactNode>>

export declare function DirectoryPage(props: DirectoryPageProps): JSX.Element
export declare function DirectoryHead(props: DirectoryHeadProps): JSX.Element
export declare function DirectorySection(props: DirectorySectionProps): JSX.Element
export declare function DirectoryList(props: DirectoryListProps): JSX.Element
export declare function DirectoryPrompts(props: DirectoryPromptsProps): JSX.Element
