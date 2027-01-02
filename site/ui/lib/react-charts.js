"use client";
import { jsx as _jsx, Fragment as _Fragment, jsxs as _jsxs } from "react/jsx-runtime";
import * as React from "react";
import { useId, useLayoutEffect, useMemo, useRef, useState } from "react";
import { react } from "./core.js";
import { bars, cells, figure, ranges, steps } from "./chart-plots.js";
const valid = (value) => typeof value === "number" && Number.isFinite(value);
const clamp = (n, min, max) => Math.max(min, Math.min(max, n));
const round = (n) => Math.round(n * 100) / 100;
const palette = ["var(--rx-link)", "var(--rx-ok)", "var(--rx-warn)", "var(--rx-danger)"];
const paint = (s, i) => s.color ?? palette[i % palette.length];
const dimensions = (size, fallback) => valid(size) && size > 0 ? size : fallback;
export function Ring({ value, max, color, label, size = 72, className = "" }) {
    const f = valid(value) && valid(max) && max > 0 ? clamp(value / max, 0, 1) : 0;
    const d = dimensions(size, 72), mid = d / 2, stroke = Math.min(7, d / 6);
    const r = mid - stroke, length = 2 * Math.PI * r;
    const percent = value === null ? "Unknown" : Math.round(f * 100) + "%";
    return _jsxs("svg", { className: "rd-ring " + className, width: d, height: d, viewBox: `0 0 ${d} ${d}`, role: label ? "img" : undefined, "aria-label": label ? label + " " + percent : undefined, "aria-hidden": !label || undefined, children: [_jsx("g", { transform: `rotate(-90 ${mid} ${mid})`, fill: "none", strokeWidth: stroke, children: value === null ? _jsx("circle", { cx: mid, cy: mid, r: r, stroke: "var(--ui-stroke)", strokeDasharray: "3 5" }) : _jsxs(_Fragment, { children: [_jsx("circle", { cx: mid, cy: mid, r: r, stroke: "var(--rx-selection, var(--rx-selected))" }), _jsx("circle", { cx: mid, cy: mid, r: r, stroke: color, strokeLinecap: f ? "round" : "butt", strokeDasharray: `${length * f} ${length}` })] }) }), value !== null && _jsx("text", { x: "50%", y: "50%", dominantBaseline: "central", textAnchor: "middle", fill: "currentColor", fontSize: Math.min(14, d / 6), fontWeight: 510, children: percent })] });
}
function bounds(lines, domain, columns = false) {
    if (domain && domain.every(valid) && domain[0] < domain[1])
        return domain;
    let low = 0, high = 0;
    for (const series of lines)
        for (const n of series.values) {
            if (valid(n)) {
                low = Math.min(low, n);
                high = Math.max(high, n);
            }
        }
    if (low === high)
        return [0, 1];
    if (columns) {
        const step = Math.max(1, Math.ceil((high - low) / 4));
        if (low >= 0)
            return [0, high < 4 ? Math.ceil(high) : 4 * step];
        return [Math.floor(low / step) * step, Math.ceil(high / step) * step];
    }
    return [low, high];
}
// Continuous, monotone cubic segments. A change of slope sign has a horizontal tangent.
function trace(points) {
    const slopes = points.slice(1).map(([x, y], i) => (y - points[i][1]) / (x - points[i][0]));
    const tangent = (i) => {
        const a = slopes[i - 1] ?? slopes[i], b = slopes[i] ?? a;
        return a * b > 0 ? 2 * a * b / (a + b) : 0;
    };
    let d = "M" + points[0].map(round).join(" ");
    for (let i = 1; i < points.length; i++) {
        const [x, y] = points[i - 1], [u, v] = points[i], h = (u - x) / 3;
        d += "C" + [x + h, y + h * tangent(i - 1), u - h, v - h * tangent(i), u, v].map(round).join(" ");
    }
    return d;
}
function areas(s, scaleX, scaleY, color, id, connect) {
    const groups = [];
    let current = [];
    for (let i = 0; i < s.values.length; ++i) {
        const n = s.values[i];
        if (!valid(n)) {
            if (!connect)
                current = [];
            continue;
        }
        if (!current.length)
            groups.push(current);
        current.push([scaleX(i), scaleY(n)]);
    }
    const base = round(scaleY(0));
    return _jsxs("g", { "data-series": s.label, children: [_jsx("defs", { children: _jsxs("linearGradient", { id: id, x1: "0", y1: "0", x2: "0", y2: "1", children: [_jsx("stop", { offset: "0%", stopColor: color, stopOpacity: s.opacity ?? .35 }), _jsx("stop", { offset: "100%", stopColor: color, stopOpacity: s.opacity ?? 0 })] }) }), groups.map((points, i) => {
                const start = points[0][0], end = points[points.length - 1][0];
                if (points.length === 1)
                    return _jsx("circle", { cx: start, cy: points[0][1], r: 2, fill: color }, i);
                const line = trace(points);
                return _jsxs("g", { children: [_jsx("path", { d: line + "L" + round(end) + " " + base + "H" + round(start) + "Z", fill: "url(#" + id + ")" }), _jsx("path", { d: line, stroke: color, strokeWidth: 2, fill: "none", vectorEffect: "non-scaling-stroke" })] }, i);
            })] }, id);
}
export function Area({ label, values, color = palette[0], height = 20, className = "", domain, connectNulls = false }) {
    const id = useId(), h = Math.max(4, dimensions(height, 20));
    const series = { label, values };
    const [lo, hi] = bounds([series], domain);
    return _jsx("svg", { className: "rd-area " + className, role: "img", "aria-label": label, width: "100%", height: h, viewBox: `0 0 100 ${h}`, preserveAspectRatio: "none", children: areas(series, i => values.length === 1 ? 50 : 100 * i / (values.length - 1), v => h - 1 - (h - 2) * clamp((v - lo) / (hi - lo), 0, 1), color, id, connectNulls) });
}
function column(x, y, w, baseline) {
    const r = Math.min(6, w / 2, Math.abs(baseline - y));
    const inner = y + Math.sign(baseline - y) * r;
    return `M${x} ${baseline}V${inner}Q${x} ${y} ${x + r} ${y}H${x + w - r}Q${x + w} ${y} ${x + w} ${inner}V${baseline}Z`;
}
// Only the cursor rerenders while a pointer moves. Chart geometry stays mounted.
function Cursor({ label, labels, series, unit, rightUnit, columns, left, right, bottom, view }) {
    const [active, setActive] = useState(null);
    // The tooltip stands on the side of the visible part where the chosen column is not.
    const [after, setAfter] = useState(false);
    const last = labels.length - 1;
    if (last < 0)
        return null;
    const index = clamp(active ?? 0, 0, last);
    const ratio = columns || !last ? (index + .5) / labels.length : index / last;
    const readout = series.map(s => {
        const value = s.values[index];
        return s.label + " " + (valid(value) ? value + ((s.side === "right" ? rightUnit : unit) ?? "") : "—");
    });
    const choose = (next, cursor, keys = false) => {
        const scroll = cursor.closest(".rd-plot-scroll");
        const x = left + (columns || !last ? (next + .5) / labels.length : next / last) * cursor.clientWidth;
        if (scroll) {
            const half = columns ? cursor.clientWidth / labels.length / 2 : 8, seen = scroll.scrollLeft;
            if (keys && (x - half < seen || x + half > seen + scroll.clientWidth))
                scroll.scrollLeft = x - scroll.clientWidth / 2;
            setAfter(x - scroll.scrollLeft <= scroll.clientWidth / 2);
        }
        setActive(next);
    };
    return _jsx("div", { className: "rd-cursor", role: "slider", tabIndex: 0, "aria-label": label, "aria-valuemin": 0, "aria-valuemax": last, "aria-valuenow": index, "aria-valuetext": [labels[index], ...readout].join(", "), style: { left, right, bottom }, onPointerMove: e => {
            const box = e.currentTarget.getBoundingClientRect();
            const x = clamp((e.clientX - box.left) / Math.max(1, box.width), 0, 1);
            choose(columns ? Math.min(last, Math.floor(x * labels.length)) : Math.round(x * last), e.currentTarget);
        }, onPointerLeave: e => { if (e.currentTarget !== document.activeElement)
            setActive(null); }, onFocus: e => choose(index, e.currentTarget, true), onBlur: () => setActive(null), onKeyDown: e => {
            const move = { Home: 0, End: last, ArrowLeft: index - 1, ArrowDown: index - 1,
                ArrowRight: index + 1, ArrowUp: index + 1, Escape: null };
            if (!Object.hasOwn(move, e.key) || e.altKey || e.metaKey || (e.key === "Escape" && active === null))
                return;
            e.preventDefault();
            const next = move[e.key];
            if (next !== null)
                return choose(clamp(next, 0, last), e.currentTarget, true);
            e.stopPropagation();
            setActive(null);
        }, children: active !== null && _jsxs(_Fragment, { children: [_jsx("i", { "aria-hidden": true, style: columns ? { left: index * 100 / labels.length + "%", width: 100 / labels.length + "%" } :
                        { left: ratio * 100 + "%", width: 1 } }), _jsxs("span", { className: "rd-chart-tip", "data-after": after || undefined, "aria-hidden": true, style: { maxWidth: Math.max(120, view - left - right) }, children: [_jsx("strong", { children: labels[index] }), readout.map((text, i) => _jsxs("span", { children: [_jsx("i", { style: { backgroundColor: paint(series[i], i) } }), text] }, i))] })] }) });
}
// The room a text needs at 11 px. Too much is better than too little.
const textWidth = (text) => text.length * 6.5;
const wordWidth = (text) => Math.max(...text.split(/\s+|(?<=-)/).map(textWidth));
// Groups as rows of bars: every name and every value in full, and nothing that only a pointer finds.
function Rows({ label, labels, series, unit, rightUnit, limits }) {
    return _jsx("ul", { className: "rd-rows", "aria-label": label, children: labels.map((name, i) => _jsxs("li", { children: [_jsx("strong", { children: name }), _jsx("dl", { children: series.map((s, j) => {
                        const value = s.values[i], [lo, hi] = limits(s);
                        return _jsxs("div", { "data-series": s.label, children: [_jsx("dt", { children: s.label }), _jsxs("dd", { children: [_jsx("span", { "aria-hidden": true, children: valid(value) && value > lo && _jsx("i", { "data-value": value, style: { width: clamp((value - lo) / (hi - lo), 0, 1) * 100 + "%", backgroundColor: paint(s, j) } }) }), valid(value) ? value + ((s.side === "right" ? rightUnit : unit) ?? "") : "—"] })] }, j);
                    }) })] }, i)) });
}
function Plot({ columns, names, ...props }) {
    const { label, labels, series, height = 224, legend = true, connectNulls = false, unit = "", rightUnit = "", className = "", empty = "Waiting for samples" } = props;
    const id = useId();
    const root = useRef(null);
    // The plot takes what its legend and its names leave of the height.
    const [{ width, foot }, setSize] = useState({ width: 480, foot: legend ? 24 : 0 });
    useLayoutEffect(() => {
        if (!root.current || typeof ResizeObserver === "undefined")
            return;
        const observer = new ResizeObserver(([entry]) => {
            if (!(entry?.contentRect.width > 0))
                return;
            const next = { width: Math.round(entry.contentRect.width), foot: 0 };
            for (const part of entry.target.querySelectorAll(".rd-plot-legend,.rd-plot-names"))
                next.foot += part.offsetHeight;
            setSize(old => old.width === next.width && old.foot === next.foot ? old : next);
        });
        observer.observe(root.current);
        return () => observer.disconnect();
    }, []);
    const dual = series.some(s => s.side === "right");
    const a = bounds(series.filter(s => s.side !== "right"), props.domain, columns);
    const b = bounds(series.filter(s => s.side === "right"), props.rightDomain, columns);
    const gaps = columns ? Math.min(4, Math.max(1, Math.round(a[1] - a[0]))) : 4;
    const tick = ([lo, hi], i) => round(lo + i * (hi - lo) / gaps);
    const edge = (domain, text) => 9 + Math.max(...Array.from({ length: gaps + 1 }, (_, i) => textWidth(tick(domain, i) + text)));
    const left = Math.max(42, edge(a, unit)), right = dual ? Math.max(48, edge(b, rightUnit)) : 6;
    const w = Math.max(width, 140, columns ? labels.length * Math.max(42, series.length * 10) + left + right : 0);
    const h = Math.max(70, dimensions(height, 224) - foot);
    const count = labels.length;
    const step = (w - left - right) / Math.max(1, columns ? count : count - 1);
    const x = (i) => left + (i + (columns || count === 1 ? .5 : 0)) * step;
    // Every name is in view and fits under its columns in two lines, or the names stand in rows.
    const all = columns && names === "all", rows = all && (w > width || !labels.every(text => wordWidth(text) + 6 <= step && textWidth(text) * 1.15 <= step * 2));
    const bottom = all ? 6 : 24;
    const y = (value, [lo, hi]) => h - bottom - clamp((value - lo) / (hi - lo), 0, 1) * (h - bottom - 6);
    const stride = Math.max(1, Math.ceil(94 / step));
    const span = Math.min(step * .8, 44 * series.length) / Math.max(1, series.length);
    const available = count && series.some(s => s.values.some(valid));
    if (series.some(s => s.values.length !== count))
        throw new RangeError("Provide one sample or null per label");
    return _jsxs("div", { ref: root, className: "rd-plot " + className, "data-component": columns ? "GroupedColumns" : "AreaChart", children: [!available ? _jsx("div", { className: "rd-plot-empty", style: { height: h }, role: "status", children: empty }) :
                rows ? _jsx(Rows, { ...props, unit: unit, rightUnit: rightUnit, limits: s => s.side === "right" ? b : a }) :
                    _jsx("div", { className: "rd-plot-scroll", children: _jsxs("div", { className: "rd-plot-frame", style: { minWidth: w, height: all ? undefined : h }, children: [_jsxs("svg", { role: "img", "aria-label": label, width: "100%", height: h, viewBox: `0 0 ${w} ${h}`, preserveAspectRatio: "none", children: [Array.from({ length: gaps + 1 }, (_, i) => {
                                            const top = y(a[0] + i * (a[1] - a[0]) / gaps, a);
                                            return _jsxs("g", { children: [_jsx("line", { x1: left, x2: w - right, y1: top, y2: top, stroke: "var(--color-border-table, var(--rx-border))" }), _jsxs("text", { x: left - 5, y: top + 4, textAnchor: "end", children: [tick(a, i), unit] }), dual && _jsxs("text", { x: w - right + 5, y: top + 4, children: [tick(b, i), rightUnit] })] }, i);
                                        }), !all && labels.map((text, i) => {
                                            const last = i === count - 1;
                                            if (!last && (i % stride || (count - 1 - i) * step < 90))
                                                return null;
                                            const anchor = count === 1 ? "middle" : last ? "end" : i === 0 ? "start" : "middle";
                                            const pos = columns && count > 1 && (last || !i) ? x(i) + (last ? 1 : -1) * step * .4 : x(i);
                                            return _jsx("text", { x: pos, y: h - 6, textAnchor: anchor, children: text.length > 13 ? text.slice(0, 12) + "…" : text }, i);
                                        }), series.map((s, j) => {
                                            const scale = (v) => y(v, s.side === "right" ? b : a);
                                            if (!columns)
                                                return areas(s, x, scale, paint(s, j), id + "-" + j, s.connectNulls ?? connectNulls);
                                            return _jsx("g", { "data-series": s.label, fill: paint(s, j), children: s.values.map((v, i) => {
                                                    if (!valid(v))
                                                        return null;
                                                    // A value beside much larger ones keeps a column that can be seen.
                                                    const zero = scale(0), at = v && Math.abs(zero - scale(v)) < 3 ? zero - 3 * Math.sign(v) : scale(v), from = x(i) + (j - series.length / 2) * span;
                                                    return _jsxs(React.Fragment, { children: [_jsx("path", { "data-value": v, d: column(from, at, span * .9, zero) }), s.print && v > 0 && _jsx("text", { x: from + span * .45, y: Math.max(10, at - 4), textAnchor: "middle", children: v })] }, i);
                                                }) }, j);
                                        })] }), all && _jsx("div", { className: "rd-plot-names", "aria-hidden": true, style: { marginLeft: left, marginRight: right, gridTemplateColumns: `repeat(${count},minmax(0,1fr))` }, children: labels.map((text, i) => _jsx("span", { children: text }, i)) }), _jsx(Cursor, { ...props, columns: columns, left: left, right: right, bottom: bottom, view: width })] }) }), legend && !(rows && available) && _jsx("div", { className: "rd-plot-legend", children: series.map((s, i) => _jsxs("span", { children: [_jsx("i", { style: { backgroundColor: paint(s, i) } }), s.label] }, i)) })] });
}
export function AreaChart(props) { return _jsx(Plot, { ...props, columns: false }); }
export function GroupedColumns(props) { return _jsx(Plot, { ...props, columns: true }); }
export function ResourceAreas({ series }) {
    const data = useMemo(() => ({
        labels: series.map(row => row.label),
        series: [
            { label: "Memory %", values: series.map(row => row.mem), color: "var(--resource-ram, var(--rx-link))" },
            { label: "CPU load %", values: series.map(row => row.cpu), color: "var(--resource-cpu, var(--rx-ok))" }
        ]
    }), [series]);
    return _jsx(AreaChart, { ...data, label: "Live load", domain: [0, 100], unit: "%" });
}
const workloadSeries = [
    ["jobs", "Jobs", "var(--color-chart-4, var(--rx-warn))"],
    ["images", "Images", "var(--color-chart-3, var(--rx-ok))"],
    ["gpuMin", "GPU minutes", "var(--color-chart-1, var(--rx-link))"],
    ["errors", "Errors", "var(--color-chart-5, var(--rx-danger))"]
];
export function WorkloadBars({ perMac }) {
    const data = useMemo(() => ({
        labels: perMac.map(row => row.name),
        series: workloadSeries.map(([key, label, color]) => ({ label, color, values: perMac.map(row => row[key]),
            side: key === "gpuMin" ? "right" : undefined, print: key === "errors" }))
    }), [perMac]);
    // Minutes and counts are no one scale: the minutes have the right one, with their unit.
    return _jsx(GroupedColumns, { ...data, label: "Workload per Mac", rightUnit: " min", names: "all" });
}
export const BarList = /* @__PURE__ */ react(/* @__PURE__ */ figure(bars), React);
export const Heatmap = /* @__PURE__ */ react(/* @__PURE__ */ figure(cells), React);
export const Funnel = /* @__PURE__ */ react(/* @__PURE__ */ figure(steps), React);
export const Histogram = /* @__PURE__ */ react(/* @__PURE__ */ figure(ranges), React);
