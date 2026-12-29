// BrandMark shares one view between the DOM and React. The caller supplies the asset.
import { dom } from './core.js'
import { glyph } from './glyph.js'
import { cls, rootRef } from './spinner.js'

// A cached image can finish before React hydrates. Readiness belongs to that image
// alone so a late event from a previous source cannot hide the new fallback.
function ready(image) {
  if (image?.complete) image.toggleAttribute('data-ready', image.naturalWidth > 0)
}
const loaded = event => { event.currentTarget.setAttribute('data-ready', '') }
const failed = event => { event.currentTarget.removeAttribute('data-ready') }

function view(p, h, self) {
  const label = p.label?.trim()
  const src = p.src?.trim()
  return h('span', {
    ref: rootRef(p, self), id: p.id, className: cls('ui-brand-mark', p), 'data-component': 'BrandMark',
    'data-background': p.background, 'data-padding': p.padding,
    role: label ? 'img' : undefined, 'aria-label': label || undefined, 'aria-hidden': label ? undefined : 'true',
  },
    src ? h('img', {
      key: src, ref: ready, className: 'ui-brand-mark-image', alt: '', draggable: 'false', decoding: 'async',
      onLoad: loaded, onError: failed, src,
    }) : null,
    h('span', { className: 'ui-brand-mark-fallback' }, glyph(h, p.fallback ?? 'image', 20)))
}

export const definition = { view, defaults: { background: 'white', padding: 5, fallback: 'image' } }
export const brandMark = /* @__PURE__ */ dom(definition)
