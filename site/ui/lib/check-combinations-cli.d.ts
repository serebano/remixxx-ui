import type { CssFinding } from './check-combinations.js'
/** Every finding in the style sheets (.css, .scss, .less) under the folders or files of `paths`, without those a `ui-allow: <rule>` comment allows. */
export function checkPaths(paths: readonly string[]): CssFinding[]
