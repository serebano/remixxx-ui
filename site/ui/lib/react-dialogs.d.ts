/**
 * React form of dialog, confirm, form-field, sort-list, card-grid, date-range, time-picker, slider, range-slider, file-drop, toast and tooltip: the same options with ReactNode as
 * content. The rules at the top of react-shell.d.ts hold here too. Additions:
 * - Server. A dialog renders nothing while closed and never opens on the server: it opens in the
 *   browser. The toaster renders one empty element, its home, on the server and in the browser.
 * - Content of Dialog and ConfirmDialog is mounted while open and while closing, and unmounted after.
 * - The imperative forms need no component: `confirm` from './confirm.js' can be called from React
 *   code when its text is a string, and `toast` below is the store of './toast.js'.
 */
import type { JSX, ReactElement, ReactNode, Ref } from 'react'
import type { ChangeHandler } from './shell-types.js'
import type { RootProps } from './react-shell.js'
import type { DialogOptions } from './dialog.js'
import type { ConfirmOptions } from './confirm.js'
import type { FormFieldOptions } from './form-field.js'
import type { ViewerOptions } from './viewer.js'
import type { SortListOptions } from './sort-list.js'
import type { CardGridOptions } from './card-grid.js'
import type { DateRangeHandle, DateRangeOptions } from './date-range.js'
import type { TimePickerHandle, TimePickerOptions } from './time-picker.js'
import type { SliderOptions } from './slider.js'
import type { RangeSliderOptions } from './range-slider.js'
import type { FileDropOptions } from './file-drop.js'
import type { ToastApi, ToasterOptions } from './toast.js'
import type { TooltipOptions } from './tooltip.js'

type Props<Options, Element = HTMLElement> = Options & RootProps & { ref?: Ref<Element> }

export type DialogProps = Props<DialogOptions<ReactNode>, HTMLDialogElement>

/**
 * `open` replaces the promise and the signal of confirm(). onResult is called once per opening, with
 * true after the press (and after `run` succeeded), or false when the user left. The host then sets
 * `open` to false. Busy and the error of a refused `run` are kept by the component. `open` set to
 * false while busy closes it, and the outcome of `run` is ignored.
 */
export type ConfirmDialogProps = Props<ConfirmOptions<ReactNode>, HTMLDialogElement> & {
  open: boolean
  onResult: ChangeHandler<boolean>
}

/** `control` runs on every render. Spread its argument on the element that takes the focus. */
export type FormFieldProps = Props<FormFieldOptions<ReactNode>>

/**
 * The region belongs to the store, so there is no ref. `id` and `className` go on the region.
 *
 * Several at once never throw. The first one mounted shows the toasts. Any other stands by: it
 * renders its empty home element, nothing visible and no second live region. When the active one
 * unmounts, the one that has waited longest takes over. The toasts on screen stay the same elements
 * with their remaining time, the queue and the pause by pointer or focus are unchanged, and nothing
 * is announced twice. So StrictMode (mount, unmount, mount) and a new layout that mounts before the
 * old one is gone both work. The options of the active one count. With none mounted, toasts wait.
 * A <Toaster> also stands by while a DOM toaster() is mounted, and takes over when that is disposed.
 */
export type ToasterProps = ToasterOptions & RootProps

/**
 * Renders its child and nothing else: no wrapper. The child is one element that passes `ref` and
 * ARIA attributes on to its DOM element, as every HTML element and every component of this library does.
 */
export type TooltipProps = TooltipOptions & { children: ReactElement }

export declare function Dialog(props: DialogProps): JSX.Element
export declare function ConfirmDialog(props: ConfirmDialogProps): JSX.Element
export declare function FormField(props: FormFieldProps): JSX.Element

/** `ref` gives the root element. Inside FormField spread the argument of `control` on it: the label then points at the input. */
export type SliderProps = SliderOptions & { ref?: Ref<HTMLDivElement> }
export declare function Slider(props: SliderProps): JSX.Element
export type RangeSliderProps = RangeSliderOptions & { ref?: Ref<HTMLDivElement> }
export declare function RangeSlider(props: RangeSliderProps): JSX.Element
export type FileDropProps = Props<FileDropOptions<ReactNode>, HTMLDivElement>
export declare function FileDrop(props: FileDropProps): JSX.Element
/** The viewer of viewer.d.ts. Its content is mounted while open and while closing, as in Dialog. */
export type ViewerProps = Props<ViewerOptions<ReactNode>, HTMLDialogElement>
export declare function Viewer(props: ViewerProps): JSX.Element
export type SortListProps = Props<SortListOptions>
export declare function SortList(props: SortListProps): JSX.Element
export type CardGridProps = Props<CardGridOptions<ReactNode>>
export declare function CardGrid(props: CardGridProps): JSX.Element
export type DateRangeProps = Props<DateRangeOptions, HTMLDivElement & DateRangeHandle>
/** The date range of date-range.d.ts. On the server only its button is drawn. */
export declare function DateRange(props: DateRangeProps): JSX.Element

export type TimePickerProps = Props<TimePickerOptions, HTMLDivElement & TimePickerHandle>
/** The time picker of time-picker.d.ts. */
export declare function TimePicker(props: TimePickerProps): JSX.Element
/** Mount in the root layout. It shows the toasts of the DOM form too. */
export declare function Toaster(props: ToasterProps): JSX.Element
export declare function Tooltip(props: TooltipProps): JSX.Element

/** The store of './toast.js' with ReactNode as content. */
export declare const toast: ToastApi<ReactNode>
