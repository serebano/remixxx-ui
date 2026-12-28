"use client";
// React form of the directory page, the head of an entry, a section, the list of entries and the example prompts.
// Each is the definition its DOM entry uses, rendered by React itself.
import * as React from "react";
import { react } from "./core.js";
import { headDefinition, listDefinition, pageDefinition, promptsDefinition, sectionDefinition } from "./directory.js";

export const DirectoryPage = /* @__PURE__ */ react(pageDefinition, React);
export const DirectoryHead = /* @__PURE__ */ react(headDefinition, React);
export const DirectorySection = /* @__PURE__ */ react(sectionDefinition, React);
export const DirectoryList = /* @__PURE__ */ react(listDefinition, React);
export const DirectoryPrompts = /* @__PURE__ */ react(promptsDefinition, React);
