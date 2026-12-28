export interface PreferenceValues {
  theme: 'system' | 'light' | 'dark'
  density: 'default' | 'compact'
  icons: boolean
  preset: 'remixxx' | 'graphite' | 'paper'
  accent: 'blue' | 'purple' | 'green' | 'orange'
  font: 'system' | 'serif' | 'mono'
  textSize: number
  codeSize: number
  /** Empty strings follow the active theme preset. Overrides are #RRGGBB values. */
  lightBackground: string
  darkBackground: string
  lightForeground: string
  darkForeground: string
}
export type PreferenceKey = keyof PreferenceValues
/** The pages that `preferences` builds itself. They edit the preference values. */
export type PreferencePageName = 'Layout' | 'Color mode' | 'Accent' | 'Typography' | 'Theme presets' | 'General' | 'Appearance' | 'Advanced' | 'Export settings'
/** A page of the host, such as a profile or its keyboard shortcuts. */
export interface PreferencePage {
  label: string
  icon?: string
  /** Letters in a round mark in place of the icon, for a profile. */
  avatar?: string
  /** The sentence under the title. */
  hint?: string
  /** More words that the search of the sidebar finds. */
  keywords?: string
  /** Builds the page each time it is shown, for example with `settingsSection` and `setting`. */
  content: () => (Node | string)[]
}
export interface PreferenceGroup {
  label: string
  pages: readonly (PreferencePageName | PreferencePage)[]
}
export interface PreferenceOptions {
  value?: Partial<PreferenceValues>
  onChange?: <K extends PreferenceKey>(key: K, value: PreferenceValues[K]) => void
  onBack?: () => void
  /** Stable identity for one independent settings surface across host remounts. */
  session?: object
  /**
   * The groups of the sidebar and their pages, a name for a built-in page or a page of the host. The first page with
   * the name 'Appearance' opens, or else the first one. @default the nine built-in pages in Workspace, App and Data
   */
  pages?: readonly PreferenceGroup[]
  /**
   * true: three drawn window buttons over the sidebar, for a page that shows a window. In a real window leave it out
   * and set `data-window-controls` on the window or on this element: the first row then keeps the room for the real ones.
   * @default false
   */
  windowControls?: boolean
}
export const preferenceDefaults: Readonly<PreferenceValues>
export function validPreference(key: unknown, value: unknown): boolean
export function applyPreferences(host: HTMLElement, value?: Partial<PreferenceValues>): void
export function preferences(options?: PreferenceOptions): HTMLDivElement
export function settingsPage(title: string, hint: string, ...children: (Node | string)[]): HTMLDivElement
export function settingsSection(title: string, ...rows: (Node | string)[]): HTMLElement
export function modePicker(value: 'system' | 'light' | 'dark', onChange?: (value: 'system' | 'light' | 'dark') => void, name?: string): HTMLDivElement
export function colorWell(name: string, value: string, onChange?: (value: string) => void): HTMLLabelElement
