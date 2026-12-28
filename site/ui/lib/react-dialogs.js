"use client";
// React form of dialog, confirm, form-field, sort-list, card-grid, date-range, time-picker, slider, range-slider, file-drop, toast and tooltip. Dialog, ConfirmDialog, FormField,
// SortList, CardGrid, DateRange and TimePicker are the definitions their DOM entries use, rendered by React. Toaster and Tooltip attach to the same
// store and the same tooltip as the DOM forms.
import * as React from "react";
import { createPortal } from "react-dom";
import { react } from "./core.js";
import { definition as dialog } from "./dialog.js";
import { definition as confirm } from "./confirm.js";
import { definition as formField } from "./form-field.js";
import { definition as viewer } from "./viewer.js";
import { definition as sortList } from "./sort-list.js";
import { definition as cardGrid } from "./card-grid.js";
import { definition as dateRange } from "./date-range.js";
import { definition as timePicker } from "./time-picker.js";
import { definition as slider } from "./slider.js";
import { definition as rangeSlider } from "./range-slider.js";
import { definition as fileDrop } from "./file-drop.js";
import { toast, toasterFor } from "./toast.js";
import { tooltip } from "./tooltip.js";

export const Dialog = /* @__PURE__ */ react(dialog, React);
export const ConfirmDialog = /* @__PURE__ */ react(confirm, React);
export const FormField = /* @__PURE__ */ react(formField, React);
export const Viewer = /* @__PURE__ */ react(viewer, React);
export const SortList = /* @__PURE__ */ react(sortList, React);
export const CardGrid = /* @__PURE__ */ react(cardGrid, React);
export const DateRange = /* @__PURE__ */ react(dateRange, React);
export const TimePicker = /* @__PURE__ */ react(timePicker, React);
export const Slider = /* @__PURE__ */ react(slider, React);
export const RangeSlider = /* @__PURE__ */ react(rangeSlider, React);
export const FileDrop = /* @__PURE__ */ react(fileDrop, React);
export { toast };

/** The first toaster mounted shows the toasts. Any other stands by and takes over when that one leaves. */
export const Toaster = /* @__PURE__ */ toasterFor(React, createPortal);

/** Renders its child and attaches the tooltip to the child's element. */
export function Tooltip({ children, ...options }) {
  const target = React.useRef(null), handle = React.useRef(null), given = children.props.ref;
  React.useLayoutEffect(() => {
    if (!target.current) return;
    const mine = handle.current = tooltip(target.current, options);
    return () => { handle.current = null; mine.dispose(); };
  }, []);
  React.useLayoutEffect(() => { handle.current?.update({ text: options.text, shortcut: options.shortcut, side: options.side, delay: options.delay }); });
  const ref = React.useCallback(el => {
    target.current = el;
    if (typeof given === "function") return given(el);
    if (given) given.current = el;
  }, [given]);
  return React.cloneElement(children, { ref });
}
