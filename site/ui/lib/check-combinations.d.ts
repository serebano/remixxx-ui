/** The ID of a rule of combination. */
export type CombinationRule = 'pills-on-line' | 'line-tab-filled' | 'track-radius' | 'track-count' | 'filter-fill' | 'header-row' | 'detail-margin' | 'nested-chooser' | 'said-twice' | 'hand-radius' | 'hand-line'
/** Every rule by its ID, in one sentence. */
export const RULES: Readonly<Record<CombinationRule, string>>
export type ChooserKind = 'line-tabs' | 'pill-tabs' | 'filter-pills' | 'track' | 'segments' | 'tab-strip'
/** The kind of a chooser, or null for another element. */
export function chooserKind(element: Element): ChooserKind | null
export interface CombinationFinding {
  rule: CombinationRule
  /** The rule in one sentence. */
  message: string
  element: Element
  /** 'text' for a line that says a thing twice. */
  kind: ChooserKind | 'text' | 'header' | 'detail'
}
/**
 * Reads a drawn page and returns what breaks a rule. An empty list is a pass.
 * `style` gives the computed style of an element. @default the computed style of the window of `root`
 */
export function checkCombinations(root?: Document | Element, options?: { style?(element: Element): CSSStyleDeclaration }): CombinationFinding[]
/**
 * Warns once for each thing that breaks a rule, now and after each change of the page. For development only:
 * call it behind the development flag of the host. Returns a function that stops it.
 */
export function warnCombinations(root?: Document | Element, options?: { warn?(message: string, element: Element): void }): () => void
export interface CssFinding {
  rule: 'hand-radius' | 'hand-line'
  message: string
  file: string
  /** The line of the opening brace, from 1. */
  line: number
  selector: string
}
/** Reads the text of a style sheet of a host and returns the rules that restyle a chooser by hand. Not for the style sheets of the library. */
export function checkCss(text: string, file?: string): CssFinding[]
