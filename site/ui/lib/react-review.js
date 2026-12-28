"use client";
// React form of the review desk: the definition its DOM entry uses, rendered by React itself. An entry of its own, so that
// react-shell does not grow by it for every host.
import * as React from "react";
import { react } from "./core.js";
import { definition as menu } from "./menu.js";
import { make, view } from "./review.js";

const Menu = /* @__PURE__ */ react(menu, React);
export const ReviewDesk = /* @__PURE__ */ react({ view, make: self => make(self, Menu), defaults: { items: [] } }, React);
