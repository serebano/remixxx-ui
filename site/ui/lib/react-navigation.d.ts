import { type ReactNode, type UIEvent } from "react";
import type { IconName } from "./index.js";
import "./held-key.js";
export declare function Choices<K extends string>({ panelId, label, value, options, onChange }: {
    panelId?: string;
    label: string;
    value: K;
    options: readonly {
        id: K;
        label: ReactNode;
    }[];
    onChange(id: K): void;
}): import("react").JSX.Element;
export type CommandResult = {
    id: string;
    group: string;
    label: string;
    glyph?: IconName;
    description?: string;
    onAction(): void;
};
/** Controlled search. The caller may interleave local navigation with server results. */
export declare function CommandPalette({ label, placeholder, value, onChange, items, emptyState, onClose }: {
    label: string;
    placeholder: string;
    value: string;
    onChange(value: string): void;
    items: readonly CommandResult[];
    emptyState: string;
    onClose(): void;
}): import("react").JSX.Element;
/** Preserve the host's locale, calendar arithmetic and keyboard handling. */
export declare function DateRangeControls<Value>({ presets, isSelected, onSelect, calendar, start, end, days, onCancel, onApply }: {
    presets: readonly {
        label: string;
        range: Value;
    }[];
    isSelected(range: Value): boolean;
    onSelect(range: Value): void;
    calendar: ReactNode;
    start?: ReactNode;
    end?: ReactNode;
    days: number;
    onCancel(): void;
    onApply(): void;
}): import("react").JSX.Element;
export declare function useScrollFade(distance?: number): {
    progress: number;
    onScroll: (event: UIEvent<HTMLElement>) => void;
    reset: () => void;
};
export declare function ScrollFade({ progress, surface, className }: {
    progress: number;
    surface?: string;
    className?: string;
}): import("react").JSX.Element;
