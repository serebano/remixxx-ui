"use client";
import * as React from "react";
import { react } from "./core.js";
import { sourceDefinition, factsDefinition, ringDefinition, panelDefinition, meterDefinition, factDefinition, chipDefinition, definition } from "./agent-field.js";

export const SourceButton = /* @__PURE__ */ react(sourceDefinition, React);
export const FactsLine = /* @__PURE__ */ react(factsDefinition, React);
export const UsageRing = /* @__PURE__ */ react(ringDefinition, React);
export const UsagePanel = /* @__PURE__ */ react(panelDefinition, React);
export const MeterRow = /* @__PURE__ */ react(meterDefinition, React);
export const FactRow = /* @__PURE__ */ react(factDefinition, React);
export const AttachmentChip = /* @__PURE__ */ react(chipDefinition, React);
export const AgentComposer = /* @__PURE__ */ react(definition, React);
