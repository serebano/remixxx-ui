"use client";
// React form of the status block, progress, log block, step list, action bar, spinner, fact list, list foot, code check and command line.
// Each is the definition its DOM entry uses, rendered by React itself.
import * as React from "react";
import { react } from "./core.js";
import { definition as actionBar } from "./action-bar.js";
import { definition as codeCheck } from "./code-check.js";
import { definition as commandLine } from "./command-line.js";
import { definition as metricTilesPart } from "./metric-tiles.js";
import { definition as insightCardPart } from "./insight-card.js";
import { definition as routeFlowPart } from "./route-flow.js";
import { definition as noticeStripPart } from "./notice-strip.js";
import { actionsDefinition, checksDefinition, choicesDefinition, definition as welcomeLayoutPart } from "./welcome.js";
import { definition as actionCardPart } from "./action-card.js";
import { definition as shareSliderPart } from "./share-slider.js";
import { definition as resourceCardsPart } from "./resource-cards.js";
import { definition as annotationBarPart, buttonDefinition as annotationButtonPart, editorDefinition as annotationEditorPart, gripDefinition as annotationGripPart, inspectorDefinition as annotationInspectorPart, reviewDefinition as annotationReviewPart } from "./annotation.js";
import { definition as factList } from "./fact-list.js";
import { definition as listFoot } from "./list-foot.js";
import { view as logView, make as makeLog } from "./log-block.js";
import { definition as machineFooter } from "./machine-footer.js";
import { definition as progress } from "./progress.js";
import { definition as searchButton } from "./search-button.js";
import { definition as spinner } from "./spinner.js";
import { view as statusView, make as makeStatus, defaults as statusDefaults } from "./status-block.js";
import { definition as statusStrip } from "./status-strip.js";
import { definition as stepList } from "./step-list.js";

// The virtual list as a component, made once and only when a long log is opened. The definitions below are
// written out, not spread, so a bundler can drop the ones an app does not use.
let List;
const loadList = () => import("./virtual-list.js").then(module => List ||= react(module.definition, React));

export const LogBlock = /* @__PURE__ */ react({ view: logView, make: self => makeLog(self, loadList) }, React);
export const StatusBlock = /* @__PURE__ */ react({ view: statusView, make: self => makeStatus(self, LogBlock), defaults: statusDefaults }, React);
export const Progress = /* @__PURE__ */ react(progress, React);
export const StepList = /* @__PURE__ */ react(stepList, React);
export const ActionBar = /* @__PURE__ */ react(actionBar, React);
export const Spinner = /* @__PURE__ */ react(spinner, React);
export const FactList = /* @__PURE__ */ react(factList, React);
export const ListFoot = /* @__PURE__ */ react(listFoot, React);
export const CommandLine = /* @__PURE__ */ react(commandLine, React);
export const StatusStrip = /* @__PURE__ */ react(statusStrip, React);
export const SearchButton = /* @__PURE__ */ react(searchButton, React);
export const MachineFooter = /* @__PURE__ */ react(machineFooter, React);
export const MetricTiles = /* @__PURE__ */ react(metricTilesPart, React);
export const InsightCard = /* @__PURE__ */ react(insightCardPart, React);
export const RouteFlow = /* @__PURE__ */ react(routeFlowPart, React);
export const NoticeStrip = /* @__PURE__ */ react(noticeStripPart, React);
export const WelcomeLayout = /* @__PURE__ */ react(welcomeLayoutPart, React);
export const ActionCard = /* @__PURE__ */ react(actionCardPart, React);
export const ShareSlider = /* @__PURE__ */ react(shareSliderPart, React);
export const ResourceCards = /* @__PURE__ */ react(resourceCardsPart, React);
import { definition as capacityCardsPart } from "./capacity-cards.js";
export const CapacityCards = /* @__PURE__ */ react(capacityCardsPart, React);
import { definition as linkLinesPart } from "./link-lines.js";
export const LinkLines = /* @__PURE__ */ react(linkLinesPart, React);
import { definition as machinePanelPart } from "./machine-panel.js";
export const MachinePanel = /* @__PURE__ */ react(machinePanelPart, React);
import { definition as sizeStepsPart } from "./size-steps.js";
export const SizeSteps = /* @__PURE__ */ react(sizeStepsPart, React);
import { definition as pickListPart } from "./pick-list.js";
export const PickList = /* @__PURE__ */ react(pickListPart, React);
import { definition as zoomControlPart } from "./zoom.js";
// The state of the size is no component: the same functions as in the zoom entry, for an app that takes all from here.
export { zoomNext, zoomState, zoomStep, zoomSteps } from "./zoom.js";
export const ZoomControl = /* @__PURE__ */ react(zoomControlPart, React);
export const AnnotationBar = /* @__PURE__ */ react(annotationBarPart, React);
export const AnnotationButton = /* @__PURE__ */ react(annotationButtonPart, React);
export const AnnotationEditor = /* @__PURE__ */ react(annotationEditorPart, React);
export const AnnotationReview = /* @__PURE__ */ react(annotationReviewPart, React);
export const AnnotationGrip = /* @__PURE__ */ react(annotationGripPart, React);
export const AnnotationInspector = /* @__PURE__ */ react(annotationInspectorPart, React);
export const CodeCheck = /* @__PURE__ */ react(codeCheck, React);
export const ChoiceCards = /* @__PURE__ */ react(choicesDefinition, React);
export const WelcomeActions = /* @__PURE__ */ react(actionsDefinition, React);
// A command of a check is a CommandLine, copied through onCopy of the list, unless the caller draws its own.
export const CheckList = /* @__PURE__ */ react({ view: (p, h, self) => checksDefinition.view({ ...p, command: p.command || (item => h(CommandLine, { label: item.commandLabel || item.name, text: item.command, source: item.id, copyName: item.copyName, onCopy: p.onCopy })) }, h, self) }, React);
