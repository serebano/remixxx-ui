// A small document for node --test: enough of the DOM for core.js and the shell components, and it counts
// the work they do (elements made, nodes inserted, listeners, scroll position reads). Not a browser:
// layout comes from the test, through scrollTop and through ResizeObserver entries it delivers by hand.
// count.tallest is the height the engine stops at: scrollHeight answers with it.
export function tinyDom() {
  const count = { created: 0, inserted: 0, listeners: 0, scrollReads: 0, frames: [], tallest: 33554428 }
  const observers = new Set
  class Node {
    parentNode = null; childNodes = []
    get nextSibling() { const all = this.parentNode?.childNodes; return all ? all[all.indexOf(this) + 1] ?? null : null }
    get isConnected() { let node = this; while (node.parentNode) node = node.parentNode; return node === doc.body }
    get ownerDocument() { return doc }
    remove() { const all = this.parentNode?.childNodes; if (all) all.splice(all.indexOf(this), 1); this.parentNode = null }
    contains(other) { for (let node = other; node; node = node.parentNode) if (node === this) return true; return false }
  }
  class Text extends Node {
    nodeType = 3
    constructor(data) { super(); this.data = data }
    get textContent() { return this.data }
  }
  class Element extends Node {
    nodeType = 1; attributes = new Map; listeners = new Map; _top = 0
    constructor(name) {
      super(); this.localName = name; count.created++
      const css = this.css = new Map
      this.style = new Proxy({ setProperty: (key, value) => css.set(key, value), removeProperty: key => css.delete(key) }, {
        set: (target, key, value) => (value === '' ? css.delete(key) : css.set(key, value), true), get: (target, key) => target[key] ?? css.get(key) ?? '' })
      this.dataset = new Proxy({}, { get: (_, key) => this.attributes.get('data-' + key), set: (_, key, value) => (this.attributes.set('data-' + key, String(value)), true) })
    }
    get id() { return this.attributes.get('id') ?? '' }
    get tabIndex() { return +(this.attributes.get('tabindex') ?? -1) }
    get scrollTop() { count.scrollReads++; return this._top }
    get scrollHeight() { return count.tallest }
    set scrollTop(value) { this._top = value }
    get children() { return this.childNodes.filter(node => node.nodeType === 1) }
    get firstChild() { return this.childNodes[0] ?? null }
    get classList() { return { add: name => { this.className = this.className ? this.className + ' ' + name : name }, contains: name => (' ' + (this.className || '') + ' ').includes(' ' + name + ' ') } }
    get lastChild() { return this.childNodes[this.childNodes.length - 1] ?? null }
    get firstElementChild() { return this.children[0] ?? null }
    get textContent() { return this.childNodes.map(node => node.textContent).join('') }
    set textContent(value) { this.replaceChildren(...value === '' ? [] : [String(value)]) }
    setAttribute(key, value) { this.attributes.set(key, String(value)) }
    getAttribute(key) { return this.attributes.get(key) ?? null }
    removeAttribute(key) { this.attributes.delete(key) }
    hasAttribute(key) { return this.attributes.has(key) }
    toggleAttribute(key) { const on = !this.attributes.has(key); on ? this.attributes.set(key, '') : this.attributes.delete(key); return on }
    insertBefore(node, before) { node.remove(); node.parentNode = this; this.childNodes.splice(before ? this.childNodes.indexOf(before) : this.childNodes.length, 0, node); count.inserted++; return node }
    appendChild(node) { return this.insertBefore(node, null) }
    replaceChildren(...nodes) { for (const node of [...this.childNodes]) node.remove(); this.append(...nodes) }
    append(...nodes) { for (const node of nodes) this.appendChild(typeof node === 'string' ? new Text(node) : node) }
    addEventListener(type, fn, options) {
      const list = this.listeners.get(type) ?? this.listeners.set(type, []).get(type)
      list.push(fn); count.listeners++
      options?.signal?.addEventListener('abort', () => { list.splice(list.indexOf(fn), 1); count.listeners-- })
    }
    dispatchEvent(event) {
      event.target ??= this
      for (let node = this; node; node = node.parentNode) for (const fn of [...node.listeners?.get(event.type) ?? []]) fn.call(node, event)
      if (this.isConnected) for (const fn of [...doc.listeners.get(event.type) ?? []]) fn.call(doc, event)
      return !event.defaultPrevented
    }
    focus() {
      const before = doc.activeElement
      if (before === this) return
      doc.activeElement = this
      before?.dispatchEvent?.({ type: 'focusout', target: before, relatedTarget: this })
      this.dispatchEvent({ type: 'focusin', target: this, relatedTarget: before })
    }
    querySelector(selector) {
      const [, key, value] = selector.match(/^\[([\w-]+)="(.*)"\]$/)
      const find = node => node.nodeType !== 1 ? null : node !== this && node.attributes.get(key) === value ? node : node.childNodes.reduce((hit, kid) => hit ?? find(kid), null)
      return find(this)
    }
    // The rectangle a test gave the element.
    getBoundingClientRect() { return this.rect ?? { left: 0, top: 0, right: 0, bottom: 0, width: 0, height: 0 } }
    // Markup as React's server renderer writes it, so the two forms can be compared as text.
    get outerHTML() {
      const escape = text => String(text).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;')
      const style = [...this.css].map(([key, value]) => key.replace(/^[a-z]+[A-Z]/, part => part) + ':' + value).join(';')
      const attrs = [...this.attributes].map(([key, value]) => ` ${key}="${escape(value)}"`)
      if (style) { const at = this.styleAt ?? attrs.length; attrs.splice(at, 0, ` style="${escape(style)}"`) }
      return `<${this.localName}${attrs.join('')}>${this.childNodes.map(node => node.nodeType === 3 ? escape(node.data) : node.outerHTML).join('')}</${this.localName}>`
    }
  }
  class ResizeObserver {
    constructor(fn) { this.fn = fn; this.targets = new Set; observers.add(this) }
    observe(target) { this.targets.add(target) }
    unobserve(target) { this.targets.delete(target) }
    disconnect() { this.targets.clear(); observers.delete(this) }
  }
  const doc = {
    body: null, activeElement: null, listeners: new Map, selection: { isCollapsed: true, anchorNode: null, focusNode: null },
    createElement: name => new Element(name), createElementNS: (_, name) => new Element(name), createTextNode: data => new Text(data),
    hasFocus: () => true, getSelection: () => doc.selection,
    addEventListener: (type, fn, options) => Element.prototype.addEventListener.call(doc, type, fn, options),
    defaultView: { ResizeObserver, requestAnimationFrame: fn => count.frames.push(fn), cancelAnimationFrame: id => { count.frames[id - 1] = null } },
  }
  doc.body = new Element('body')
  return {
    document: doc, count, observers,
    /** Deliver sizes as a ResizeObserver would: [element, height, width]. Only observed elements are reported. */
    resize(...sizes) {
      for (const observer of observers) {
        const entries = sizes.filter(([target]) => observer.targets.has(target)).map(([target, height, width = 400]) => ({ target, contentRect: { height, width }, borderBoxSize: [{ blockSize: height, inlineSize: width }] }))
        if (entries.length) observer.fn(entries)
      }
    },
    /** Run the animation frame callbacks that were asked for. */
    frame() { for (const fn of count.frames.splice(0)) fn?.(0) },
    tick: () => new Promise(done => setTimeout(done, 0)),
  }
}
