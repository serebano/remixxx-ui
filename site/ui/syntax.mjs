// Optional explorer data. No parser or styles in the initial payload.
const load = {
  part: () => import('./syntax-part.js'),
  react: () => import('./syntax-react.js'),
  agent: () => import('./syntax-agent.js'),
  inspect: () => import('./syntax-inspect.js'),
}
// Share pending imports too. A rejected import must not pin a failed attempt.
const pending = new Map()
function table(group) {
  if (!pending.has(group)) {
    pending.set(group, load[group]().catch(error => {
      pending.delete(group)
      throw error
    }))
  }
  return pending.get(group)
}
const types = ['', 'kw', 'fn', 'tag', 'prop', 'str', 'num', 'comment', 'add', 'del']
const digits = '0123456789abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ-_'

// An invalidation check for these local examples, not an authorization token.
export function stamp(text) {
  let h = 2166136261
  for (let i = 0; i < text.length; i++) h = Math.imul(h ^ text.charCodeAt(i), 16777619)
  return h >>> 0
}

export function decode(packed, source) {
  if (typeof packed !== 'string' || packed.length > 8 * source.length) return null
  let i = 0, last = 0
  function read() {
    let value = 0, shift = 1
    while (i < packed.length && shift <= 33554432) {
      const digit = digits.indexOf(packed[i++])
      if (digit < 0) break
      value += (digit & 31) * shift
      if (digit < 32) return value
      shift *= 32
    }
    return NaN
  }
  const ranges = []
  while (i < packed.length) {
    const start = last + read(), token = read()
    const end = start + 1 + Math.floor(token / 16)
    const kind = types[token % 16]
    if (!kind || !(end <= source.length) || /[\uDC00-\uDFFF]/.test(source[start]) ||
      (end < source.length && /[\uDC00-\uDFFF]/.test(source[end]))) return null
    ranges.push([start, end, kind])
    last = end
  }
  return ranges
}

export async function syntax(id, source) {
  if (typeof id !== 'string' || typeof source !== 'string') return null
  const prefix = id.split('/', 1)[0]
  const group = ['demo', 'guide', 'review'].includes(prefix) ? 'inspect' : prefix
  if (!Object.hasOwn(load, group)) return null
  try {
    const map = (await table(group)).default
    const item = map[id]
    if (!Array.isArray(item) || item[0] !== source.length || item[1] !== stamp(source)) return null
    return decode(item[2], source)
  } catch {
    // A missing optional chunk must not prevent reading or copying the source.
    return null
  }
}
