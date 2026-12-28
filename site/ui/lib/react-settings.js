"use client";
// React form of the settings page, its header bar, sections, rows, texts, table and usage bar, and of the app page,
// its section and the item list.
// Each is the definition its DOM entry uses, rendered by React itself.
import * as React from "react";
import { react } from "./core.js";
import { listDefinition, pageDefinition as appPage, sectionDefinition as appSection } from "./page.js";
import { groupDefinition, headerDefinition, introDefinition, outputDefinition, pageDefinition, rowDefinition, sectionDefinition, splitDefinition, tableDefinition, textDefinition, usageDefinition } from "./settings.js";

export const SettingsPage = /* @__PURE__ */ react(pageDefinition, React);
export const SettingsHeader = /* @__PURE__ */ react(headerDefinition, React);
export const SettingsSection = /* @__PURE__ */ react(sectionDefinition, React);
export const SettingsRow = /* @__PURE__ */ react(rowDefinition, React);
export const SettingsText = /* @__PURE__ */ react(textDefinition, React);
export const SettingsTable = /* @__PURE__ */ react(tableDefinition, React);
export const SettingsSplit = /* @__PURE__ */ react(splitDefinition, React);
export const SettingsIntro = /* @__PURE__ */ react(introDefinition, React);
export const SettingsUsage = /* @__PURE__ */ react(usageDefinition, React);
export const SettingsGroup = /* @__PURE__ */ react(groupDefinition, React);
export const SettingsOutput = /* @__PURE__ */ react(outputDefinition, React);
export const Page = /* @__PURE__ */ react(appPage, React);
export const PageSection = /* @__PURE__ */ react(appSection, React);
export const ItemList = /* @__PURE__ */ react(listDefinition, React);
