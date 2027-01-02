// What build.mjs read and wrote last, as a hash of each file: a shipped file changed by hand is noticed before a build
// replaces it, and a source changed without a build is noticed by site/ui-react-controls.test.mjs.
import { createHash } from 'node:crypto'
import { existsSync, readFileSync, readdirSync } from 'node:fs'

export const modules = ['react-inline', 'react-charts', 'react-feedback', 'react-overlays', 'react-navigation', 'react', 'react-controls']
const here = new URL('./', import.meta.url), library = new URL('../../ui/lib/', import.meta.url)
const hashes = (names, dir) => Object.fromEntries(names.map(name => [name, createHash('sha256').update(readFileSync(new URL(name, dir))).digest('hex')]))
const shipped = () => hashes(modules.flatMap(name => [name + '.js', name + '.d.ts']), library)
const sources = dir => hashes(readdirSync(dir).filter(name => /\.(tsx|d\.ts)$/.test(name)).sort(), dir)
export const record = () => ({ shipped: shipped(), sources: sources(here) })
const known = () => existsSync(new URL('built.json', here)) ? JSON.parse(readFileSync(new URL('built.json', here), 'utf8')) : {}
const differ = (now, then = {}) => [...new Set([...Object.keys(now), ...Object.keys(then)])].filter(name => now[name] !== then[name])
/** The shipped files that are not what the last build wrote. */
export const edited = () => differ(shipped(), known().shipped)
/** The sources that are not what the last build read. */
export const unbuilt = (dir = here) => differ(sources(dir), known().sources)
