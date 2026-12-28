import { type ComponentPropsWithoutRef, type ReactNode } from "react";
import "./held-key.js";
type Open = {
    isOpen: boolean;
    onOpenChange(open: boolean): void;
    children: ReactNode;
};
export declare function Dropdown(props: Open): import("react").JSX.Element;
export declare function DropdownTrigger({ onClick, onKeyDown, ...props }: ComponentPropsWithoutRef<"button">): import("react").JSX.Element;
type Placement = "top start" | "bottom start" | "top end" | "bottom end";
export declare function DropdownPopover({ placement, variant, className, children, ...props }: {
    placement?: Placement;
    variant?: "compact" | "default";
    className?: string;
    children: ReactNode;
    "aria-label": string;
}): import("react").JSX.Element | null;
export declare function DropdownGroup({ label, children }: {
    label?: ReactNode;
    children: ReactNode;
}): import("react").JSX.Element;
export declare function DropdownDivider(): import("react").JSX.Element;
export declare function DropdownItem({ selected, onSelect, className, children, ...props }: Omit<ComponentPropsWithoutRef<"button">, "onSelect" | "onClick"> & {
    selected?: boolean;
    onSelect(): void;
}): import("react").JSX.Element;
type DrawerProps = Open & {
    placement?: "start" | "end";
    size?: "sm" | "md" | "lg";
    className?: string;
    overlayClassName?: string;
    "aria-label"?: string;
};
export declare function Drawer({ isOpen, onOpenChange, placement, size, children, className, overlayClassName, "aria-label": label }: DrawerProps): import("react").JSX.Element | null;
export declare function DrawerHeader({ title, description, children, className }: {
    title: ReactNode;
    description?: ReactNode;
    children?: ReactNode;
    className?: string;
}): import("react").JSX.Element;
export declare function DrawerBody({ className, ...props }: ComponentPropsWithoutRef<"div">): import("react").JSX.Element;
export {};
