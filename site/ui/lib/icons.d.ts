import type { IconName } from './index.js'
export type { IconName }
export { names, icon } from './index.js'
/** Path data of one icon on the 24-unit grid: a single path, drawn with the attributes of `iconAttrs`. Throws for an unknown name. */
export function iconPath(name: IconName): string
/** How the path is painted when it is not the usual line, as a style object: the stop sign and the file tile are filled shapes, the check mark has a heavier line. Undefined for every other icon. */
export function iconFill(name: IconName): { fill?: string, fillRule?: 'evenodd', stroke?: string, strokeWidth?: string } | undefined
/** The line of an icon as a CSS value: the token `--ui-icon-stroke`, and 1.5 where it is not set. For the `stroke-width` attribute or a style. */
export const iconStroke: string
/** Attributes of the svg element for a box of `size` points, in the names the DOM and React share: view box, size, accessibility, and the stroke in `style`. */
export function iconAttrs(size?: number): {
  viewBox: string, width: string, height: string, 'aria-hidden': 'true', focusable: 'false', fill: 'none', stroke: 'currentColor', overflow: 'visible',
  style: { strokeWidth: string, strokeLinecap: 'round', strokeLinejoin: 'round' },
}
