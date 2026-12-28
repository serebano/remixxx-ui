import type { Changes, Control } from './shell-types.js'

/** A description made by the DOM form of h. Only the factory reads it. */
export interface Description { readonly t: string }
export type Child = Description | Node | string | number | boolean | null | undefined | readonly Child[]
/**
 * h as a view receives it: the DOM form below, or React.createElement. Write props in React's dialect:
 * className, tabIndex, aria-*, data-*, style as an object of strings, onClick-style handlers, key and ref.
 */
export type H<Out = unknown> = (tag: string, props: Readonly<Record<string, unknown>> | null, ...children: any[]) => Out
export declare const h: H<Description>

/** What an engine and a view share for one mounted component. */
export interface Instance<Options, Engine = unknown> {
  /** The options shown now, with defaults filled in. */
  readonly props: Options
  /** The root element while attached. */
  readonly el: HTMLElement | null
  /** Prefix for element IDs: a counter in the DOM form, useId in React. */
  readonly id: string
  /** true in the DOM form, where content is nodes and render functions run once per item. */
  readonly dom: boolean
  /** What make returned. */
  readonly e: Engine
  /** React only: the view puts it on its root element as `ref`. */
  readonly root?: (element: HTMLElement | null) => void
  /** Run the view again: at the end of this task in the DOM form, as a synchronous render in React. */
  render(): void
  /** DOM form: apply a queued render now. */
  flush(): void
}

/**
 * What must be imperative. make() runs once per instance, also on the server, and touches no DOM.
 * attach() adds listeners and observers and returns what removes them. React may call the pair again on
 * the same instance. commit() runs each time the view's result is in the document.
 */
export interface Engine<Handle = unknown> {
  handle?: Handle
  attach?(element: HTMLElement): (() => void) | void
  commit?(): void
}

/** One definition of a component: markup once in `view`, behaviour once in `make`. */
export interface Definition<Options, Handle = unknown, E extends Engine<Handle> = Engine<Handle>> {
  view(props: Options, h: H<any>, self: Instance<Options, E>): any
  make?(self: Instance<Options, E>): E
  defaults?: Partial<Options>
}

/** The DOM factory of a definition. */
export function dom<Options, Handle = unknown>(definition: Definition<Options, Handle, any>): (options: Options) => Control<Options, Handle>
/** The React component of a definition. Pass the React module: this file imports nothing. */
export function react<Options, Handle = unknown>(definition: Definition<Options, Handle, any>, React: object): (props: any) => any
export type { Changes, Control }
