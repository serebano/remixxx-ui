/**
 * React form of the settings page, its header bar, sections, rows, texts, table and usage bar, and of the app page, its
 * section and the item list (page.js): the same options, with
 * ReactNode as content. The rules at the top of react-shell.d.ts hold here too.
 */
import type { JSX, ReactNode, Ref } from 'react'
import type { RootProps } from './react-shell.js'
import type { ItemListOptions, PageOptions, PageSectionOptions } from './page.js'
import type { SettingsGroupOptions, SettingsHeaderOptions, SettingsIntroOptions, SettingsOutputOptions, SettingsPageOptions, SettingsRowOptions, SettingsSectionOptions, SettingsSplitOptions, SettingsTableOptions, SettingsTextOptions, SettingsUsageOptions } from './settings.js'

type Props<Options, Element = HTMLElement> = Options & RootProps & { ref?: Ref<Element> }

export type SettingsPageProps = Props<SettingsPageOptions<ReactNode>>
export type SettingsHeaderProps = Props<SettingsHeaderOptions<ReactNode>>
export type SettingsSectionProps = Props<SettingsSectionOptions<ReactNode>>
export type SettingsRowProps = Props<SettingsRowOptions<ReactNode>>
export type SettingsTextProps = Props<SettingsTextOptions<ReactNode>>
export type SettingsTableProps = Props<SettingsTableOptions<ReactNode>>
export type SettingsSplitProps = Props<SettingsSplitOptions<ReactNode>>
export type SettingsIntroProps = Props<SettingsIntroOptions<ReactNode>>
export type SettingsUsageProps = Props<SettingsUsageOptions<ReactNode>>
export type SettingsGroupProps = Props<SettingsGroupOptions<ReactNode>>
export type SettingsOutputProps = Props<SettingsOutputOptions<ReactNode>>

export declare function SettingsPage(props: SettingsPageProps): JSX.Element
export declare function SettingsHeader(props: SettingsHeaderProps): JSX.Element
export declare function SettingsSection(props: SettingsSectionProps): JSX.Element
export declare function SettingsRow(props: SettingsRowProps): JSX.Element
export declare function SettingsText(props: SettingsTextProps): JSX.Element
export declare function SettingsTable(props: SettingsTableProps): JSX.Element
export declare function SettingsSplit(props: SettingsSplitProps): JSX.Element
export declare function SettingsIntro(props: SettingsIntroProps): JSX.Element
export declare function SettingsUsage(props: SettingsUsageProps): JSX.Element
export declare function SettingsGroup(props: SettingsGroupProps): JSX.Element
export declare function SettingsOutput(props: SettingsOutputProps): JSX.Element

export type PageProps = Props<PageOptions<ReactNode>>
export type PageSectionProps = Props<PageSectionOptions<ReactNode>>
export type ItemListProps = Props<ItemListOptions<ReactNode>>
export declare function Page(props: PageProps): JSX.Element
export declare function PageSection(props: PageSectionProps): JSX.Element
export declare function ItemList(props: ItemListProps): JSX.Element
