// For the build only: glyph.js is a part inside the library and ships without types.
import type { iconAttrs } from "./icons.js";
type Attrs = ReturnType<typeof iconAttrs>;
/** iconAttrs with the line as an attribute that reads the token, so a rule of the host wins. */
export function glyphAttrs(size?: number): Omit<Attrs, "style"> & { strokeWidth: string; style: Omit<Attrs["style"], "strokeWidth"> };
