/** One change of a release, shown on the page of the explorer that it names. */
export interface ReleaseChange {
  page: string
  kind: 'new' | 'updated'
  component: string
  summary: string
  /** Names of new icons, for the page of the icons. */
  icons?: readonly string[]
}

/** Every release of the library, newest first. The two oldest describe their changes as plain sentences. */
export const releases: readonly {
  version: string
  build: number
  /** YYYY-MM-DD */
  date: string
  changes: readonly (ReleaseChange | string)[]
}[]
