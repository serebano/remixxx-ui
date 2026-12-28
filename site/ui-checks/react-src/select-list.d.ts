// For the build only: select-list.js and table-keys.js are parts inside the library and ship without types.
export function selectList(input: HTMLSelectElement, root: ParentNode, options?: { align?: "start" | "end" }): { refresh(): void; release(): void } | undefined;
