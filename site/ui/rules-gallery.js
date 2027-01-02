// Rules: the right and the wrong way to use each chooser, side by side. The wrong ones are built with host styles on purpose
// and carry the rule the checker must name.
import { segmented, filterPills } from './lib/index.js'
import { pageTabs, tabStrip } from './lib/desktop.js'
import { page } from './lib/page.js'
import { segmentBar } from './lib/segment-bar.js'
import { RULES, checkCombinations } from './lib/check-combinations.js'

const make = (tag, className, text) => { const el = document.createElement(tag); if (className) el.className = className; if (text) el.textContent = text; return el }
const items = (...labels) => labels.map(label => ({ label, value: label }))
const MODELS = items('On this Mac', 'API keys', 'ACP agents'), PERIOD = items('24h', '7d', '30d'), KINDS = items('All', 'Chat', 'Voice', 'Images')
const wrapped = (className, child) => { const box = make('div', className); box.append(child); return box }
const withClass = (el, className) => { el.classList.add(className); return el }
const head = bar => page({ title: 'Models', level: 3, bar })

const SAMPLES = [
  { title: 'Page tabs: the sections of one page', text: 'Two looks and never a mix. Pills stand free: no line under them. Look "line" is plain words on the line of the header, and the chosen one has a line of 2 in the accent. The bar of a page draws that line itself, for look "line" alone.',
    good: [['Pills, no line', () => head(pageTabs('Sections', MODELS, 'On this Mac'))], ['Look "line": words on the line', () => head(pageTabs('Sections', MODELS, 'On this Mac', undefined, { look: 'line' }))]],
    bad: [['Pills on a line', 'pills-on-line', () => wrapped('wrong-line', pageTabs('Sections', MODELS, 'On this Mac'))], ['A pill on the line', 'line-tab-filled', () => withClass(pageTabs('Sections', MODELS, 'On this Mac', undefined, { look: 'line' }), 'wrong-tab')]] },
  { title: 'Segmented: 2 to 5 ways to see the same view', text: 'A track around its choices. The radius of the track is the radius of a choice plus the inset between them, computed from --ui-choice-radius and --ui-track-inset. Change either and the other corner follows.',
    good: [['Track, computed corners', () => segmented('Period', PERIOD, '7d', undefined, { track: true })], ['Equal parts', () => segmentBar({ label: 'View', fill: true, value: 'List', items: items('List', 'Canvas') })]],
    bad: [['Capsule in a shell with small corners', 'track-radius', () => withClass(segmented('Period', PERIOD, '7d'), 'wrong-shell')], ['Seven choices in a track', 'track-count', () => segmented('Day', items('Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'), 'Wed', undefined, { track: true })]] },
  { title: 'Filter pills: filters of a list', text: 'The grey track of every choice, the chosen one on the chosen surface, never a fill of ink. No line under them. They may wrap onto more rows.',
    good: [['Filters in the track', () => filterPills('Kind', KINDS, 'All')]],
    bad: [['Chosen in ink', 'filter-fill', () => withClass(filterPills('Kind', KINDS, 'All'), 'wrong-ink')], ['Pills on a line', 'pills-on-line', () => wrapped('wrong-line', filterPills('Kind', KINDS, 'All'))]] },
  { title: 'Tab strip: open documents', text: 'Each tab owns a document and the strip owns their line. It is not for the sections of a page and not for filters.',
    good: [['Documents', () => tabStrip('Files', ['Layout.css', 'index.html', 'notes.md'].map((label, value) => ({ label, value, content: label })), 0)]],
    bad: [['A chooser inside a chooser', 'nested-chooser', () => { const outer = segmented('Period', PERIOD, '7d', undefined, { track: true }); outer.lastElementChild.replaceWith(segmented('Unit', items('h', 'd'), 'd', undefined, { track: true })); return outer }]] },
]

const line = text => make('p', 'said', text)
SAMPLES.push({ title: 'Say it once', text: 'One line says a thing once: a state, a percentage, a name. A row in progress shows the progress where the state was, with one percentage.',
  good: [['One state', () => line('Not installed')], ['One percentage', () => line('Installing · 42%')]],
  bad: [['The state twice', 'said-twice', () => line('Not installed · Not installed.')], ['The percentage twice', 'said-twice', () => line('42% · Installing 42%')]] })

const root = document.querySelector('#rules'), checks = []
for (const sample of SAMPLES) {
  const rule = make('section', 'rule')
  rule.append(make('h2', '', sample.title), make('p', '', sample.text))
  const column = (side, label, list) => {
    const figure = make('figure'); figure.dataset.side = side
    const caption = make('figcaption', '', label)
    const stage = make('div', 'stage')
    figure.append(caption, stage)
    for (const [name, ...rest] of list) {
      const el = rest.at(-1)(), expect = rest.length > 1 ? rest[0] : null
      const holder = make('div', 'sample'); holder.append(make('small', 'caught', name), el)
      if (expect) { holder.dataset.expect = expect; checks.push(holder) }
      stage.append(holder)
    }
    return figure
  }
  rule.append(column('do', 'Do', sample.good), column('dont', 'Don’t', sample.bad))
  root.append(rule)
}

// The page checks itself: nothing under Do, and each sample under Don't named by its rule.
function verdict() {
  const good = [...document.querySelectorAll('[data-side=do]')].flatMap(side => checkCombinations(side))
  let missed = 0
  for (const holder of checks) {
    const rules = new Set(checkCombinations(holder).map(item => item.rule)), hit = rules.has(holder.dataset.expect)
    const note = holder.querySelector('.caught')
    note.textContent = note.textContent.split(' · ')[0] + (hit ? ' · caught: ' + holder.dataset.expect : ' · not caught: ' + holder.dataset.expect)
    note.title = RULES[holder.dataset.expect]
    note.toggleAttribute('data-missed', !hit)
    if (!hit) missed++
  }
  const status = document.querySelector('#verdict')
  status.textContent = `Do: ${good.length} findings · Don’t: ${checks.length - missed} of ${checks.length} caught`
  status.toggleAttribute('data-failed', !!(good.length || missed))
  return { good: good.map(item => item.rule), missed, total: checks.length }
}
const theme = document.querySelector('#theme')
const appearance = new URLSearchParams(location.hash.slice(1)).has('dark') ? 'dark' : new URLSearchParams(location.hash.slice(1)).has('light') ? 'light' : ''
document.body.dataset.theme = theme.value = appearance
theme.addEventListener('change', () => { document.body.dataset.theme = theme.value; verdict() })
window.rulesVerdict = verdict
requestAnimationFrame(() => requestAnimationFrame(verdict))
