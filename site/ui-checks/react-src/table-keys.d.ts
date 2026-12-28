import type { KeyboardEvent } from "react";
export function tableKeys(body: HTMLTableSectionElement, options: {
  act(row: HTMLTableRowElement): boolean | void; at: { row: number; column: number }; resume: boolean;
}): { key(event: KeyboardEvent): void; settle(): void; release(): boolean };
