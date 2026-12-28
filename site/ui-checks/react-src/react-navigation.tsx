"use client";
import { useCallback, useId, useLayoutEffect, useRef, useState, type KeyboardEvent, type ReactNode, type UIEvent } from "react";
import type { IconName } from "./index.js";
import { modal } from "./modal.js";
import { Button, Icon } from "./react.js";
import "./held-key.js";

// Provide panelId for tabbed content and label that panel with panelId + "-tab-" + value.
// Without panelId, render a radio group. Native buttons preserve Enter and Space activation.
export function Choices<K extends string>({ panelId, label, value, options, onChange }: {
  panelId?: string; label: string; value: K; options: readonly { id: K; label: ReactNode }[]; onChange(id: K): void;
}) {
  const tabs = !!panelId;
  const index = Math.max(0, options.findIndex(item => item.id === value));
  const navigate = (event: KeyboardEvent<HTMLButtonElement>, index: number) => {
    if (event.altKey || event.metaKey || event.ctrlKey || event.nativeEvent.isComposing) return;
    const count = options.length;
    const rtl = getComputedStyle(event.currentTarget).direction === "rtl";
    const next = {
      ArrowRight: index + (rtl ? -1 : 1), ArrowLeft: index + (rtl ? 1 : -1),
      ArrowUp: tabs ? undefined : index - 1, ArrowDown: tabs ? undefined : index + 1,
      Home: 0, End: count - 1,
    }[event.key];
    if (next === undefined) return;
    event.preventDefault();
    const target = (next + count) % count;
    (event.currentTarget.parentElement?.children[target] as HTMLElement)?.focus();
    if (target !== index) onChange(options[target].id);
  };
  return <div className="r-segments" style={{ minWidth: "max-content" }} role={tabs ? "tablist" : "radiogroup"} aria-label={label}>
    {options.map(({ id, label }, i) => {
      const selected = value === id;
      return <Button key={id} tone={selected ? "neutral" : "ghost"} className={selected ? "rr-choice" : undefined} tabIndex={i === index ? 0 : -1}
        {...(tabs ? { role: "tab", id: panelId + "-tab-" + id, "aria-selected": selected, "aria-controls": panelId }
          : { role: "radio", "aria-checked": selected })}
        onKeyDown={(event) => navigate(event, i)} onClick={() => onChange(id)}>{label}</Button>;
    })}
  </div>;
}

export type CommandResult = {
  id: string; group: string; label: string; glyph?: IconName; description?: string;
  onAction(): void;
};

/** Controlled search. The caller may interleave local navigation with server results. */
export function CommandPalette({ label, placeholder, value, onChange, items, emptyState, onClose }: {
  label: string; placeholder: string; value: string; onChange(value: string): void;
  items: readonly CommandResult[]; emptyState: string; onClose(): void;
}) {
  const uid = useId();
  const dialog = useRef<HTMLDialogElement>(null);
  const input = useRef<HTMLInputElement>(null);
  const [active, setActive] = useState<string>();
  const current = Math.max(0, items.findIndex(item => item.id === active));
  const rowId = (index: number) => uid + "-" + index;
  useLayoutEffect(() => {
    const sheet = dialog.current!;
    modal(sheet);
    input.current?.focus();
    return () => sheet.close();
  }, []);
  const select = (index: number) => {
    if (!items[index]) return;
    onClose();
    items[index].onAction();
  };
  const groups = new Map<string, number[]>();
  items.forEach(({ group }, index) => {
    if (!groups.has(group)) groups.set(group, []);
    groups.get(group)!.push(index);
  });
  const update = (next: string) => { setActive(undefined); onChange(next); };
  return <div className="rx2" style={{ display: "contents" }}>
    <dialog ref={dialog} className="r-spotlight" data-component="CommandPalette" aria-label={label}
      onCancel={event => { event.preventDefault(); event.stopPropagation(); onClose(); }}
      onKeyDown={event => {
        if (event.key === "Escape" && !event.nativeEvent.isComposing) {
          event.preventDefault(); event.stopPropagation(); onClose();
        }
      }}
      onClick={event => {
        if (event.target !== event.currentTarget) return;
        const rect = event.currentTarget.getBoundingClientRect();
        if (event.clientX < rect.left || event.clientX > rect.right || event.clientY < rect.top || event.clientY > rect.bottom) onClose();
      }}>
      <div style={{ display: "flex", alignItems: "center" }}>
        <input ref={input} className="r-spot-query" type="text" autoComplete="off" spellCheck={false}
          role="combobox" aria-autocomplete="list" aria-expanded="true" aria-controls={uid} aria-label={label}
          aria-activedescendant={items.length ? rowId(current) : undefined}
          value={value} placeholder={placeholder} onChange={event => update(event.currentTarget.value)}
          onKeyDown={event => {
            if (event.nativeEvent.isComposing || event.altKey || event.metaKey || event.ctrlKey || !items.length) return;
            if (event.key === "Enter") { event.preventDefault(); select(current); return; }
            const next = { ArrowDown: current + 1, ArrowUp: current - 1, Home: 0, End: items.length - 1,
              PageDown: current + 8, PageUp: current - 8 }[event.key];
            if (next === undefined) return;
            event.preventDefault();
            dialog.current!.dataset.keys = "";
            const i = event.key.startsWith("Page") ? Math.max(0, Math.min(next, items.length - 1)) : (next + items.length) % items.length;
            setActive(items[i].id);
            document.getElementById(rowId(i))?.scrollIntoView?.({ block: "nearest" });
          }} />
        {value && <Button tone="ghost" glyph="close" aria-label="Clear search"
          onClick={() => { update(""); input.current?.focus(); }} />}
      </div>
      <div className="r-spot-list" role="listbox" aria-label={label} id={uid}>
        {[...groups].map(([name, indices]) =>
          <div className="r-spot-group" key={name} role="group" aria-label={name}>
            <div aria-hidden="true" className="r-spot-caption">{name}</div>
            {indices.map(index => {
              const item = items[index];
              return <div key={item.id} className="r-spot-row" role="option" id={rowId(index)} aria-selected={current === index}
                onMouseMove={() => { delete dialog.current!.dataset.keys; setActive(item.id); }} onMouseDown={event => event.preventDefault()} onClick={() => select(index)}>
                {item.glyph && <Icon name={item.glyph} size={16} />}
                <span className="r-spot-title">{item.label}</span>
                {item.description && <span className="r-spot-hint">{item.description}</span>}
              </div>;
            })}
          </div>)}
        {!items.length && <div className="r-spot-empty" role="status">{emptyState}</div>}
      </div>
      <div className="r-spot-filters" aria-hidden="true"><kbd>↑ ↓</kbd> Navigate <kbd>↵</kbd> Select <kbd>Esc</kbd> Close</div>
    </dialog>
  </div>;
}

/** Preserve the host's locale, calendar arithmetic and keyboard handling. */
export function DateRangeControls<Value>({ presets, isSelected, onSelect, calendar, start, end, days, onCancel, onApply }: {
  presets: readonly { label: string; range: Value }[];
  isSelected(range: Value): boolean; onSelect(range: Value): void;
  calendar: ReactNode; start?: ReactNode; end?: ReactNode; days: number;
  onCancel(): void; onApply(): void;
}) {
  const row = { display: "flex", alignItems: "center", gap: 10, flexWrap: "wrap" } as const;
  return <div data-component="DateRangeControls" style={{ display: "flex", flexWrap: "wrap", gap: 12, padding: 12, maxWidth: "calc(100vw - 20px)" }}>
    <div style={{ display: "flex", flexDirection: "column", width: 118, gap: 6 }}>
      {presets.map(({ label, range }) => {
        const selected = isSelected(range);
        return <Button key={label} onClick={() => onSelect(range)} aria-pressed={selected}
          tone={selected ? "neutral" : "ghost"}>{label}</Button>;
      })}
    </div>
    <div style={{ minWidth: 0, maxWidth: "100%" }}>
      <div style={{ display: "flex", gap: 8, overflowX: "auto" }}>{calendar}</div>
      <div style={{ ...row, paddingTop: 12, justifyContent: "space-between" }}>
        <div style={row}>
          {days > 0 && <>{start}<span aria-hidden="true">–</span>{end}
            <span role="status" style={{ background: "var(--ui-faint)", padding: 8, borderRadius: 12 }}>
              {days} {days === 1 ? "day" : "days"} selected
            </span></>}
        </div>
        <div style={row}>
          <Button tone="neutral" onClick={onCancel}>Cancel</Button>
          <Button tone="primary" disabled={days <= 0} onClick={onApply}>Apply</Button>
        </div>
      </div>
    </div>
  </div>;
}

export function useScrollFade(distance = 24) {
  const [progress, setProgress] = useState(0);
  const onScroll = useCallback((event: UIEvent<HTMLElement>) =>
    setProgress(Math.max(0, Math.min(1, event.currentTarget.scrollTop / Math.max(1, distance)))), [distance]);
  const reset = useCallback(() => setProgress(0), []);
  return { progress, onScroll, reset };
}

export function ScrollFade({ progress, surface = "var(--rx-bg)", className }: {
  progress: number; surface?: string; className?: string;
}) {
  const opacity = Math.max(0, Math.min(1, progress));
  const maskImage = "linear-gradient(black, transparent)";
  return <div aria-hidden="true" data-component="ScrollFade" className={className}
    style={{ pointerEvents: "none", position: "absolute", inset: "0 0 auto", height: 24, zIndex: 10 }}>
    {[1, 4].map(blur => {
      const backdropFilter = "var(--ui-solid-none, blur(" + blur + "px))";
      return <div key={blur} style={{ position: "absolute", inset: "0 0 auto", height: blur === 1 ? 24 : 16,
        opacity, backdropFilter, WebkitBackdropFilter: backdropFilter, maskImage, WebkitMaskImage: maskImage }} />;
    })}
    <div style={{ position: "absolute", inset: 0, opacity, background: "var(--ui-solid-line, linear-gradient(" + surface + ", transparent))" }} />
  </div>;
}
