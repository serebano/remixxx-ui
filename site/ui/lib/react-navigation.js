"use client";
import { jsx as _jsx, jsxs as _jsxs, Fragment as _Fragment } from "react/jsx-runtime";
import { useCallback, useId, useLayoutEffect, useRef, useState } from "react";
import { modal } from "./modal.js";
import { Button, Icon } from "./react.js";
import "./held-key.js";
// Provide panelId for tabbed content and label that panel with panelId + "-tab-" + value.
// Without panelId, render a radio group. Native buttons preserve Enter and Space activation.
export function Choices({ panelId, label, value, options, onChange }) {
    const tabs = !!panelId;
    const index = Math.max(0, options.findIndex(item => item.id === value));
    const navigate = (event, index) => {
        if (event.altKey || event.metaKey || event.ctrlKey || event.nativeEvent.isComposing)
            return;
        const count = options.length;
        const rtl = getComputedStyle(event.currentTarget).direction === "rtl";
        const next = {
            ArrowRight: index + (rtl ? -1 : 1), ArrowLeft: index + (rtl ? 1 : -1),
            ArrowUp: tabs ? undefined : index - 1, ArrowDown: tabs ? undefined : index + 1,
            Home: 0, End: count - 1,
        }[event.key];
        if (next === undefined)
            return;
        event.preventDefault();
        const target = (next + count) % count;
        event.currentTarget.parentElement?.children[target]?.focus();
        if (target !== index)
            onChange(options[target].id);
    };
    return _jsx("div", { className: "r-segments", style: { minWidth: "max-content" }, role: tabs ? "tablist" : "radiogroup", "aria-label": label, children: options.map(({ id, label }, i) => {
            const selected = value === id;
            return _jsx(Button, { tone: selected ? "neutral" : "ghost", className: selected ? "rr-choice" : undefined, tabIndex: i === index ? 0 : -1, ...(tabs ? { role: "tab", id: panelId + "-tab-" + id, "aria-selected": selected, "aria-controls": panelId }
                    : { role: "radio", "aria-checked": selected }), onKeyDown: (event) => navigate(event, i), onClick: () => onChange(id), children: label }, id);
        }) });
}
/** Controlled search. The caller may interleave local navigation with server results. */
export function CommandPalette({ label, placeholder, value, onChange, items, emptyState, onClose }) {
    const uid = useId();
    const dialog = useRef(null);
    const input = useRef(null);
    const [active, setActive] = useState();
    const current = Math.max(0, items.findIndex(item => item.id === active));
    const rowId = (index) => uid + "-" + index;
    useLayoutEffect(() => {
        const sheet = dialog.current;
        modal(sheet);
        input.current?.focus();
        return () => sheet.close();
    }, []);
    const select = (index) => {
        if (!items[index])
            return;
        onClose();
        items[index].onAction();
    };
    const groups = new Map();
    items.forEach(({ group }, index) => {
        if (!groups.has(group))
            groups.set(group, []);
        groups.get(group).push(index);
    });
    const update = (next) => { setActive(undefined); onChange(next); };
    return _jsx("div", { className: "rx2", style: { display: "contents" }, children: _jsxs("dialog", { ref: dialog, className: "r-spotlight", "data-component": "CommandPalette", "aria-label": label, onCancel: event => { event.preventDefault(); event.stopPropagation(); onClose(); }, onKeyDown: event => {
                if (event.key === "Escape" && !event.nativeEvent.isComposing) {
                    event.preventDefault();
                    event.stopPropagation();
                    onClose();
                }
            }, onClick: event => {
                if (event.target !== event.currentTarget)
                    return;
                const rect = event.currentTarget.getBoundingClientRect();
                if (event.clientX < rect.left || event.clientX > rect.right || event.clientY < rect.top || event.clientY > rect.bottom)
                    onClose();
            }, children: [_jsxs("div", { style: { display: "flex", alignItems: "center" }, children: [_jsx("input", { ref: input, className: "r-spot-query", type: "text", autoComplete: "off", spellCheck: false, role: "combobox", "aria-autocomplete": "list", "aria-expanded": "true", "aria-controls": uid, "aria-label": label, "aria-activedescendant": items.length ? rowId(current) : undefined, value: value, placeholder: placeholder, onChange: event => update(event.currentTarget.value), onKeyDown: event => {
                                if (event.nativeEvent.isComposing || event.altKey || event.metaKey || event.ctrlKey || !items.length)
                                    return;
                                if (event.key === "Enter") {
                                    event.preventDefault();
                                    select(current);
                                    return;
                                }
                                const next = { ArrowDown: current + 1, ArrowUp: current - 1, Home: 0, End: items.length - 1,
                                    PageDown: current + 8, PageUp: current - 8 }[event.key];
                                if (next === undefined)
                                    return;
                                event.preventDefault();
                                dialog.current.dataset.keys = "";
                                const i = event.key.startsWith("Page") ? Math.max(0, Math.min(next, items.length - 1)) : (next + items.length) % items.length;
                                setActive(items[i].id);
                                document.getElementById(rowId(i))?.scrollIntoView?.({ block: "nearest" });
                            } }), value && _jsx(Button, { tone: "ghost", glyph: "close", "aria-label": "Clear search", onClick: () => { update(""); input.current?.focus(); } })] }), _jsxs("div", { className: "r-spot-list", role: "listbox", "aria-label": label, id: uid, children: [[...groups].map(([name, indices]) => _jsxs("div", { className: "r-spot-group", role: "group", "aria-label": name, children: [_jsx("div", { "aria-hidden": "true", className: "r-spot-caption", children: name }), indices.map(index => {
                                    const item = items[index];
                                    return _jsxs("div", { className: "r-spot-row", role: "option", id: rowId(index), "aria-selected": current === index, onMouseMove: () => { delete dialog.current.dataset.keys; setActive(item.id); }, onMouseDown: event => event.preventDefault(), onClick: () => select(index), children: [item.glyph && _jsx(Icon, { name: item.glyph, size: 16 }), _jsx("span", { className: "r-spot-title", children: item.label }), item.description && _jsx("span", { className: "r-spot-hint", children: item.description })] }, item.id);
                                })] }, name)), !items.length && _jsx("div", { className: "r-spot-empty", role: "status", children: emptyState })] }), _jsxs("div", { className: "r-spot-filters", "aria-hidden": "true", children: [_jsx("kbd", { children: "\u2191 \u2193" }), " Navigate ", _jsx("kbd", { children: "\u21B5" }), " Select ", _jsx("kbd", { children: "Esc" }), " Close"] })] }) });
}
/** Preserve the host's locale, calendar arithmetic and keyboard handling. */
export function DateRangeControls({ presets, isSelected, onSelect, calendar, start, end, days, onCancel, onApply }) {
    const row = { display: "flex", alignItems: "center", gap: 10, flexWrap: "wrap" };
    return _jsxs("div", { "data-component": "DateRangeControls", style: { display: "flex", flexWrap: "wrap", gap: 12, padding: 12, maxWidth: "calc(100vw - 20px)" }, children: [_jsx("div", { style: { display: "flex", flexDirection: "column", width: 118, gap: 6 }, children: presets.map(({ label, range }) => {
                    const selected = isSelected(range);
                    return _jsx(Button, { onClick: () => onSelect(range), "aria-pressed": selected, tone: selected ? "neutral" : "ghost", children: label }, label);
                }) }), _jsxs("div", { style: { minWidth: 0, maxWidth: "100%" }, children: [_jsx("div", { style: { display: "flex", gap: 8, overflowX: "auto" }, children: calendar }), _jsxs("div", { style: { ...row, paddingTop: 12, justifyContent: "space-between" }, children: [_jsx("div", { style: row, children: days > 0 && _jsxs(_Fragment, { children: [start, _jsx("span", { "aria-hidden": "true", children: "\u2013" }), end, _jsxs("span", { role: "status", style: { background: "var(--ui-faint)", padding: 8, borderRadius: 12 }, children: [days, " ", days === 1 ? "day" : "days", " selected"] })] }) }), _jsxs("div", { style: row, children: [_jsx(Button, { tone: "neutral", onClick: onCancel, children: "Cancel" }), _jsx(Button, { tone: "primary", disabled: days <= 0, onClick: onApply, children: "Apply" })] })] })] })] });
}
export function useScrollFade(distance = 24) {
    const [progress, setProgress] = useState(0);
    const onScroll = useCallback((event) => setProgress(Math.max(0, Math.min(1, event.currentTarget.scrollTop / Math.max(1, distance)))), [distance]);
    const reset = useCallback(() => setProgress(0), []);
    return { progress, onScroll, reset };
}
export function ScrollFade({ progress, surface = "var(--rx-bg)", className }) {
    const opacity = Math.max(0, Math.min(1, progress));
    const maskImage = "linear-gradient(black, transparent)";
    return _jsxs("div", { "aria-hidden": "true", "data-component": "ScrollFade", className: className, style: { pointerEvents: "none", position: "absolute", inset: "0 0 auto", height: 24, zIndex: 10 }, children: [[1, 4].map(blur => {
                const backdropFilter = "var(--ui-solid-none, blur(" + blur + "px))";
                return _jsx("div", { style: { position: "absolute", inset: "0 0 auto", height: blur === 1 ? 24 : 16,
                        opacity, backdropFilter, WebkitBackdropFilter: backdropFilter, maskImage, WebkitMaskImage: maskImage } }, blur);
            }), _jsx("div", { style: { position: "absolute", inset: 0, opacity, background: "var(--ui-solid-line, linear-gradient(" + surface + ", transparent))" } })] });
}
