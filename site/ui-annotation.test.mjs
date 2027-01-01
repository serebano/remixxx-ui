import test from 'node:test'
import assert from 'node:assert/strict'
import { createRequire } from 'node:module'
import { cpSync, existsSync, mkdtempSync, readFileSync, rmSync, symlinkSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'

const here = fileURLToPath(new URL('.', import.meta.url))
const deps = [process.env.UI_DEPS, join(here, 'ui-checks/node_modules'), join(here, 'node_modules')]
  .find(dir => dir && ['jsdom', 'react', 'react-dom'].every(name => existsSync(join(dir, name, 'package.json'))))
const skip = deps ? false : 'jsdom and React 19 not found: set UI_DEPS to a node_modules folder with jsdom, react and react-dom'
// A copy of the library beside the tools, so that its React entry finds React.
const temp = deps && mkdtempSync(join(tmpdir(), 'remixxx-annotation-'))
if (deps) {
  symlinkSync(deps, join(temp, 'node_modules'), 'dir')
  cpSync(new URL('./ui/lib/', import.meta.url), join(temp, 'lib'), { recursive: true })
  test.after(() => rmSync(temp, { recursive: true, force: true }))
}
const need = deps && createRequire(join(temp, 'package.json'))
const load = name => import(pathToFileURL(join(temp, 'lib', name + '.js')).href)
const read = name => readFileSync(new URL('./ui/lib/' + name, import.meta.url), 'utf8')
const tick = () => new Promise(done => setTimeout(done))
async function page() {
  const { JSDOM } = need('jsdom')
  const { window } = new JSDOM('<main class="rx2"></main>', { pretendToBeVisual: true })
  const old = globalThis.document
  globalThis.document = window.document
  return { window, main: window.document.querySelector('main'), close() { globalThis.document = old } }
}

test('annotationButton is a round sign with a name, a switch with selected, and never acts while locked', { skip }, async () => {
  const env = await page()
  try {
    const { annotationButton } = await load('annotation')
    const pressed = []
    const view = annotationButton({ glyph: 'eye', label: 'Show annotations', selected: false, action: 'annotate.show', args: { on: true }, onPress: typed => pressed.push(typed) })
    env.main.append(view)
    assert.deepEqual([view.tagName, view.className, view.getAttribute('aria-label'), view.title, view.getAttribute('aria-pressed'), view.getAttribute('data-kind'), view.textContent, view.querySelector('svg') !== null, view.tabIndex],
      ['BUTTON', 'ui-annotate-button', 'Show annotations', 'Show annotations', 'false', null, '', true, 0])
    view.click()
    assert.deepEqual(pressed, [{ action: 'annotate.show', args: { on: true } }])
    view.update({ selected: true, primary: true }); await tick()
    assert.deepEqual([view.getAttribute('aria-pressed'), view.getAttribute('data-kind')], ['true', 'primary'])
    view.update({ selected: undefined, primary: false, destructive: true, disabled: true }); await tick()
    view.click()
    assert.deepEqual([view.hasAttribute('aria-pressed'), view.getAttribute('data-kind'), view.disabled, pressed.length], [false, 'destructive', true, 1])
  } finally { env.close() }
  const css = read('annotation.css')
  assert.match(css, /\.ui-annotate-button \{[^}]*inline-size: 28px; block-size: 28px; border-radius: 50%/)
  assert.match(css, /\.ui-annotate-button\[data-kind=primary\] \{ background: var\(--rx-action\); color: #fff \}/)
  assert.match(css, /\.ui-annotate-button\[data-kind=destructive\] \{ color: var\(--rx-danger\) \}/)
  assert.ok(!css.includes('animation') || css.includes('@import "./spinner.css"'))
})

test('annotationGrip moves by arrow keys and by dragging, and Home, Enter or a double press put the control back', { skip }, async () => {
  const env = await page()
  try {
    const { annotationGrip } = await load('annotation')
    const moves = []
    let resets = 0
    const view = annotationGrip({ title: 'editor', onMove: (x, y) => moves.push([x, y]), onReset: () => resets++ })
    env.main.append(view)
    assert.deepEqual([view.tagName, view.getAttribute('aria-label'), view.children.length, view.hasAttribute('data-horizontal'), view.tabIndex], ['BUTTON', 'Move editor', 6, false, 0])
    const key = (name, more) => view.dispatchEvent(new env.window.KeyboardEvent('keydown', { key: name, bubbles: true, cancelable: true, ...more }))
    key('ArrowRight'); key('ArrowUp'); key('ArrowLeft', { shiftKey: true }); key('ArrowDown', { shiftKey: true })
    assert.deepEqual(moves.splice(0), [[12, 0], [0, -12], [-1, 0], [0, 1]])
    key('Home'); key('Enter'); key('a')
    assert.equal(resets, 2)
    view.dispatchEvent(new env.window.MouseEvent('dblclick', { bubbles: true }))
    assert.equal(resets, 3)
    // Dragging: a press that moves less than 2 is no drag; then each move reports what it added.
    const pointer = (type, x, y, id = 1) => { const event = new env.window.MouseEvent(type, { bubbles: true, clientX: x, clientY: y, button: 0 }); Object.defineProperty(event, 'pointerId', { value: id }); view.dispatchEvent(event) }
    pointer('pointerdown', 100, 100)
    pointer('pointermove', 101, 100)
    assert.deepEqual(moves, [])
    pointer('pointermove', 110, 104)
    pointer('pointermove', 115, 104)
    pointer('pointermove', 300, 300, 2)
    pointer('pointerup', 115, 104)
    pointer('pointermove', 200, 200)
    assert.deepEqual(moves.splice(0), [[10, 4], [5, 0]])
    view.update({ horizontal: true, title: 'toolbar' }); await tick()
    assert.deepEqual([view.hasAttribute('data-horizontal'), view.getAttribute('aria-label')], [true, 'Move toolbar'])
  } finally { env.close() }
  const css = read('annotation.css')
  assert.match(css, /\.ui-annotate-grip \{[^}]*inline-size: 23px; block-size: 26px;[^}]*touch-action: none/)
})

test('annotationInspector shows six values, steps numbers inside their range and names what is wrong', { skip }, async () => {
  const env = await page()
  try {
    const { annotationInspector } = await load('annotation')
    const changes = []
    let resets = 0
    const view = annotationInspector({ title: 'button.primary', values: { color: '#1A1A1A', backgroundColor: 'red', opacity: '0.5', fontFamily: 'Inter', fontSize: '14', fontWeight: '600' },
      fonts: ['Inter', 'Georgia'], invalid: { backgroundColor: 'Use a hex colour.' }, onChange: (name, value) => changes.push([name, value]), onReset: () => resets++ })
    env.main.append(view)
    const field = name => view.querySelector('[data-field=' + name + ']')
    assert.deepEqual([view.getAttribute('role'), view.getAttribute('aria-label'), view.querySelector('.ui-annotate-inspector-title').textContent], ['group', 'button.primary', 'button.primary'])
    assert.deepEqual([...view.querySelectorAll('.ui-annotate-field')].map(el => [el.getAttribute('data-field'), el.querySelector('.ui-annotate-field-label').textContent]),
      [['color', 'Text colour'], ['backgroundColor', 'Background'], ['opacity', 'Opacity'], ['fontFamily', 'Font'], ['fontSize', 'Size'], ['fontWeight', 'Weight']])
    // A colour has a swatch and its value as text; a value that is no hex colour keeps the swatch at black and the text as typed.
    assert.deepEqual([field('color').querySelector('.ui-annotate-swatch').value, field('color').querySelector('.ui-annotate-input').value, field('backgroundColor').querySelector('.ui-annotate-swatch').value, field('backgroundColor').querySelector('.ui-annotate-input').value],
      ['#1a1a1a', '#1A1A1A', '#000000', 'red'])
    assert.deepEqual([field('backgroundColor').querySelector('[role=alert]').textContent, field('backgroundColor').querySelector('.ui-annotate-field-box').hasAttribute('data-invalid'), field('backgroundColor').querySelector('.ui-annotate-input').getAttribute('aria-invalid'), field('color').querySelector('[role=alert]')],
      ['Use a hex colour.', true, 'true', null])
    // Every control has a name; the label beside it is for the eye.
    assert.deepEqual([...view.querySelectorAll('input, select')].map(el => el.getAttribute('aria-label')), ['Text colour swatch', 'Text colour', 'Background swatch', 'Background', 'Opacity', 'Font', 'Size', 'Weight'])
    assert.deepEqual([[...field('fontFamily').querySelectorAll('option')].map(o => o.value), field('fontWeight').querySelectorAll('option').length, field('fontSize').querySelector('.ui-annotate-unit').textContent, field('fontFamily').hasAttribute('data-rule')],
      [['', 'Inter', 'Georgia'], 10, 'px', true])
    const key = (el, name, more) => el.dispatchEvent(new env.window.KeyboardEvent('keydown', { key: name, bubbles: true, cancelable: true, ...more }))
    const opacity = field('opacity').querySelector('input'), size = field('fontSize').querySelector('input')
    key(opacity, 'ArrowUp'); key(opacity, 'ArrowDown'); key(size, 'ArrowUp'); key(size, 'ArrowDown'); key(size, 'ArrowUp', { shiftKey: true })
    assert.deepEqual(changes.splice(0), [['opacity', '0.51'], ['opacity', '0.49'], ['fontSize', '14.5'], ['fontSize', '13.5']])
    // At the end of its range a number stays there.
    view.update({ values: { opacity: '1', fontSize: '8' } }); await tick()
    key(field('opacity').querySelector('input'), 'ArrowUp'); key(field('fontSize').querySelector('input'), 'ArrowDown')
    assert.deepEqual(changes.splice(0), [['opacity', '1'], ['fontSize', '8']])
    const type = (el, value) => { el.value = value; el.dispatchEvent(new env.window.Event('input', { bubbles: true })); el.dispatchEvent(new env.window.Event('change', { bubbles: true })) }
    type(field('color').querySelector('.ui-annotate-input'), '#fff')
    type(field('fontWeight').querySelector('select'), '700')
    assert.deepEqual(changes.splice(0).filter((one, n, all) => !n || String(all[n - 1]) !== String(one)), [['color', '#fff'], ['fontWeight', '700']])
    view.querySelector('.ui-annotate-inspector-head .ui-annotate-button').click()
    assert.equal(resets, 1)
  } finally { env.close() }
  const css = read('annotation.css')
  assert.match(css, /\.ui-annotate-field-box \{[^}]*inline-size: 156px; block-size: 30px;[^}]*border-radius: 9px/)
  assert.match(css, /\.ui-annotate-field-box\[data-narrow\] \{ inline-size: 112px \}/)
})

test('annotationEditor writes a note, opens its style, says what is too long and follows dictation', { skip }, async () => {
  const env = await page()
  try {
    const { annotationEditor } = await load('annotation')
    const heard = []
    let text = ''
    const view = annotationEditor({ text: '', ready: false, canPicture: true, canDictate: true, onText: next => { text = next }, onAction: id => heard.push(id) })
    env.main.append(view)
    const names = () => [...view.querySelectorAll('button')].map(b => b.getAttribute('aria-label') || b.textContent)
    const by = name => [...view.querySelectorAll('button')].find(b => (b.getAttribute('aria-label') || b.textContent) === name)
    assert.deepEqual([view.getAttribute('role'), view.getAttribute('aria-label'), names()], ['group', 'Annotation', ['Edit style', 'Cancel annotation', 'Include screenshot', 'Dictate this note', 'Save annotation']])
    const area = view.querySelector('textarea')
    assert.deepEqual([area.getAttribute('aria-label'), area.placeholder, by('Save annotation').disabled, by('Save annotation').getAttribute('data-kind'), by('Edit style').getAttribute('aria-pressed')], ['Describe these changes', 'Describe these changes…', true, 'primary', 'false'])
    area.value = 'Make it blue'; area.dispatchEvent(new env.window.Event('input', { bubbles: true })); area.dispatchEvent(new env.window.Event('change', { bubbles: true }))
    assert.equal(text, 'Make it blue')
    const key = (el, name, more) => el.dispatchEvent(new env.window.KeyboardEvent('keydown', { key: name, bubbles: true, cancelable: true, ...more }))
    // Enter saves only a note that is ready; Shift and Enter is a new line.
    key(area, 'Enter')
    view.update({ text, ready: true, review: true, saved: true }); await tick()
    key(area, 'Enter', { shiftKey: true }); key(area, 'Enter'); key(area, 'Escape')
    assert.deepEqual([heard.splice(0), names()], [['commit', 'cancel'], ['Edit style', 'Cancel annotation', 'Delete annotation', 'Include screenshot', 'Dictate this note', 'Review annotation']])
    assert.equal(by('Delete annotation').getAttribute('data-kind'), 'destructive')
    for (const name of ['Edit style', 'Cancel annotation', 'Delete annotation', 'Include screenshot', 'Dictate this note', 'Review annotation']) by(name).click()
    assert.deepEqual(heard.splice(0), ['style', 'cancel', 'delete', 'picture', 'voice', 'commit'])
    // The inspector of the host stands under the words while the style is open.
    const inside = document.createElement('div')
    inside.id = 'inside'
    view.update({ expanded: true, inspector: inside, picture: true }); await tick()
    assert.deepEqual([view.querySelector('.ui-annotate-editor-inspector > #inside') === inside, by('Edit style').getAttribute('aria-pressed'), by('Include screenshot').getAttribute('aria-pressed')], [true, 'true', 'true'])
    // Closed with a value that is not valid: one press opens the style.
    view.update({ expanded: false, inspector: undefined, incomplete: true }); await tick()
    by('Check style values').click()
    assert.deepEqual(heard.splice(0), ['style'])
    // Too long: said at once, and the note cannot be saved by the button or by Enter.
    view.update({ text: 'x'.repeat(2001), incomplete: false }); await tick()
    key(view.querySelector('textarea'), 'Enter')
    assert.deepEqual([view.querySelector('[role=alert]').textContent, by('Review annotation').disabled, view.querySelector('textarea').getAttribute('aria-invalid'), heard], ['Shorten your note to 2,000 characters.', true, 'true', []])
    // Dictating: the wave with its time, then the words to insert; Escape cancels the dictation, not the note.
    view.update({ text: 'ok', voice: { phase: 'recording', levels: [0.2, 2, 0], duration: '0:04' } }); await tick()
    const wave = view.querySelector('.ui-annotate-wave')
    assert.deepEqual([view.querySelector('textarea'), wave.getAttribute('role'), wave.getAttribute('aria-label'), [...wave.children].map(bar => bar.style.getPropertyValue('--ui-annotate-level')), names()],
      [null, 'img', 'Recording, 0:04', ['0.2', '1', '0.08'], ['Cancel dictation', 'Finish dictation']])
    key(view, 'Escape'); by('Finish dictation').click()
    assert.deepEqual(heard.splice(0), ['voiceCancel', 'voiceFinish'])
    view.update({ voice: { phase: 'working' } }); await tick()
    assert.deepEqual([view.querySelector('.ui-annotate-working').getAttribute('role'), view.querySelector('.ui-annotate-working').textContent], ['status', 'Transcribing…'])
    view.update({ voice: { phase: 'review', transcript: 'Make the button blue.' } }); await tick()
    by('Insert transcript').click()
    assert.deepEqual([view.querySelector('.ui-annotate-transcript').textContent, heard.splice(0)], ['Make the button blue.', ['voiceInsert']])
    // Busy: dimmed, and the words take no input.
    view.update({ voice: undefined, busy: true }); await tick()
    assert.deepEqual([view.getAttribute('aria-busy'), view.hasAttribute('data-busy'), view.querySelector('textarea').disabled], ['true', true, true])
  } finally { env.close() }
  const css = read('annotation.css')
  assert.match(css, /\.ui-annotate-editor \{[^}]*border-radius: 21px; background: var\(--rx-bg\)/)
  assert.match(css, /\.ui-annotate-text \{[^}]*min-block-size: 28px; max-block-size: 82px/)
})

test('annotationBar is a toolbar that names each state and sends each press to the host', { skip }, async () => {
  const env = await page()
  try {
    const { annotationBar, annotationGrip } = await load('annotation')
    const heard = []
    const view = annotationBar({ title: 'Select an element', selecting: true, count: 3, sendShortcut: '⌘↩', sendKeys: 'Meta+Enter', grip: annotationGrip({ title: 'toolbar', horizontal: true }), onAction: id => heard.push(id) })
    env.main.append(view)
    const names = () => [...view.querySelectorAll('button')].map(b => b.getAttribute('aria-label') || b.textContent)
    const by = name => [...view.querySelectorAll('button')].find(b => (b.getAttribute('aria-label') || b.textContent) === name)
    assert.deepEqual([view.getAttribute('role'), view.getAttribute('aria-label'), view.querySelector('.ui-annotate-bar-title').textContent, names()],
      ['toolbar', 'Annotate', 'Select an element', ['Move toolbar', 'Pause selection', 'Hide annotations', 'Compare original', 'Delete all annotations', 'Send 3', 'Close Annotate']])
    assert.deepEqual([by('Pause selection').getAttribute('aria-pressed'), by('Hide annotations').getAttribute('aria-pressed'), by('Send 3').title, by('Send 3').getAttribute('aria-keyshortcuts'), by('Delete all annotations').getAttribute('data-kind')],
      ['true', 'false', 'Send (⌘↩)', 'Meta+Enter', 'destructive'])
    for (const name of ['Pause selection', 'Hide annotations', 'Compare original', 'Delete all annotations', 'Send 3', 'Close Annotate']) by(name).click()
    assert.deepEqual(heard.splice(0), ['select', 'hide', 'compare', 'clear', 'send', 'close'])
    view.update({ selecting: false, hidden: true, comparing: true, canUndo: true, canClear: false, canSend: false, count: 0, compact: true }); await tick()
    assert.deepEqual([names(), by('Delete all annotations').disabled, by('Send').disabled, view.hasAttribute('data-compact')],
      [['Move toolbar', 'Select element', 'Show annotations', 'Show changes', 'Undo local style', 'Delete all annotations', 'Send', 'Close Annotate'], true, true, true])
    by('Send').click(); by('Delete all annotations').click(); by('Undo local style').click()
    assert.deepEqual(heard, ['undo'])
  } finally { env.close() }
  const css = read('annotation.css')
  assert.match(css, /\.ui-annotate-bar \{[^}]*padding: 6px 8px; border-radius: 12px; background: var\(--rx-bg\)/)
  assert.match(css, /\.ui-annotate-bar\[data-compact\] > \.ui-annotate-bar-title \{ display: none \}/)
  assert.match(css, /\.ui-annotate-send \{[^}]*block-size: 28px;[^}]*border-radius: 9px; background: var\(--rx-action\); color: #fff/)
})

test('annotationReview asks before each effect, with what it concerns, and sends the answer to the host', { skip }, async () => {
  const env = await page()
  try {
    const { annotationReview } = await load('annotation')
    const heard = []
    const texts = view => [...view.querySelectorAll('button')].map(b => b.textContent)
    const make = options => { const view = annotationReview({ project: 'Sample site', onAction: id => heard.push(id), ...options }); env.main.append(view); return view }
    // Each kind has its title and its main button; three of them are destructive.
    const kinds = { discard: ['Discard unsaved changes?', 'Discard', true], clear: ['Delete all annotations?', 'Delete all', true], remove: ['Delete annotation?', 'Delete', true],
      retarget: ['Use the new element?', 'Use element', false], styles: ['Keep this style change', 'Review CSS…', false], apply: ['Apply local style?', 'Apply', false], send: ['Send annotations to Chat?', 'Send', false] }
    for (const [kind, [title, action, red]] of Object.entries(kinds)) {
      const view = make({ kind }), main = view.querySelector('.ui-annotate-review-actions > button:last-child')
      assert.deepEqual([view.getAttribute('role'), view.querySelector('h2').textContent, view.getAttribute('aria-labelledby'), main.textContent, main.dataset.tone, view.querySelector('.ui-annotate-review-project').textContent],
        ['group', title, view.querySelector('h2').id, action, red ? 'danger' : 'primary', 'Sample site'], kind)
      assert.deepEqual(texts(view), kind === 'styles' ? ['Cancel', 'Save note', action] : ['Cancel', action], kind)
      view.remove()
    }
    // A style change: the element, the words and the changed values, with px after a size.
    const styles = make({ kind: 'styles', note: { short: 'h1.hero', change: 'Make it blue', edits: { color: '#0B57D0', fontSize: '18', opacity: '' } } })
    assert.deepEqual([...styles.querySelectorAll('.ui-annotate-note > *')].map(n => n.textContent), ['h1.hero', 'Make it blue', 'Text colour → #0B57D0', 'Size → 18 px'])
    for (const b of styles.querySelectorAll('button')) b.click()
    assert.deepEqual(heard.splice(0), ['cancel', 'save', 'confirm'])
    // The lines of the change, each with its mark, under the path of the one stylesheet.
    const apply = make({ kind: 'apply', plan: { path: 'styles/site.css', lines: [{ text: 'h1 {' }, { mark: '-', text: '  color: red;' }, { mark: '+', text: '  color: blue;' }, { text: '}' }] } })
    assert.equal(apply.dataset.kind, 'apply')
    assert.equal(apply.querySelector('figcaption').textContent, 'styles/site.css')
    assert.deepEqual([...apply.querySelectorAll('pre > span')].map(s => [s.dataset.mark, s.textContent]), [[undefined, '  h1 {\n'], ['remove', '-   color: red;\n'], ['add', '+   color: blue;\n'], [undefined, '  }\n']])
    assert.equal(apply.querySelector('pre').getAttribute('aria-label'), 'Change in styles/site.css')
    // The two texts of the stylesheet, as the host answers a review: only the place where they differ, with lines around it.
    const { changeLines } = await load('annotation')
    const sheet = color => ['a {}', 'b {}', 'c {}', 'd {}', 'h1 {', '  color: ' + color + ';', '}', 'e {}', 'f {}', 'g {}', 'i {}'].join('\n')
    assert.deepEqual(changeLines(sheet('red'), sheet('blue')).map(l => (l.mark || ' ') + l.text),
      [' c {}', ' d {}', ' h1 {', '-  color: red;', '+  color: blue;', ' }', ' e {}', ' f {}'])
    assert.deepEqual(changeLines('a', 'a'), [])
    assert.deepEqual(changeLines('a\nb', 'a\nx\nb', 1), [{ text: 'a' }, { mark: '+', text: 'x' }, { text: 'b' }])
    const texts2 = make({ kind: 'apply', plan: { path: 'site.css', before: sheet('red'), after: sheet('blue') } })
    assert.deepEqual([...texts2.querySelectorAll('pre > span[data-mark]')].map(s => s.textContent), ['-   color: red;\n', '+   color: blue;\n'])
    // The notes to send are numbered, with their screenshots named.
    const send = make({ kind: 'send', notes: [{ id: 'a', short: 'h1' , change: 'Bigger' }, { id: 'b', short: 'p.lead', picture: 'data:image/png;base64,AAAA' }] })
    assert.deepEqual([...send.querySelectorAll('.ui-annotate-pin')].map(n => n.textContent), ['1', '2'])
    assert.equal(send.querySelector('img').alt, 'Attached screenshot')
    // While it works the buttons are locked and nothing is heard; a refusal is an alert.
    const busy = make({ kind: 'remove', busy: true, message: 'The file changed meanwhile.' })
    assert.deepEqual([busy.getAttribute('aria-busy'), [...busy.querySelectorAll('button')].every(b => b.disabled), busy.querySelector('[role=alert]').textContent, !!busy.querySelector('[role=status]')],
      ['true', true, 'The file changed meanwhile.', true])
    for (const b of busy.querySelectorAll('button')) b.click()
    assert.deepEqual(heard, [])
    assert.equal(make({ kind: 'retarget', target: 'section > h2.title' }).querySelector('code').dataset.lines, '3')
    assert.equal(make({ kind: 'discard', labels: { discardAction: 'Throw away', cancel: 'Keep' } }).querySelector('button').textContent, 'Keep')
  } finally { env.close() }
  const css = read('annotation.css')
  assert.match(css, /\.ui-annotate-review \{[^}]*inline-size: 390px; max-inline-size: 100%; padding: 20px/)
  assert.match(css, /\.ui-annotate-review\[data-kind=apply\] \{ inline-size: 520px \}/)
  assert.match(css, /\.ui-annotate-plan > pre \{ max-block-size: 250px/)
  assert.match(css, /\.ui-annotate-notes \{[^}]*max-block-size: 320px/)
  assert.doesNotMatch(css.slice(css.indexOf('.ui-annotate-review')), /animation|transition/)
})

test('annotationEditor without a style to edit has no Edit style button, no inspector and no reminder', { skip }, async () => {
  const env = await page()
  try {
    const { annotationEditor } = await load('annotation')
    const names = view => [...view.querySelectorAll('button')].map(b => b.getAttribute('aria-label') || b.textContent)
    const inspector = document.createElement('div')
    const saved = annotationEditor({ text: 'Make it blue', canStyle: false, expanded: true, incomplete: true, inspector })
    env.main.append(saved)
    assert.equal(names(saved).includes('Edit style'), false)
    assert.equal(names(saved).includes('Check style values'), false)
    assert.equal(saved.querySelector('.ui-annotate-editor-inspector'), null)
    const usual = annotationEditor({ text: 'Make it blue' })
    env.main.append(usual)
    assert.equal(names(usual)[0], 'Edit style')
    assert.deepEqual(names(usual).filter(name => name !== 'Edit style'), names(saved))
  } finally { env.close() }
})

test('a bare dialog around annotationReview has no cross over the title of the review', () => {
  const css = read('annotation.css')
  // The cross of a bare dialog stands at the start, where the review has its title; the review closes with its own Cancel.
  assert.match(css, /\.ui-dialog\[data-surface=bare\] > \.ui-dialog-panel:has\(> \.ui-dialog-body > \.ui-annotate-review\) > \.ui-dialog-close \{ display: none \}/)
  assert.match(read('dialog.css'), /\.ui-dialog\[data-surface=bare\] > \.ui-dialog-panel > \.ui-dialog-close \{ inset-inline: 8px auto/)
  assert.match(read('dialog.js'), /className: 'ui-dialog-body' \}, p\.content\)/)
})

test('the note editor keeps its writing line and its buttons in a low place: only the style inspector scrolls', () => {
  const css = readFileSync(new URL('./ui/lib/annotation.css', import.meta.url), 'utf8')
  assert.match(css, /\.ui-annotate-editor \{ display: flex; flex-direction: column; min-block-size: 0;/)
  assert.match(css, /\.ui-annotate-editor > \* \{ flex: none \}/)
  assert.match(css, /\.ui-annotate-editor > \.ui-annotate-editor-inspector \{ flex: 0 1 auto; min-block-size: 0; overflow: auto \}/)
})
