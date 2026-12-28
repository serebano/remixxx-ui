// An ID chosen by the host as part of an element ID. aria-controls and aria-labelledby are lists separated by spaces, so
// everything but letters, digits, - and _ is written as its code between two dots. Two IDs never become the same text.
export const idPart = id => String(id).replace(/[^\w-]/gu, char => '.' + char.codePointAt(0).toString(16) + '.')
// The ID of the element that shows a tab's content. The tab strip points at it with aria-controls and the
// pane group gives it to the content it holds, so the ID stays the same when a tab moves to another strip.
export const panelId = tab => 'ui-panel-' + idPart(tab)
