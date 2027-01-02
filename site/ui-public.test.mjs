// Everything under site/ui is served or packed for anyone: node --test site/ui-public.test.mjs
import test from 'node:test'
import assert from 'node:assert/strict'
import { readdirSync, readFileSync } from 'node:fs'

const root = new URL('./ui/', import.meta.url)
const files = readdirSync(root, { recursive: true, withFileTypes: true }).filter(entry => entry.isFile() && /\.(js|mjs|css|html|md|json|ts)$/.test(entry.name))
// Folders of our machines, notes that stay inside, the names of repositories that are not public, and the product we compare with.
const inside = /\/Users\/|\.coordination|\.worktrees|\bspec\/[\w-]+\.md|\bSHELL\.md|reports\/ui-|the owner|remixxx-(?:project|model|studio|app|hub|autopilot)\b|chat\s?gpt|openai|codex/i

test('no file that is served or packed names our folders, notes, private repositories or the reference app', () => {
  assert.ok(files.length > 40)
  const found = []
  for (const entry of files) {
    const path = (entry.parentPath ?? entry.path) + '/' + entry.name
    readFileSync(path, 'utf8').split('\n').forEach((line, i) => { const hit = line.match(inside); if (hit) found.push(`${entry.name}:${i + 1} ${hit[0]}`) })
  }
  assert.deepEqual(found, [])
})

// Sentences and names that another product shows in its menus and settings. Ours are written by us, and the library
// brings no list of approvals, effort steps, models or commands at all.
const borrowed = ['Ask for approval', 'Approve for me', 'Full access', 'How should actions be approved', 'Consumes usage faster',
  'Always ask to edit external files', 'Only ask for actions detected', 'Unrestricted access to the internet', 'Extra high',
  'Recommended set of models', 'Set a goal to keep pursuing', 'Draw a sketch', 'Do anything', 'Visual style',
  'Choose the colors and fonts you see in the app', 'Use light or dark colors, or follow your system setting',
  'Start with a preset, then adjust its colors and fonts', 'Set the color for highlights and selected controls',
  'Set the color behind app content', 'Choose the main text color', 'Set the font for menus and controls']

test('no sentence of another product in the library or the explorer, and the measurement page says how its values were obtained', () => {
  const found = []
  for (const entry of files) {
    const text = readFileSync((entry.parentPath ?? entry.path) + '/' + entry.name, 'utf8')
    for (const words of borrowed) if (text.includes(words)) found.push(entry.name + ': ' + words)
  }
  assert.deepEqual(found, [])
  // The table of the measurement page says how its values were obtained: an inspected style sheet first, screenshots later.
  const page = readFileSync(new URL('views.js', root), 'utf8')
  assert.match(page, /Reference values from static inspection/)
  assert.match(page, /combines shipped CSS, application defaults and dimensions calculated/)
  assert.doesNotMatch(page, /Electron/)
})

test('nothing that is served or packed makes a statement about origin before the owner has seen it', () => {
  assert.deepEqual(files.filter(entry => /provenance/i.test(entry.name)).map(entry => entry.name), [])
  const claim = /provenance|original (?:\w+ )?(?:icons?|glyphs?|paths|web components|drawings?)|(?:drawing|icon|path)s? (?:is|are) our own|from scratch|no source code|own measurements|not affiliated|endorsed by/i, found = []
  // publishConfig.provenance is the name of an npm setting, not a statement: only that key with that value is set aside.
  const read = entry => readFileSync((entry.parentPath ?? entry.path) + '/' + entry.name, 'utf8')
  for (const entry of files) (entry.name === 'package.json' ? read(entry).replace('"provenance": true', '') : read(entry)).split('\n').forEach((line, i) => { const hit = line.match(claim); if (hit) found.push(`${entry.name}:${i + 1} ${hit[0]}`) })
  assert.deepEqual(found, [])
})
