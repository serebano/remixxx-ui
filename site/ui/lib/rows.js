// For the components that are a virtual list with rows of their own: tree.js and diff.js. Not an entry of the package.
import { definition as list } from './virtual-list.js'

/**
 * The list inside such a component. It has the instance's id and render, and its props are set by the view of the
 * component before `list.view`. `replace` tells it which rows are other ones, by their keys.
 */
export function inside(self, props) {
  const it = {
    props: { ...list.defaults, ...props }, e: null, id: self.id, dom: self.dom, render: self.render,
    replace(before, next) {
      let first = 0, a = before.length, b = next.length
      while (first < a && first < b && before[first].key === next[first].key) first++
      while (a > first && b > first && before[a - 1].key === next[b - 1].key) { a--; b-- }
      if (a > first || b > first) it.e.change(first, a - first, b - first)
    },
    view: h => list.view(it.props, h, it),
  }
  it.e = list.make(it)
  return it
}

/** What a host loads by ID, for rows in view: one call at a time per ID, and the answer of an ended call is ignored. */
export function loader(self, call) {
  const it = {
    values: new Map, errors: new Map, running: new Map, said: '', version: 0,
    changed() { it.version++; self.render() },
    stop(id) {
      const run = it.running.get(id)
      it.running.delete(id)
      run?.abort()
    },
    retry(id) {
      it.errors.delete(id)
      it.said = ''
      it.changed()
    },
    only(alive) { for (const map of [it.values, it.errors]) for (const id of map.keys()) if (!alive.has(id)) map.delete(id) },
    /** Ends the calls nobody waits for and starts those for what is in view. Says whether one began. */
    keep(wanted, shown) {
      let began = false
      for (const id of [...it.running.keys()]) if (!wanted.has(id)) it.stop(id)
      for (const id of shown) if (wanted.has(id) && !it.running.has(id)) { start(id); began = true }
      return began
    },
    end() { for (const id of [...it.running.keys()]) it.stop(id) },
  }
  function start(id) {
    const run = new AbortController, settle = then => result => {
      if (it.running.get(id) !== run) return
      it.running.delete(id)
      then(result)
      it.changed()
    }
    it.running.set(id, run)
    // A host may answer at once, throw at once or never. An answer without a value is an empty one: it is not asked for again.
    new Promise(ok => ok(call(id, run.signal))).then(settle(value => { it.values.set(id, value ?? []) }), settle(error => { it.errors.set(id, it.said = String(error?.message || error)) }))
  }
  return it
}
