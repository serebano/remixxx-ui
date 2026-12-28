"use client";
import {
  createContext, useContext, useId, useLayoutEffect, useRef,
  type ComponentPropsWithoutRef, type ReactNode, type RefObject,
} from "react";
import { modal } from "./modal.js";
import { Button } from "./react.js";
import "./held-key.js";

type Open = { isOpen: boolean; onOpenChange(open: boolean): void; children: ReactNode };
type Menu = Open & {
  id: string; trigger: RefObject<HTMLButtonElement | null>; panel: RefObject<HTMLDivElement | null>;
  edge: RefObject<"first" | "last" | null>;
};
const MenuContext = createContext<Menu | null>(null);

function useMenu() {
  const menu = useContext(MenuContext);
  if (!menu) throw new Error("Use menu controls inside Dropdown");
  return menu;
}
function items(panel: HTMLElement) {
  return Array.from(panel.querySelectorAll<HTMLButtonElement>('button[role^="menuitem"]:not(:disabled)'));
}
function focusEdge(panel: HTMLElement, edge: "first" | "last" | null) {
  const available = items(panel);
  const selected = !edge && available.find(node => node.getAttribute("aria-checked") === "true");
  (selected || available[edge === "last" ? available.length - 1 : 0] || panel).focus();
}

export function Dropdown(props: Open) {
  const trigger = useRef<HTMLButtonElement>(null);
  const panel = useRef<HTMLDivElement>(null);
  const edge = useRef<"first" | "last" | null>(null);
  const id = useId();
  return <MenuContext.Provider value={{ ...props, id, trigger, panel, edge }}>{props.children}</MenuContext.Provider>;
}

export function DropdownTrigger({ onClick, onKeyDown, ...props }: ComponentPropsWithoutRef<"button">) {
  const { id, trigger, panel, edge, isOpen, onOpenChange } = useMenu();
  return <button {...props} type="button" ref={trigger} aria-haspopup="menu"
    aria-expanded={isOpen} aria-controls={isOpen ? id : undefined} data-component="DropdownTrigger"
    onClick={event => {
      onClick?.(event);
      if (!event.defaultPrevented) { edge.current = null; onOpenChange(!isOpen); }
    }}
    onKeyDown={event => {
      onKeyDown?.(event);
      if (event.defaultPrevented || (event.key !== "ArrowDown" && event.key !== "ArrowUp")) return;
      event.preventDefault();
      edge.current = event.key === "ArrowUp" ? "last" : "first";
      if (isOpen && panel.current) focusEdge(panel.current, edge.current);
      else onOpenChange(true);
    }} />;
}

type Placement = "top start" | "bottom start" | "top end" | "bottom end";
function positionMenu(trigger: HTMLButtonElement, panel: HTMLDivElement, placement: Placement) {
  const box = trigger.getBoundingClientRect();
  const viewport = window.visualViewport;
  const width = viewport?.width ?? window.innerWidth, height = viewport?.height ?? window.innerHeight;
  const top = viewport?.offsetTop ?? 0, left = viewport?.offsetLeft ?? 0;
  const above = box.top - top - 12, below = top + height - box.bottom - 12;
  const up = placement.startsWith("top") ? above >= panel.scrollHeight || above >= below
    : below < panel.scrollHeight && above > below;
  panel.style.maxHeight = Math.max(32, up ? above : below) + "px";
  panel.style.maxWidth = Math.max(32, width - 16) + "px";
  const alignRight = placement.endsWith("end") !== (getComputedStyle(trigger).direction === "rtl");
  const x = alignRight ? box.right - panel.offsetWidth : box.left;
  panel.style.left = Math.max(left + 8, Math.min(x, left + width - panel.offsetWidth - 8)) + "px";
  panel.style.top = Math.max(top + 8, up ? box.top - panel.offsetHeight - 4 : box.bottom + 4) + "px";
}

export function DropdownPopover({ placement = "bottom start", variant, className = "", children, ...props }: {
  placement?: Placement; variant?: "compact" | "default"; className?: string; children: ReactNode; "aria-label": string;
}) {
  const { id, isOpen, onOpenChange, trigger, panel, edge } = useMenu();
  const change = useRef(onOpenChange);
  const typing = useRef({ text: "", time: 0 });
  useLayoutEffect(() => { change.current = onOpenChange; });
  useLayoutEffect(() => {
    const button = trigger.current, menu = panel.current;
    if (!isOpen || !button || !menu) return;
    // Native top layer keeps the menu inside its owning dialog and outside any clipping scroller.
    // Some hosts hide [popover] in their default stylesheet without implementing the API.
    // Opt in only when the panel can both enter and leave the top layer.
    const native = typeof menu.showPopover === "function" && typeof menu.hidePopover === "function";
    if (native) {
      menu.setAttribute("popover", "manual");
      menu.showPopover();
    } else {
      menu.removeAttribute("popover");
    }
    const position = () => positionMenu(button, menu, placement);
    position();
    focusEdge(menu, edge.current);
    edge.current = null;
    const outside = (e: Event) => {
      const path = e.composedPath();
      if (!path.includes(menu) && !path.includes(button)) change.current(false);
    };
    const scroll = (e: Event) => { if (!menu.contains(e.target as Node)) position(); };
    document.addEventListener("pointerdown", outside, true);
    document.addEventListener("focusin", outside, true);
    window.addEventListener("resize", position);
    window.addEventListener("scroll", scroll, true);
    window.visualViewport?.addEventListener("resize", position);
    return () => {
      document.removeEventListener("pointerdown", outside, true);
      document.removeEventListener("focusin", outside, true);
      window.removeEventListener("resize", position);
      window.removeEventListener("scroll", scroll, true);
      window.visualViewport?.removeEventListener("resize", position);
      if (native && menu.matches(":popover-open")) menu.hidePopover();
    };
  }, [isOpen, trigger, panel, edge, placement]);
  if (!isOpen) return null;
  return <div {...props} role="menu" id={id} tabIndex={-1} ref={panel}
    className={"rs-root rs-float rr-menu " + className} data-variant={variant} data-component="Dropdown"
    onKeyDown={event => {
      if (event.altKey || event.ctrlKey || event.metaKey || event.nativeEvent.isComposing) return;
      if (event.key === "Escape" || event.key === "Tab") {
        if (event.key === "Escape") event.preventDefault();
        event.stopPropagation();
        trigger.current?.focus();
        onOpenChange(false);
        return;
      }
      const nodes = items(event.currentTarget);
      if (!nodes.length) return;
      const index = nodes.indexOf(document.activeElement as HTMLButtonElement);
      let next: number | undefined;
      if (event.key === "ArrowUp") next = index - 1;
      if (event.key === "ArrowDown") next = index + 1;
      if (event.key === "Home") next = 0;
      if (event.key === "End") next = nodes.length - 1;
      if (event.key.length === 1 && event.key !== " ") {
        const now = Date.now(), previous = typing.current;
        const text = (now - previous.time > 600 ? "" : previous.text) + event.key.toLocaleLowerCase();
        typing.current = { text, time: now };
        for (let n = 1; n <= nodes.length; n++) {
          const i = (index + n) % nodes.length;
          if (nodes[i].textContent?.trim().toLocaleLowerCase().startsWith(text)) { next = i; break; }
        }
      }
      if (next == null) return;
      event.preventDefault();
      nodes[(next + nodes.length) % nodes.length].focus();
    }}>{children}</div>;
}

export function DropdownGroup({ label, children }: { label?: ReactNode; children: ReactNode }) {
  const id = useId();
  return <div role="group" aria-labelledby={label != null ? id : undefined}>
    {label != null && <div id={id} className="rr-group-title">{label}</div>}{children}
  </div>;
}
export function DropdownDivider() { return <hr role="separator" className="rr-divider" />; }
export function DropdownItem({ selected, onSelect, className = "", children, ...props }:
  Omit<ComponentPropsWithoutRef<"button">, "onSelect" | "onClick"> & { selected?: boolean; onSelect(): void }) {
  const { trigger, onOpenChange } = useMenu();
  return <button {...props} type="button" role={selected == null ? "menuitem" : "menuitemradio"}
    aria-checked={selected} tabIndex={-1} className={"rr-item " + className}
    onClick={() => { trigger.current?.focus(); onOpenChange(false); onSelect(); }}>{children}</button>;
}

type DrawerProps = Open & {
  placement?: "start" | "end"; size?: "sm" | "md" | "lg"; className?: string;
  overlayClassName?: string; "aria-label"?: string;
};
const DrawerContext = createContext<{ id: string; close(): void } | null>(null);
export function Drawer({ isOpen, onOpenChange, placement = "end", size = "md", children,
  className = "", overlayClassName = "", "aria-label": label }: DrawerProps) {
  const panel = useRef<HTMLDialogElement>(null);
  const id = useId();
  const close = () => onOpenChange(false);
  useLayoutEffect(() => {
    if (!isOpen || !panel.current) return;
    const dialog = panel.current;
    const previous = document.activeElement;
    modal(dialog);
    return () => {
      const restore = dialog.contains(document.activeElement) || document.activeElement === document.body;
      dialog.close();
      if (restore && previous instanceof HTMLElement && previous.isConnected) previous.focus({ preventScroll: true });
    };
  }, [isOpen]);
  if (!isOpen) return null;
  return <DrawerContext.Provider value={{ id, close }}>
    <dialog ref={panel} aria-label={label} aria-labelledby={label ? undefined : id} data-component="Drawer"
      data-side={placement} className={"rr-overlay " + overlayClassName}
      onKeyDown={e => {
        if (e.key !== "Escape" || e.defaultPrevented || e.nativeEvent.isComposing ||
            (e.target as Element).closest("dialog") !== e.currentTarget) return;
        e.preventDefault(); e.stopPropagation(); close();
      }}
      onCancel={e => {
        if (e.currentTarget !== e.target) return;
        e.preventDefault(); e.stopPropagation(); close();
      }}
      onClick={e => {
        if (e.target === e.currentTarget) { e.stopPropagation(); close(); }
      }}>
      <div data-size={size} className={"rr-drawer " + className}>{children}</div>
    </dialog>
  </DrawerContext.Provider>;
}
export function DrawerHeader({ title, description, children, className = "" }: {
  title: ReactNode; description?: ReactNode; children?: ReactNode; className?: string;
}) {
  const drawer = useContext(DrawerContext);
  return <header className={"rr-drawer-heading " + className}>
    <div style={{ minWidth: 0, flex: 1 }}><h2 id={drawer?.id}>{title}</h2>{description}{children}</div>
    <Button glyph="close" tone="ghost" aria-label="Close" onClick={() => drawer?.close()} />
  </header>;
}
export function DrawerBody({ className = "", ...props }: ComponentPropsWithoutRef<"div">) {
  return <div {...props} className={"rr-drawer-body " + className} />;
}
