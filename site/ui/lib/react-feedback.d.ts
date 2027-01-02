import * as React from "react";
import type { ComponentPropsWithoutRef, ReactNode } from "react";
import type { IconName, StatusTone } from "./index.js";
export declare function StatusDot({ color, className, ...props }: Omit<ComponentPropsWithoutRef<"span">, "color"> & {
    color?: "green" | "yellow" | "indigo" | "red" | "neutral";
}): React.JSX.Element;
export declare function Kbd({ className, ...props }: ComponentPropsWithoutRef<"kbd">): React.JSX.Element;
/** Not for Remixxx surfaces: there the one sign of unknown waiting is the mark of the library (spinner), in the middle of the area that loads. No part of this library draws a skeleton by itself. */
export declare function Skeleton({ shape, className, ...props }: ComponentPropsWithoutRef<"span"> & {
    shape?: "rect" | "text" | "circle";
}): React.JSX.Element;
/** Not for Remixxx surfaces: there the one sign of unknown waiting is the mark of the library (spinner), in the middle of the area that loads. No part of this library draws a skeleton by itself. */
export declare function SkeletonText({ lines, label, picture, layout, className }: {
    lines?: number;
    label?: string;
    /** Each row is a disc of 32 and two bars, as people or notifications that load. @default false */
    picture?: boolean;
    /** Blocks in place of bars: `lines` cards or small tiles side by side, or lines of 52 cells. */
    layout?: "cards" | "tiles" | "grid";
    className?: string;
}): React.JSX.Element;
type NoticeID = string | number;
export type ToastOptions = {
    id?: NoticeID;
    icon?: IconName;
    status?: StatusTone | "info";
    duration?: number;
    description?: ReactNode;
    dismissible?: boolean;
};
declare function dismiss(id?: NoticeID): void;
declare function enqueue(title: ReactNode, options?: ToastOptions): NoticeID;
export declare const toast: typeof enqueue & {
    dismiss: typeof dismiss;
    success: (title: ReactNode, options?: ToastOptions) => NoticeID;
    error: (title: ReactNode, options?: ToastOptions) => NoticeID;
    info: (title: ReactNode, options?: ToastOptions) => NoticeID;
    warning: (title: ReactNode, options?: ToastOptions) => NoticeID;
};
export declare function Toast({ title, description, status, icon, dismissible, onDismiss }: ToastOptions & {
    title: ReactNode;
    onDismiss(): void;
}): React.JSX.Element;
/** A thin view over the toaster of toast.js: up to eight toasts on screen, the others wait. */
export declare function Toaster({ position, label }: {
    position?: "top-start" | "top-end" | "bottom-start" | "bottom-end";
    label?: string;
}): React.JSX.Element;
export {};
