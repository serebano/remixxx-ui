"use client";
import { jsx as _jsx, jsxs as _jsxs } from "react/jsx-runtime";
import * as React from "react";
import { createPortal } from "react-dom";
import { toast as send, toasterFor } from "./toast.js";
import { Button, Icon } from "./react.js";
export function StatusDot({ color = "green", className = "", ...props }) {
    return _jsx("span", { ...props, "data-component": "StatusDot", "data-color": color, className: "rr-dot " + className, role: props["aria-label"] ? "img" : undefined, "aria-hidden": !props["aria-label"] || undefined });
}
export function Kbd({ className = "", ...props }) {
    return _jsx("kbd", { ...props, className: "rr-key " + className, "data-component": "Kbd" });
}
/** Not for Remixxx surfaces: there the one sign of unknown waiting is the mark of the library (spinner), in the middle of the area that loads. No part of this library draws a skeleton by itself. */
export function Skeleton({ shape = "rect", className = "", ...props }) {
    return _jsx("span", { ...props, "aria-hidden": "true", "data-component": "Skeleton", "data-shape": shape, className: "rr-skeleton " + className });
}
/** Not for Remixxx surfaces: there the one sign of unknown waiting is the mark of the library (spinner), in the middle of the area that loads. No part of this library draws a skeleton by itself. */
export function SkeletonText({ lines = 3, label = "Loading", picture = false, layout, className = "" }) {
    const count = Math.max(1, Math.min(50, Math.floor(lines)));
    if (layout !== undefined && !["cards", "tiles", "grid"].includes(layout))
        throw new RangeError("Expected cards, tiles or grid");
    // Blocks in place of bars, in the markup of skeleton() of the DOM form. A layout wins over the picture rows, as there.
    if (layout)
        return _jsxs("div", { role: "status", "aria-label": label, "data-component": "SkeletonText", "data-rows": layout, className: "rd-skeleton " + className, children: [_jsx("p", { className: "rd-said", children: label }), Array.from({ length: layout === "grid" ? count * 52 : count }, (_, index) => _jsx("i", { "aria-hidden": "true" }, index))] });
    // With a picture each row is a disc and two bars, in the markup of skeleton() of the DOM form.
    if (picture)
        return _jsxs("div", { role: "status", "aria-label": label, "data-component": "SkeletonText", "data-rows": "picture", className: "rd-skeleton " + className, children: [_jsx("p", { className: "rd-said", children: label }), Array.from({ length: count }, (_, index) => _jsxs("div", { className: "rd-skeleton-row", "aria-hidden": "true", children: [_jsx("i", {}), _jsx("span", {}), _jsx("span", {})] }, index))] });
    return _jsxs("div", { role: "status", "aria-label": label, "data-component": "SkeletonText", className: "rd-skeleton " + className, children: [_jsx("p", { className: "rd-said", children: label }), Array.from({ length: count }, (_, index) => _jsx(Skeleton, { shape: "text" }, index))] });
}
// The store is the one of toast.js, shared with the DOM form and with react-dialogs.
function dismiss(id) {
    send.dismiss(id == null ? undefined : String(id));
}
function enqueue(title, options = {}) {
    return send({
        id: options.id == null ? undefined : String(options.id), tone: options.status, title, text: options.description,
        glyph: options.icon, duration: options.duration, dismissible: options.dismissible,
    });
}
const withTone = (status) => (title, options) => enqueue(title, { ...options, status });
export const toast = /* @__PURE__ */ Object.assign(enqueue, {
    dismiss, success: /* @__PURE__ */ withTone("success"), error: /* @__PURE__ */ withTone("error"),
    info: /* @__PURE__ */ withTone("info"), warning: /* @__PURE__ */ withTone("warning"),
});
export function Toast({ title, description, status = "info", icon, dismissible = true, onDismiss }) {
    const glyph = icon ?? (status === "success" ? "circleCheck" : status === "info" ? "info" : status === "error" ? "stopSign" : "alert");
    return _jsxs("div", { className: "rr-toast", "data-component": "Toast", role: status === "error" ? "alert" : "status", children: [_jsx("span", { "data-tone": status, children: _jsx(Icon, { name: glyph, size: 16 }) }), _jsxs("div", { style: { minWidth: 0, flex: 1 }, children: [_jsx("strong", { children: title }), description != null && _jsx("div", { className: "rr-note", children: description })] }), dismissible && _jsx(Button, { tone: "ghost", glyph: "close", "aria-label": "Dismiss", onClick: onDismiss })] });
}
const Region = /* @__PURE__ */ toasterFor(React, createPortal);
/** A thin view over the toaster of toast.js: up to eight toasts on screen, the others wait. */
export function Toaster({ position = "bottom-end", label }) {
    return _jsx(Region, { max: 8, queue: 24, position: position, ...(label ? { labels: { notifications: label } } : null) });
}
