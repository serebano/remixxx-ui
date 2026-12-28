import { test } from 'node:test'
import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { pages, routes, releaseKind } from './ui/catalog.mjs'
import { names } from './ui/lib/icons-more.js'
import { releases } from './ui/lib/releases.js'

const cwd = fileURLToPath(new URL('../', import.meta.url))
const git = (...args) => execFileSync('git', args, { cwd, encoding: 'utf8' })
const read = file => readFileSync(new URL('./ui/lib/' + file, import.meta.url), 'utf8')
const pkg = JSON.parse(read('package.json'))

// Read historical data without evaluating scripts from a different commit.
function history(source) {
  return JSON.parse(source.replace(/^export const releases = /, ''))
}

function parts(version) {
  assert.match(version, /^(0|[1-9]\d*)\.(0|[1-9]\d*)\.(0|[1-9]\d*)$/)
  const values = version.split('.').map(Number)
  assert.ok(values.every(Number.isSafeInteger))
  return values
}

function increased(next, previous) {
  const a = parts(next.version)
  const b = parts(previous.version)
  const index = a.findIndex((number, i) => number !== b[i])
  assert.ok(index !== -1 && a[index] > b[index], 'Increase the UI version for every site/ui change')
  assert.ok(next.build > previous.build, 'Increase the UI build for every site/ui change')
}

const destinations = new Set([...pages.map(page => page.id), ...routes])
const nonempty = text => typeof text === 'string' && text.trim().length > 0

function checkChanges(entry, current) {
  assert.ok(Array.isArray(entry.changes) && entry.changes.length > 0, 'Write nonempty changelog entries')
  if (entry.build <= 2) {
    assert.equal(entry.version, entry.build === 1 ? '2.0.0' : '2.1.0')
    assert.ok(entry.changes.every(nonempty), 'Retain the original release descriptions')
    return
  }

  const seen = new Set()
  for (const item of entry.changes) {
    assert.ok(item && typeof item === 'object' && !Array.isArray(item), 'Use structured component changes')
    assert.ok(nonempty(item.component), 'Name each changed component')
    assert.ok(nonempty(item.summary), 'Summarize each component change')
    assert.ok(['new', 'updated'].includes(item.kind), 'Use a new or updated component badge')
    // Historical pages may have been retired. Only the latest badges link into the current sidebar.
    assert.ok(nonempty(item.page) && (!current || destinations.has(item.page)), 'Choose a valid component destination')
    if (item.icons !== undefined) {
      assert.ok(item.page === 'icons' && Array.isArray(item.icons) && item.icons.length &&
        item.icons.every(name => nonempty(name) && (!current || names.includes(name))), 'Name existing icons to mark')
    }
    const key = item.page + '/' + item.component.trim().replace(/\s+/g, ' ').toLowerCase()
    assert.ok(!seen.has(key), 'List each component only once per page')
    seen.add(key)
  }
}

function checkHistory(entries, current) {
  assert.ok(Array.isArray(entries) && entries.length, 'Add release notes')
  assert.equal(entries[0].version, current.version)
  assert.equal(entries[0].build, current.build)
  for (const [index, entry] of entries.entries()) {
    parts(entry.version)
    assert.ok(Number.isSafeInteger(entry.build) && entry.build > 0)
    assert.match(entry.date, /^\d{4}-\d{2}-\d{2}$/)
    assert.equal(new Date(entry.date).toISOString().slice(0, 10), entry.date)
    checkChanges(entry, index === 0)
    if (index > 0) {
      increased(entries[index - 1], entry)
      assert.ok(entries[index - 1].date >= entry.date)
    }
  }
}

test('the published UI changelog matches package version and build, newest first', () => {
  assert.deepEqual(history(read('releases.js')), releases)
  checkHistory(releases, pkg)
})

test('the explorer and package instructions point to this release without stale version labels', () => {
  const html = read('../index.html')
  const docs = read('README.md')
  const archive = 'remixxx-ui-' + pkg.version + '.tgz'
  assert.match(html, /<title>Remixxx UI<\/title>/)
  assert.doesNotMatch(html, /<meta name="description".*Remixxx UI \d/)
  assert.ok(html.includes('href="' + archive + '"'))
  assert.ok(docs.startsWith('# Remixxx UI\n\nVersion ' + pkg.version + ' · build ' + pkg.build + ' ·'))
  assert.ok(docs.includes('npm install ./' + archive))
})

// The wordings taken back after their release: no public text names the reference app or says where the icons come from.
const withoutName = entries => entries.map(entry => ({ ...entry, changes: entry.changes.map(change => typeof change === 'string' ? change.replace('77 original SVG icons', '77 SVG icons') : change.summary?.includes(', as in ChatGPT.') ? { ...change, summary: change.summary.replace(', as in ChatGPT.', '.') } : change) }))

function checkPreserved(entries, existing) {
  // More than one entry is new when a version was used by the apps before it reached main.
  assert.deepEqual(entries.slice(-existing.length), withoutName(existing), 'Prepend entries and retain the complete changelog')
  assert.ok(entries.length > existing.length, 'Prepend an entry for this release')
}

test('changes under site/ui increment the version and build and preserve release notes', () => {
  const { UI_BASE_SHA, CI, GITHUB_ACTIONS, GITHUB_EVENT_NAME } = process.env
  const base = GITHUB_EVENT_NAME === 'workflow_dispatch' ? git('rev-parse', 'HEAD^1').trim() : UI_BASE_SHA
  if (!base && !CI && !GITHUB_ACTIONS) return
  assert.match(base || '', /^[a-f0-9]{40}$/, 'Supply the UI comparison base commit')
  git('cat-file', '-e', base + '^{commit}')
  if (!git('diff', '--name-only', base, '--', 'site/ui/') &&
      !git('ls-files', '--others', '--exclude-standard', '--', 'site/ui/')) return

  const prefix = git('rev-parse', '--show-prefix').trim()
  const full = prefix + 'site/ui/lib/package.json'
  if (!git('ls-tree', '--full-tree', '--name-only', base, '--', full).trim()) {
    // The first standalone release has its own license, URLs and immutable source tree.
    assert.equal(git('rev-parse', 'HEAD:' + prefix + 'site/ui').trim(), 'f7aa3fade382619702f2e1e4ad61acfb7b934a8f')
    increased(pkg, { version: '2.76.0', build: 153 })
    assert.equal(pkg.license, 'MIT')
    assert.equal(releases[1]?.version, '2.76.0')
    assert.equal(releases[1]?.build, 153)
    assert.equal(git('status', '--porcelain', '--', 'site/ui/'), '')
    return
  }
  const previous = JSON.parse(git('show', base + ':' + full))
  increased(pkg, previous)
  const file = prefix + 'site/ui/lib/releases.js'
  if (git('ls-tree', '--full-tree', '--name-only', base, '--', file).trim()) {
    const existing = history(git('show', base + ':' + file))
    checkPreserved(releases, existing)
  } else {
    // The first published UI archive predates the changelog.
    assert.equal(releases[1]?.version, previous.version)
    assert.equal(releases[1]?.build, previous.build)
  }
})

test('release checks reject missing notes, unchanged builds and version regressions', () => {
  const previous = { version: '2.9.9', build: 7 }
  const next = { version: '2.10.0', build: 8, date: '2026-12-20',
    changes: [{ page: 'settings', kind: 'new', component: 'Appearance', summary: 'Add theme controls.' }] }
  assert.doesNotThrow(() => increased(next, previous))
  assert.throws(() => increased({ ...next, version: '2.9.9' }, previous))
  assert.throws(() => increased({ ...next, version: '2.8.10' }, previous))
  assert.throws(() => increased({ ...next, build: 7 }, previous))
  assert.throws(() => checkHistory([{ ...next, changes: [' '] }], next))
  assert.throws(() => checkHistory([{ ...next, date: '2026-02-30' }], next))
  assert.throws(() => checkHistory([], next))
})

test('each current badge identifies one changed component and its destination', () => {
  const change = { page: 'icons', kind: 'new', component: 'Location icons', summary: 'Add laptop and cloud symbols.' }
  const check = (...changes) => {
    const entry = { version: '2.1.1', build: 3, date: '2026-12-20', changes }
    checkHistory([entry], entry)
  }
  assert.doesNotThrow(() => check(change, { ...change, page: 'workspace', kind: 'updated' }))
  assert.throws(() => check('Added icons.'), /structured component changes/)
  assert.throws(() => check(change, 'Added a draft panel.'), /structured component changes/)
  assert.throws(() => check({ ...change, component: ' ' }), /Name each changed component/)
  assert.throws(() => check({ ...change, summary: undefined }), /Summarize/)
  assert.throws(() => check({ ...change, summary: '  ' }), /Summarize/)
  assert.throws(() => check({ ...change, kind: 'added' }), /badge/)
  assert.throws(() => check({ ...change, page: 'missing-page' }), /destination/)
  assert.throws(() => check({ ...change, icons: ['unknown-icon'] }), /existing icons/)
  assert.throws(() => check(change, { ...change, component: ' location   ICONS ', kind: 'updated' }), /only once/)
})

test('only current changes mark the sidebar and new components take priority within a group', () => {
  const updated = { page: 'forms', kind: 'updated' }
  const added = { page: 'forms', kind: 'new' }
  assert.equal(releaseKind('forms', [updated]), 'updated')
  assert.equal(releaseKind('forms', [updated, added]), 'new')
  assert.equal(releaseKind('forms', [added, updated]), 'new')
  assert.equal(releaseKind('forms', [{ page: 'icons', kind: 'new' }]), undefined)
  assert.equal(releaseKind('forms', []), undefined)
})

test('the original descriptions stay valid and previous releases remain immutable', () => {
  const date = '2026-12-20'
  const previous = [
    { version: '2.1.0', build: 2, date, changes: ['Added Spotlight.'] },
    { version: '2.0.0', build: 1, date, changes: ['Released the library.'] }
  ]
  assert.doesNotThrow(() => checkHistory(previous, previous[0]))
  const next = { version: '2.1.1', build: 3, date,
    changes: [{ page: 'icons', kind: 'updated', component: 'Icons', summary: 'Improve icon contrast.' }] }
  assert.doesNotThrow(() => checkPreserved([next, ...previous], previous))
  assert.throws(() => checkPreserved([next, previous[0]], previous), /retain the complete changelog/)
  const edited = { ...previous[0], changes: ['Rewrote history.'] }
  assert.throws(() => checkPreserved([next, edited, previous[1]], previous), /retain the complete changelog/)
})
