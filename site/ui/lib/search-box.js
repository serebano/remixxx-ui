// The one frame of a search field: a label around a sign, the input and what stands after it, such as a button for clearing.
// The same through createElement of React and through a DOM factory. Its look is .r-search in ui.css.
export const searchBox = (h, attributes, ...parts) =>
  h('label', { ...attributes, className: ('r-search ' + (attributes.className ?? '')).trim(), 'data-component': 'SearchField' }, ...parts)
