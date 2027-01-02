"use client";
import * as React from "react";
import type { ComponentPropsWithoutRef, ReactNode } from "react";
import { createPortal } from "react-dom";
import { toast as send, toasterFor } from "./toast.js";
import type { IconName, StatusTone } from "./index.js";
import { Button, Icon } from "./react.js";

export function StatusDot({ color = "green", className = "", ...props }: Omit<ComponentPropsWithoutRef<"span">, "color"> & {
  color?: "green" | "yellow" | "indigo" | "red" | "neutral";
}) {
  return <span {...props} data-component="StatusDot" data-color={color} className={"rr-dot " + className}
    role={props["aria-label"] ? "img" : undefined} aria-hidden={!props["aria-label"] || undefined} />;
}
export function Kbd({ className = "", ...props }: ComponentPropsWithoutRef<"kbd">) {
  return <kbd {...props} className={"rr-key " + className} data-component="Kbd" />;
}
/** Not for Remixxx surfaces: there the one sign of unknown waiting is the mark of the library (spinner), in the middle of the area that loads. No part of this library draws a skeleton by itself. */
export function Skeleton({ shape = "rect", className = "", ...props }: ComponentPropsWithoutRef<"span"> & {
  shape?: "rect" | "text" | "circle";
}) {
  return <span {...props} aria-hidden="true" data-component="Skeleton" data-shape={shape}
    className={"rr-skeleton " + className} />;
}
/** Not for Remixxx surfaces: there the one sign of unknown waiting is the mark of the library (spinner), in the middle of the area that loads. No part of this library draws a skeleton by itself. */
export function SkeletonText({ lines = 3, label = "Loading", picture = false, layout, className = "" }: {
  lines?: number; label?: string;
  /** Each row is a disc of 32 and two bars, as people or notifications that load. @default false */
  picture?: boolean;
  /** Blocks in place of bars: `lines` cards or small tiles side by side, or lines of 52 cells. */
  layout?: "cards" | "tiles" | "grid";
  className?: string;
}) {
  const count = Math.max(1, Math.min(50, Math.floor(lines)));
  if (layout !== undefined && !["cards", "tiles", "grid"].includes(layout)) throw new RangeError("Expected cards, tiles or grid");
  // Blocks in place of bars, in the markup of skeleton() of the DOM form. A layout wins over the picture rows, as there.
  if (layout) return <div role="status" aria-label={label} data-component="SkeletonText" data-rows={layout} className={"rd-skeleton " + className}>
    <p className="rd-said">{label}</p>
    {Array.from({ length: layout === "grid" ? count * 52 : count }, (_, index) => <i key={index} aria-hidden="true" />)}
  </div>;
  // With a picture each row is a disc and two bars, in the markup of skeleton() of the DOM form.
  if (picture) return <div role="status" aria-label={label} data-component="SkeletonText" data-rows="picture" className={"rd-skeleton " + className}>
    <p className="rd-said">{label}</p>
    {Array.from({ length: count }, (_, index) => <div key={index} className="rd-skeleton-row" aria-hidden="true"><i /><span /><span /></div>)}
  </div>;
  return <div role="status" aria-label={label} data-component="SkeletonText" className={"rd-skeleton " + className}>
    <p className="rd-said">{label}</p>
    {Array.from({ length: count }, (_, index) => <Skeleton key={index} shape="text" />)}
  </div>;
}

type NoticeID = string | number;
export type ToastOptions = {
  id?: NoticeID; icon?: IconName; status?: StatusTone | "info"; duration?: number;
  description?: ReactNode; dismissible?: boolean;
};
// The store is the one of toast.js, shared with the DOM form and with react-dialogs.
function dismiss(id?: NoticeID) {
  send.dismiss(id == null ? undefined : String(id));
}
function enqueue(title: ReactNode, options: ToastOptions = {}): NoticeID {
  return send({
    id: options.id == null ? undefined : String(options.id), tone: options.status, title, text: options.description,
    glyph: options.icon, duration: options.duration, dismissible: options.dismissible,
  } as never);
}
const withTone = (status: ToastOptions["status"]) => (title: ReactNode, options?: ToastOptions) =>
  enqueue(title, { ...options, status });
export const toast = /* @__PURE__ */ Object.assign(enqueue, {
  dismiss, success: /* @__PURE__ */ withTone("success"), error: /* @__PURE__ */ withTone("error"),
  info: /* @__PURE__ */ withTone("info"), warning: /* @__PURE__ */ withTone("warning"),
});

export function Toast({ title, description, status = "info", icon, dismissible = true, onDismiss }:
  ToastOptions & { title: ReactNode; onDismiss(): void }) {
  const glyph = icon ?? (status === "success" ? "circleCheck" : status === "info" ? "info" : status === "error" ? "stopSign" : "alert");
  return <div className="rr-toast" data-component="Toast" role={status === "error" ? "alert" : "status"}>
    <span data-tone={status}><Icon name={glyph} size={16} /></span>
    <div style={{ minWidth: 0, flex: 1 }}><strong>{title}</strong>
      {description != null && <div className="rr-note">{description}</div>}
    </div>
    {dismissible && <Button tone="ghost" glyph="close" aria-label="Dismiss" onClick={onDismiss} />}
  </div>;
}

const Region = /* @__PURE__ */ toasterFor(React, createPortal);
/** A thin view over the toaster of toast.js: up to eight toasts on screen, the others wait. */
export function Toaster({ position = "bottom-end", label }: {
  position?: "top-start" | "top-end" | "bottom-start" | "bottom-end"; label?: string;
}) {
  return <Region max={8} queue={24} position={position} {...(label ? { labels: { notifications: label } } : null)} />;
}
