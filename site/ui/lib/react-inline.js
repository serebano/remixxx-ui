"use client";
import { jsx as _jsx } from "react/jsx-runtime";
import { createElement } from "react";
import * as ui from "./index.js";
export function Trend({ label, values, color, className, bars = false, height = 32, partialIndex, smooth }) {
    const size = { width: "100%", height: height + "px" };
    return _jsx("span", { style: { color }, className: className, children: values.length > 0 && _jsx("span", { className: "rd-inline-host", children: ui.sparkline(label, values, bars ? "bars" : "line", (tag, props, ...children) => createElement(tag, tag === "svg" ? { ...props, preserveAspectRatio: "none", style: size } : props, ...children), { partialIndex, smooth }) }) });
}
export function TrendBars(props) {
    return _jsx(Trend, { ...props, bars: true, height: 20 });
}
export function Distribution({ label, segments, tone, height = 16 }) {
    const visible = segments.filter(s => Number.isFinite(s.value) && s.value > 0), peak = Math.max(...visible.map(s => s.value));
    return _jsx("div", { className: "rd-control-host", children: _jsx("div", { className: "rd-stacked-meter", "data-component": "StackedMeter", role: "img", "aria-label": [label, ...visible.map(s => s.description)].join(", "), style: { height: height + "px" }, children: visible.map((s, i) => _jsx("span", { title: s.description, style: { flex: s.value / peak + " 1 0%", backgroundColor: tone === "neutral" ? "var(--ui-tertiary)" : s.color } }, i)) }) });
}
