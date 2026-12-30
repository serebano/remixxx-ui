# Integrating controls into an application

These TypeScript examples show how DOM and React controls work with a host that owns its state. Some examples use an illustrative desktop bridge for translation, storage, or streams. Replace those callbacks with the interfaces in your application. The components themselves do not connect to a desktop application or service.

Use the [public entry list](../API.md) to find the declarations. The [Quick Start](../README.md#quick-start) works without a desktop host.

## Importing

Each component has its own entry: `@remixxx/ui/wizard`, `@remixxx/ui/pane-group`, `@remixxx/ui/tab-strip`, `@remixxx/ui/thread`, `@remixxx/ui/menu`, `@remixxx/ui/code-editor`, `@remixxx/ui/code-view`, `@remixxx/ui/diff`, `@remixxx/ui/tree`, `@remixxx/ui/terminal` and `@remixxx/ui/virtual-list`. The React components come from `@remixxx/ui/react-shell`. Until a component is implemented its entry holds types only, so importing its values fails at build time. Today `@remixxx/ui/terminal` is such a contract, and the others run. The styles of an entry are in the file of the same name, `@remixxx/ui/thread.css` for the thread. `@remixxx/ui/core` is what they are built on.

The names `tabStrip` and `menu` already exist in `@remixxx/ui` with positional arguments. Those stay as they are. The new forms exist only under the entries above, so the two never meet in one import.

## Examples

The examples use these stand-ins for the host's translation and its bridge to Rust. `stream` stands for a Tauri channel: terminal output, tokens and logs go through it, not through events.

```ts
declare function t(text: string): string
declare const host: {
  call(command: string, args: object): Promise<unknown>
  on<Payload>(event: string, listener: (payload: Payload) => void, signal: AbortSignal): void
  stream<Chunk>(command: string, args: object, onData: (chunk: Chunk) => void, signal: AbortSignal): void
}
```

### 1 Wizard: joining a Hub

The join cannot be stopped, so Cancel is not offered and the sheet cannot be left while it runs.

```ts
import { wizard } from './wizard.js'

const fields = document.createElement('form') // address and code fields from the host
let joining = false
const view = wizard({
  label: t('Join a Hub'),
  steps: [
    { id: 'join', label: t('Hub address'), content: fields, invalid: true, continueLabel: t('Join') },
    { id: 'models', label: t('Models'), content: t('Choose a model for each category.'), skipLabel: t('Not now') },
  ],
  step: 'join',
  labels: { back: t('Back'), continue: t('Continue'), retry: t('Try again'), close: t('Cancel'), done: t('done'), skipped: t('skipped') },
  onContinue(step) {
    if (step !== 'join') return void host.call('setup.finish', {})
    joining = true
    view.update({ state: { status: 'pending', hint: t('Connecting') } })
    host.call('hub.join', new FormData(fields))
      .then(() => view.update({ step: 'models', state: { status: 'idle' } }))
      .catch(error => view.update({ state: { status: 'error', message: String(error) } }))
      .finally(() => { joining = false })
  },
  onBack: () => view.update({ step: 'join' }),
  onSkip: () => void host.call('setup.postpone', {}),
  onClose() { view.remove(); view.dispose() },
})
fields.addEventListener('input', () => view.update({ steps: [
  { id: 'join', label: t('Hub address'), content: fields, invalid: fields.checkValidity() ? false : t('Enter the six digits.'), continueLabel: t('Join') },
  { id: 'models', label: t('Models'), content: t('Choose a model for each category.'), skipLabel: t('Not now') },
] }), { signal: view.signal })
host.on<{ percent: number, step: string }>('hub.join.progress', progress => {
  if (joining) view.update({ state: { status: 'pending', progress: progress.percent, hint: progress.step } })
}, view.signal)
document.body.append(view)
```

The install below is run by Rust and may already be running when the wizard is mounted. The state comes from the host's snapshot, and Cancel is a command like any other.

```tsx
import { Wizard } from './react-shell.js'
import type { TaskState } from './shell-types.js'

interface Job { percent: number | null, name: string, canStop: boolean, error?: string }

export function SystemCheck({ step, parts, job }: {
  step: 'check' | 'install' | 'ready'
  parts: readonly { id: string, name: string, installed: boolean }[]
  job: Job | null
}) {
  const state: TaskState = !job ? { status: 'idle' }
    : job.error ? { status: 'error', message: job.error }
    : { status: 'pending', progress: job.percent, hint: job.name, cancellable: job.canStop }
  return <Wizard
    label={t('Set up Remixxx')}
    steps={[
      { id: 'check', label: t('System check'), continueLabel: t('Install'),
        content: <ul>{parts.map(part => <li key={part.id}>{part.name}</li>)}</ul> },
      { id: 'install', label: t('Installing'), section: t('System check'), hint: job?.name ?? '',
        content: <p>{t('This can take a few minutes.')}</p>, backLabel: t('Back to System check'), cancelLabel: t('Stop') },
      { id: 'ready', label: t('Ready'), content: t('Everything is installed.'), continueLabel: t('Open Remixxx'), back: false },
    ]}
    step={step}
    state={state}
    labels={{ back: t('Back'), continue: t('Continue'), retry: t('Try again'), cancel: t('Cancel'), done: t('done'), skipped: t('skipped') }}
    onContinue={id => void host.call('setup.continue', { step: id })}
    onBack={id => void host.call('setup.back', { step: id })}
    onCancel={() => void host.call('setup.stop', {})}
  />
}
```

### 2 Pane group: three panes with tabs, a tab dropped on an edge

The group holds the tab contents (`renderPanel`), and the strips in its panes have none of their own. A tab that moves to another pane keeps its terminal, page or draft.

```ts
import { paneGroup, type PaneLayout } from './pane-group.js'

declare function stripFor(pane: string): HTMLElement // a tabStrip without renderPanel, see example 3
declare function contentFor(tab: string): HTMLElement // a thread, a terminal, a page

let layout: PaneLayout = { kind: 'split', id: 'root', axis: 'x', sizes: [0.3, 0.7], children: [
  { kind: 'pane', id: 'side' },
  { kind: 'split', id: 'right', axis: 'y', sizes: [0.65, 0.35], children: [
    { kind: 'pane', id: 'main' },
    { kind: 'pane', id: 'tools', collapsed: true },
  ] },
] }
const names: Record<string, string> = { side: t('Threads'), main: t('Chat'), tools: t('Tools') }
const panes = paneGroup({
  label: t('Workspace'),
  layout,
  paneLabel: pane => names[pane] ?? pane,
  renderPane: stripFor,
  renderPanel: contentFor,
  labels: { resize: pane => t('Resize') + ' ' + pane },
  paneLimits: pane => pane === 'main' ? { min: 320 } : { min: 180, collapsible: true },
  splitRules: split => split === 'root' ? { stackBelow: 760, reset: [0.3, 0.7] } : {},
  onLayoutChange(next) {
    layout = next
    panes.update({ layout })
    void host.call('chat.set_layout', { layout })
  },
  accepts: ['tab'],
  canDrop: drop => drop.edge === 'center' || paneCount(layout) < 8,
  onDrop: drop => void host.call('chat.move_tab', { tab: drop.item.id, pane: drop.pane, edge: drop.edge }),
})
host.on<PaneLayout>('chat.layout', next => { layout = next; panes.update({ layout }) }, panes.signal)

function paneCount(node: PaneLayout): number {
  return node.kind === 'pane' ? 1 : node.children.reduce((sum, child) => sum + paneCount(child), 0)
}
```

```tsx
import { useState } from 'react'
import { PaneGroup, TabStrip } from './react-shell.js'
import type { PaneLayout } from './pane-group.js'
import type { Tab } from './tab-strip.js'
import type { ReactNode } from 'react'

export function Workspace(props: {
  layout: PaneLayout
  names: Readonly<Record<string, string>>
  tabs: Readonly<Record<string, { tabs: readonly Tab[], selected: string }>>
  panel(tab: string): ReactNode
}) {
  const [layout, setLayout] = useState(props.layout)
  return <PaneGroup
    label={t('Workspace')}
    layout={layout}
    paneLabel={pane => props.names[pane] ?? pane}
    renderPane={pane => <TabStrip
      label={props.names[pane] ?? pane}
      tabs={props.tabs[pane]?.tabs ?? []}
      selected={props.tabs[pane]?.selected ?? ''}
      labels={{ more: t('More tabs') }}
      onSelect={tab => void host.call('chat.select_tab', { pane, tab })}
      dragKind="tab"
      accepts={['tab']}
      onDrop={(item, index) => void host.call('chat.move_tab', { tab: item.id, pane, index })}
    />}
    renderPanel={props.panel}
    labels={{ resize: pane => t('Resize') + ' ' + pane }}
    paneLimits={() => ({ min: 240 })}
    onLayoutChange={next => {
      setLayout(next)
      void host.call('chat.set_layout', { layout: next })
    }}
    accepts={['tab']}
    onDrop={drop => void host.call('chat.move_tab', { tab: drop.item.id, pane: drop.pane, edge: drop.edge })}
  />
}
```

### 3 Tab strip: tabs of different kinds

A strip on its own holds its contents. The terminal is disposed by the strip when its tab is removed.

```ts
import { tabStrip, type Tab } from './tab-strip.js'
import { terminal } from './terminal.js'

declare function openNewTabMenu(button: HTMLElement): void // sets the anchor of the menu in example 5

let tabs: readonly Tab[] = [
  { id: 'chat-1', label: t('Chat'), glyph: 'message', shortcut: '⌘1', state: { status: 'pending' } },
  { id: 'term-1', label: t('Terminal'), glyph: 'terminal', shortcut: '⌘2', draggable: false },
]
const strip = tabStrip({
  label: t('Open tabs'),
  tabs,
  selected: 'chat-1',
  renderPanel: tab => tab.startsWith('term')
    ? terminal({ label: t('Terminal'), scrollback: 5000, labels: { exitHint: t('Press Control+Shift+Tab to leave the terminal') }, onInput() {}, onResize() {} })
    : document.createElement('section'),
  trailing: document.createElement('div'), // history and share buttons from the host
  labels: {
    more: t('More tabs'), add: t('New tab'), close: name => t('Close') + ' ' + name, pending: t('working'),
    moved: (name, position, count) => name + ', ' + position + ' ' + t('of') + ' ' + count,
  },
  onSelect: selected => strip.update({ selected }),
  onClose(id) {
    tabs = tabs.filter(tab => tab.id !== id)
    strip.update({ tabs })
    void host.call('chat.close_tab', { tab: id })
  },
  onAdd: openNewTabMenu,
  onReorder(id, index) {
    const moved = tabs.find(tab => tab.id === id)
    if (!moved) return
    const rest = tabs.filter(tab => tab.id !== id)
    tabs = [...rest.slice(0, index), moved, ...rest.slice(index)]
    strip.update({ tabs })
    void host.call('chat.move_tab', { tab: id, index })
  },
})
```

```tsx
import { useState } from 'react'
import { TabStrip } from './react-shell.js'
import type { Tab } from './tab-strip.js'
import type { ReactNode } from 'react'

export function PaneTabs(props: { tabs: readonly Tab[], selected: string, panel(tab: string): ReactNode, onNewTab(button: HTMLElement): void }) {
  const [selected, setSelected] = useState(props.selected)
  return <TabStrip
    label={t('Open tabs')}
    tabs={props.tabs}
    selected={selected}
    renderPanel={props.panel}
    labels={{ more: t('More tabs'), add: t('New tab'), close: name => t('Close') + ' ' + name }}
    onSelect={id => {
      setSelected(id)
      void host.call('chat.select_tab', { tab: id })
    }}
    onClose={id => void host.call('chat.close_tab', { tab: id })}
    onAdd={props.onNewTab}
  />
}
```

### 4 Conversation thread: a reply that streams

One subscription for the thread, with the message and part in each chunk. It ends with the thread.

```ts
import { thread, type ThreadLabels } from './thread.js'

export const threadLabels: ThreadLabels = {
  assistant: t('Assistant'), user: t('You'), copy: t('Copy'), copied: t('Copied'),
  waiting: t('waiting'), running: t('running'), done: t('done'), failed: t('failed'),
  toEnd: t('Jump to the end'), trimmed: lines => lines + ' ' + t('earlier lines not shown'),
  diff: { totals: (added, removed) => added + ' ' + t('added') + ', ' + removed + ' ' + t('removed'),
    added: t('added'), removed: t('removed'), newFile: t('new'), deletedFile: t('deleted') },
}
const chat = thread({
  label: t('Conversation'),
  messages: [{ id: 'm1', from: 'user', parts: [{ kind: 'text', id: 'p1', text: 'Rename the helper and run the tests.' }] }],
  empty: t('Ask anything.'),
  maxOutput: 2000,
  labels: threadLabels,
  onAction: (message, action) => void host.call('chat.action', { message, action }),
  onOpenLink: href => void host.call('shell.open', { href }),
})
chat.addMessage({ id: 'm2', from: 'assistant', label: 'Qwen', state: { status: 'pending' }, parts: [
  { kind: 'tools', id: 'tools', label: t('Read 2 files'), items: [
    { id: 't1', label: 'helper.ts', meta: '0.2 s' },
    { id: 't2', label: 'helper.test.ts', state: { status: 'pending' } },
  ] },
  { kind: 'command', id: 'run', command: 'npm test', state: { status: 'pending' } },
  { kind: 'markdown', id: 'text', text: '' },
] })
type Chunk =
  | { kind: 'text', message: string, part: string, text: string }
  | { kind: 'done', message: string, speed: string }
host.stream<Chunk>('chat.follow', { thread: 'th1' }, chunk => {
  if (chunk.kind === 'text') return chat.appendText(chunk.message, chunk.part, chunk.text)
  chat.setPart(chunk.message, { kind: 'command', id: 'run', command: 'npm test' })
  chat.updateMessage(chunk.message, { state: { status: 'done' }, hint: chunk.speed, actions: [
    { id: 'copy', label: t('Copy'), glyph: 'copy' },
    { id: 'retry', label: t('Try again'), glyph: 'refresh' },
  ] })
}, chat.signal)
```

The host can also pass its full snapshot on every tick. Equal parts are left alone and longer text is added to what is shown.

```tsx
import { Thread } from './react-shell.js'
import type { ThreadLabels, ThreadMessage } from './thread.js'
import type { ReactNode } from 'react'

export function Conversation({ snapshot, labels, prompts }: {
  snapshot: readonly ThreadMessage<ReactNode>[], labels: ThreadLabels, prompts: ReactNode
}) {
  return <Thread
    label={t('Conversation')}
    messages={snapshot}
    empty={prompts}
    maxOutput={2000}
    labels={labels}
    onAction={(message, action) => void host.call('chat.action', { message, action })}
    onOpenLink={href => void host.call('shell.open', { href })}
  />
}
```

### 5 Menu: the New tab menu on its button, and a menu at the pointer

```ts
import { menu } from './menu.js'

const newTab = menu({
  label: t('New tab'),
  items: [
    { id: 'chat', label: t('Chat'), hint: t('Talk to a model'), glyph: 'message', shortcut: '⌘T' },
    { id: 'terminal', label: t('Terminal'), hint: t('A shell in a folder'), glyph: 'terminal' },
    { kind: 'group', label: t('Panel layout'), select: 'one', items: [
      { id: 'side', label: t('Side by side'), shortcut: '⌥⌘1', checked: true },
      { id: 'stacked', label: t('Stacked'), shortcut: '⌥⌘2', checked: false },
    ] },
    { kind: 'separator' },
    { kind: 'submenu', id: 'recent', label: t('Recent folders'), items: [{ id: 'folder:/projects/app', label: 'app' }] },
    { id: 'close-all', label: t('Close all tabs'), tone: 'danger' },
  ],
  anchor: null,
  align: 'end',
  onSelect(id) {
    newTab.update({ anchor: null })
    void host.call('chat.command', { id })
  },
  onClose: () => newTab.update({ anchor: null }),
})
document.body.append(newTab)

let open: Element | null = null
/** Pass this to tabStrip as onAdd. A second press on the button closes the menu. */
export function openNewTabMenu(button: HTMLElement) {
  open = open ? null : button
  newTab.update({ anchor: open })
}
```

```tsx
import { useState } from 'react'
import { Menu } from './react-shell.js'
import type { MenuEntry } from './menu.js'
import type { Point } from './shell-types.js'
import type { ReactNode } from 'react'

export function WithContextMenu({ items, children }: { items: readonly MenuEntry[], children: ReactNode }) {
  const [at, setAt] = useState<Point | null>(null)
  return <div onContextMenu={event => {
    event.preventDefault()
    setAt({ x: event.clientX, y: event.clientY })
  }}>
    {children}
    <Menu
      label={t('Tab')}
      items={items}
      anchor={at}
      onClose={() => setAt(null)}
      onSelect={id => {
        setAt(null)
        void host.call('chat.command', { id })
      }}
    />
  </div>
}
```

### 6 Code editor, diff and tree: the Files tab

```ts
import { codeEditor } from './code-editor.js'
import { codeView } from './code-view.js'
import { markdownView } from './markdown-view.js'
import { diff, type DiffHunk } from './diff.js'
import { tree, type TreeNode } from './tree.js'

const editor = codeEditor({
  label: 'main.rs', documentId: 'src/main.rs', defaultValue: 'fn main() {}\n', language: 'rust', undoLimit: 500,
  labels: { exitHint: t('Press Escape, then Tab, to leave the editor') },
  onDirtyChange: dirty => void host.call('files.set_dirty', { path: 'src/main.rs', dirty }),
})
const save = () => host.call('files.write', { path: 'src/main.rs', text: editor.getValue() }).then(() => editor.markSaved())
addEventListener('keydown', event => { if (event.metaKey && event.key === 's') void save() }, { signal: editor.signal })
host.on<{ path: string, text: string, line: number }>('files.open', file => {
  editor.update({ label: file.path, documentId: file.path, defaultValue: file.text })
  if (!editor.revealLine(file.line)) void host.call('files.report_missing_line', file)
}, editor.signal)

// To read a file, without an editor: long files too, only the lines in view exist.
let followFile = true
const reader = codeView({ label: 'notes.txt', documentId: 'notes.txt', text: 'one\ntwo\n',
  onManualScroll() { followFile = false } })
host.on<{ path: string, text: string, line?: number }>('files.show', file => {
  reader.update({ label: file.path, documentId: file.path, text: file.text })
  queueMicrotask(() => { if (followFile && file.line !== undefined) reader.revealLine(file.line) })
}, reader.signal)
host.on<{ line: number }>('files.follow', file => { followFile = reader.revealLine(file.line) }, reader.signal)

const page = markdownView({
  label: 'readme.md', documentId: 'readme.md', text: '# Sample\n\nRead [the plan](plan.md).\n', labels: { copy: t('Copy Markdown'), copied: t('Copied') },
  onOpenLink: (href, kind) => void host.call(kind === 'file' ? 'files.open' : 'links.open', { path: href }),
})

const changes = diff({
  label: t('Changes'),
  view: 'unified',
  labels: { view: t('View'), unified: t('Unified'), split: t('Side by side'), retry: t('Try again'),
    totals: (added, removed) => added + ' ' + t('added') + ', ' + removed + ' ' + t('removed'),
    added: t('added'), removed: t('removed'), newFile: t('new'), deletedFile: t('deleted') },
  files: [
    { id: 'f1', path: 'src/main.rs', language: 'rust', added: 1, removed: 1, hunks: [{ oldStart: 1, newStart: 1, lines: [
      { kind: 'removed', text: 'fn main() {}' },
      { kind: 'added', text: 'fn main() { run() }' },
    ] }] },
    { id: 'f2', path: 'src/run.rs', change: 'added', added: 420, removed: 0, hunks: true },
    { id: 'f3', path: 'cover.png', change: 'added', added: 0, removed: 0, hunks: [], image: { src: 'asset://cover.png', label: t('Cover picture') } },
  ],
  defaultExpanded: ['f1'],
  onViewChange: view => changes.update({ view }),
  actions: [{ id: 'open', label: t('Open in'), glyph: 'external' }, { id: 'more', label: t('File actions'), glyph: 'more', menu: true }],
  onAction: (file, action, button) => void host.call('files.action', { file, action, at: button.getBoundingClientRect() }),
  onLoad: file => host.call('files.diff', { file }) as Promise<readonly DiffHunk[]>,
})

let expanded: readonly string[] = ['src']
const files = tree({
  label: t('Files'),
  items: [
    { id: 'src', label: 'src', glyph: 'folder', children: true },
    { id: 'Cargo.toml', label: 'Cargo.toml', glyph: 'file', meta: '1 KB' },
  ],
  expanded,
  onExpandedChange(next) { expanded = next; files.update({ expanded }) },
  onSelect(id) {
    files.update({ selected: id })
    void host.call('files.open', { path: id })
  },
  labels: { loading: t('Loading'), retry: t('Try again'), menu: name => t('Actions for') + ' ' + name },
  onLoad: id => host.call('files.list', { path: id }) as Promise<readonly TreeNode[]>,
  onMenu: (id, anchor) => void host.call('files.menu', { path: id, at: anchor instanceof Element ? anchor.getBoundingClientRect() : anchor }),
})
host.on<string>('files.changed', folder => files.setChildren(folder, true), files.signal)
document.body.append(editor, reader, page, changes, files)
```

```tsx
import { useRef, useState } from 'react'
import { CodeEditor, CodeView, Diff, Tree, type CodeEditorElement } from './react-shell.js'
import type { DiffFile, DiffLabels, DiffView } from './diff.js'
import type { TreeNode } from './tree.js'

export function FilesTab({ roots, file, changed, diffLabels }: {
  roots: readonly TreeNode[], file: { path: string, text: string }, changed: readonly DiffFile[], diffLabels: DiffLabels
}) {
  const editor = useRef<CodeEditorElement>(null)
  const [expanded, setExpanded] = useState<readonly string[]>([])
  const [selected, setSelected] = useState<string>()
  const [view, setView] = useState<DiffView>('unified')
  const [dirty, setDirty] = useState(false)
  const save = () => {
    const current = editor.current
    if (current) void host.call('files.write', { path: file.path, text: current.getValue() }).then(() => current.markSaved())
  }
  return <>
    <Tree
      label={t('Files')}
      items={roots}
      expanded={expanded}
      onExpandedChange={setExpanded}
      {...(selected === undefined ? {} : { selected })}
      onSelect={id => {
        setSelected(id)
        void host.call('files.open', { path: id })
      }}
      labels={{ loading: t('Loading'), retry: t('Try again') }}
      onLoad={id => host.call('files.list', { path: id }) as Promise<readonly TreeNode[]>}
    />
    <CodeEditor
      ref={editor}
      label={file.path}
      documentId={file.path}
      defaultValue={file.text}
      language="rust"
      undoLimit={500}
      labels={{ exitHint: t('Press Escape, then Tab, to leave the editor') }}
      onDirtyChange={setDirty}
    />
    <button disabled={!dirty} onClick={save}>{t('Save')}</button>
    <CodeView label={file.path} documentId={file.path} text={file.text} />
    <Diff label={t('Changes')} files={changed} view={view} onViewChange={setView} labels={diffLabels} />
  </>
}
```

### 7 Terminal: a shell that runs in the Rust host

Output arrives over a channel. `done` tells Rust how much has been read, so it can hold the process back.

The surface is `terminal.js`. It feeds the output in slices of 8 ms to `terminal-screen.js`, which knows no page: a parser and the lines, three numbers per cell on the screen and text with runs of style above it. Every sequence costs a bounded amount of work. A frame draws the rows in view whose text or style changed, and rows are plain text, so selecting, copying and speech work on them. A copy is read from the kept lines, so it also holds the rows of a long selection that are not in the document. Combining marks, skin tones, flags and joined pictures take the cells of their first character. Not supported: left and right margins, pictures, blinking text, letters that join (Arabic) and text from right to left, which stays in the order of its cells.

```ts
import { terminal } from './terminal.js'

const shell = terminal({
  label: t('Terminal'),
  scrollback: 5000,
  minCols: 24,
  minRows: 2,
  labels: { exitHint: t('Press Control+Shift+Tab to leave the terminal') },
  onInput: data => void host.call('terminal.write', { id: 'term-1', data }),
  onPaste(text) {
    if (text.length <= 4096 && !/[\n\r\u0000-\u0008]/.test(text)) return text
    void host.call('terminal.paste_refused', { id: 'term-1' })
    return null
  },
  onResize: (cols, rows) => void host.call('terminal.resize', { id: 'term-1', cols, rows }),
})
host.stream<Uint8Array>('terminal.attach', { id: 'term-1' }, bytes =>
  shell.write(bytes, () => void host.call('terminal.read', { id: 'term-1', bytes: bytes.length })), shell.signal)
host.on<string>('terminal.exited', id => { if (id === 'term-1') shell.update({ readOnly: true }) }, shell.signal)
document.body.append(shell)
```

```tsx
import { useEffect, useRef } from 'react'
import { Terminal, type TerminalElement } from './react-shell.js'

export function TerminalTab({ id, scrollback, ended }: { id: string, scrollback: number, ended: boolean }) {
  const shell = useRef<TerminalElement>(null)
  useEffect(() => {
    const stop = new AbortController()
    host.stream<Uint8Array>('terminal.attach', { id }, bytes => shell.current?.write(bytes), stop.signal)
    return () => stop.abort()
  }, [id])
  return <>
    <button onClick={() => shell.current?.clear()}>{t('Clear')}</button>
    <Terminal
      ref={shell}
      label={t('Terminal')}
      scrollback={scrollback}
      readOnly={ended}
      labels={{ exitHint: t('Press Control+Shift+Tab to leave the terminal') }}
      onInput={data => void host.call('terminal.write', { id, data })}
      onResize={(cols, rows) => void host.call('terminal.resize', { id, cols, rows })}
    />
  </>
}
```

### 8 Virtual list: a bounded log, and results that open

```ts
import { virtualList } from './virtual-list.js'

const limit = 10000
const lines: { id: number, text: string }[] = []
let next = 0
const log = virtualList({
  label: t('Install log'),
  count: 0,
  rowKey: index => String(lines[index]?.id ?? index),
  rowHeight: 20,
  overflow: 'scroll',
  renderRow: index => lines[index]?.text ?? '',
  followEnd: true,
})
host.stream<string>('setup.log', {}, text => {
  lines.push({ id: next++, text })
  if (lines.length > limit) {
    // The count stays the same, and a list cannot see that rows were exchanged: it is told both changes.
    lines.shift()
    log.splice(0, 1, 0)
    log.splice(lines.length - 1, 0, 1)
  } else log.update({ count: lines.length })
}, log.signal)
```

```tsx
import { useState } from 'react'
import { VirtualList } from './react-shell.js'

export function Results({ rows, opened }: { rows: readonly { id: string, title: string }[], opened: string | null }) {
  const [active, setActive] = useState(0)
  return <VirtualList
    label={t('Search results')}
    role="listbox"
    count={rows.length}
    rowKey={index => rows[index]?.id ?? String(index)}
    rowHeight={32}
    initialRows={12}
    renderRow={index => rows[index]?.title}
    rowState={index => ({ selected: rows[index]?.id === opened, label: rows[index]?.title ?? '' })}
    active={active}
    onActiveChange={setActive}
    onSelect={index => void host.call('search.open', { id: rows[index]?.id })}
  />
}
```

## Dialogs, fields, toasts and tooltips

The second batch, implemented on `core.js`: each `.js` file holds one definition that both forms use. Styles are in `dialog.css` (dialog, drawer and confirmation), `form-field.css`, `toast.css` and `tooltip.css`, on top of `ui.css`. The rules above hold: one options type, the host owns state, text from the caller.

| Contract | File | Entry | DOM | React (`@remixxx/ui/react-dialogs`) |
|---|---|---|---|---|
| Words and language | `labels.d.ts` | `@remixxx/ui/labels` | `setLabels`, `setLocale`, `labels`, `locale` | the same functions |
| Dialog | `dialog.d.ts` | `@remixxx/ui/dialog` | `dialog` | `Dialog` |
| Confirmation | `confirm.d.ts` | `@remixxx/ui/confirm` | `confirm` | `ConfirmDialog`, or `confirm` |
| Form field | `form-field.d.ts` | `@remixxx/ui/form-field` | `formField` | `FormField` |
| Viewer | `viewer.d.ts` | `@remixxx/ui/viewer` | `viewer` | `Viewer` |
| Toasts | `toast.d.ts` | `@remixxx/ui/toast` | `toast`, `toaster` | `toast`, `Toaster` |
| Tooltip | `tooltip.d.ts` | `@remixxx/ui/tooltip` | `tooltip` | `Tooltip` |

What differs from the first batch:

- **Two imperative forms.** `confirm(request)` returns a promise and mounts its own dialog. `toast(options)` writes to one store per document, which the DOM and the React form share. Both can be called from React code.
- **State kept by the component.** A confirmation keeps its busy state and the error of a refused action, from the press until `run` settles. A field without `value` keeps its own text.
- **Built-in words** (Close, Cancel, Working…, Dismiss, Notifications and the line above a typed phrase) come from `setLabels`, in English by default, or from the `labels` option of the component.
- **A tooltip is attached**, so it returns a handle and no element. `<Toaster>` and `<Tooltip>` take no `ref`.
- **Several toasters.** One shows the toasts. A second DOM `toaster()` throws. A React `<Toaster>` never throws: it stands by while another one is active and takes over when that one leaves, with the toasts, their time and the queue as they were. That covers StrictMode and a new layout that mounts before the old one is gone.
- **Toasts and drawers.** An open drawer tells the toasts where to keep clear, through inherited custom properties (`dialog.css`), so they sit beside it or above its footer and never over its buttons.
- **Self-mounted dialogs** (`confirm`, and a `dialog` the host did not place) go into the open modal dialog, else into the themed root `.rx2` of their opener, so they have its tokens.

### The existing exports

All of them keep their signatures and what they do today. The new forms have the same names only under their own entries.

| Existing export | Later |
|---|---|
| `dialog(title, ...children)` in `@remixxx/ui` | A thin view over the new dialog: title and content, no footer. |
| `drawer(trigger, title, content)` in `@remixxx/ui/components` | A thin view over the new dialog with `side: 'end'`. It keeps its wrapper and opens on its trigger. |
| `Drawer`, `DrawerHeader`, `DrawerBody` in `@remixxx/ui/react` | `Drawer` becomes a thin view over `Dialog` with `side` and `size`. Header and body stay as they are. |
| `field(name, options)` in `@remixxx/ui`, `Field` in `@remixxx/ui/react` | Stay. They are the bare input. `formField` puts the same input inside a label, hint and error. |
| `toast(text, options)` in `@remixxx/ui/components` | Stays: one popover that the host mounts and shows. It is not connected to the store. New code uses `@remixxx/ui/toast`. |
| `toast`, `Toast`, `Toaster` in `@remixxx/ui/react` | Done: `toast` and `Toaster` are thin views over the store (`status` is `tone`, `description` is `text`, `icon` is `glyph`, `max` is 8). The ninth toast waits, and the region stays mounted while empty. `react.css` imports `toast.css`. `Toast` stays. |
| `tooltip(trigger, text)` in `@remixxx/ui/components` | A thin view: it keeps its wrapper and attaches the new tooltip with `delay: 0`, which is what it does today. |
| `notice(text, tone)` in `@remixxx/ui` | Stays. The tone `error` has the role alert. |
| `typedConfirmation(options)` in `@remixxx/ui` | Stays: an inline form. `confirm` with `typed` is stricter: upper and lower case must match too. |

Toasts appear above every modal `<dialog>` of the document, so they work over the existing `dialog`, `drawer` and `Drawer` as soon as the toaster of the new form is mounted. Those need no change.

### 9 Words and language

Once, before the first component is made.

```ts
import { setLabels, setLocale } from './labels.js'

setLabels({
  close: t('Close'), cancel: t('Cancel'), working: t('Working…'), failed: t('That didn’t work.'),
  typePhrase: phrase => t('Type') + ' “' + phrase + '” ' + t('to confirm.'),
  dismiss: t('Dismiss'), notifications: t('Notifications'),
  stop: t('Stop'), stopping: t('Stopping…'), copyLog: t('Copy log'), copied: t('Copied'), searchLog: t('Search the log'),
  progressOf: (done, total, unit) => done + ' ' + t('of') + ' ' + total + ' ' + unit,
  timeLeft: duration => t('about') + ' ' + duration + ' ' + t('left'),
  logLines: count => t('Log') + ' · ' + count + ' ' + t(count === 1 ? 'line' : 'lines'),
  stepStates: { done: t('Done'), ok: t('OK'), running: t('In progress'), waiting: t('Waiting'), failed: t('Failed'), missing: t('Missing'), skipped: t('Not run'), stopped: t('Stopped') },
})
setLocale(undefined) // follow <html lang>
```

### 10 Dialog: a form with a footer, and a drawer

The submit button is in the footer and reaches the form through its `form` attribute.

```ts
import { dialog } from './dialog.js'
import { formField } from './form-field.js'

const form = document.createElement('form')
form.id = 'new-rule'
const name = formField({ label: t('Name'), name: 'name', required: true, autofocus: true, placeholder: t('No gore') })
form.append(name)
const add = document.createElement('button') // a button of the library in a real view
add.type = 'submit'
add.setAttribute('form', form.id)
add.textContent = t('Add rule')

const sheet = dialog({
  title: t('New rule'),
  description: t('A rule of this store. It checks prompts and generated text.'),
  content: form,
  footer: add,
  open: true,
  onClose: () => sheet.update({ open: false }),
})
form.addEventListener('submit', event => {
  event.preventDefault()
  name.update({ error: undefined })
  sheet.update({ busy: true })
  host.call('safety.add_rule', new FormData(form))
    .then(() => sheet.update({ busy: false, open: false }))
    .catch(error => {
      sheet.update({ busy: false })
      name.update({ error: String(error) })
    })
}, { signal: sheet.signal })
```

```tsx
import { Dialog } from './react-dialogs.js'
import type { ReactNode } from 'react'

/** What Model calls Inspector today. */
export function Inspector({ title, open, onClose, children }: {
  title: string, open: boolean, onClose(): void, children: ReactNode
}) {
  return <Dialog title={title} side="end" open={open} onClose={onClose} content={children} />
}
```

### 11 Confirmation: a typed phrase, and a confirmation over a drawer

The host can refuse. Then the confirmation stays open with the message, and the promise stays undecided.

```ts
import { confirm } from './confirm.js'
import { toast } from './toast.js'

/** `view` is the signal of the view that asks. */
export async function revoke(mac: { id: string, shown: string }, view: AbortSignal) {
  const confirmed = await confirm({
    title: t('Revoke access'),
    text: mac.shown + ': ' + t('the Mac is disconnected and its login ends for good. It needs a new code to join.'),
    action: t('Revoke'),
    danger: true,
    typed: 'revoke',
    run: () => host.call('hub.revoke', { confirmation: 'revoke', id: mac.id }),
    signal: view,
  })
  if (confirmed) toast({ tone: 'success', title: t('Access revoked'), text: mac.shown })
}
```

Rendered inside a drawer, it opens above it. The toast is shown and announced above whatever is still open.

```tsx
import { useState } from 'react'
import { ConfirmDialog, toast } from './react-dialogs.js'

export function RemovePost({ id }: { id: string }) {
  const [asking, setAsking] = useState(false)
  return <>
    <button onClick={() => setAsking(true)}>{t('Remove')}</button>
    <ConfirmDialog
      open={asking}
      title={t('Remove this post?')}
      text={t('It disappears from the site. You can restore it later.')}
      action={t('Remove')}
      danger
      run={async () => {
        const result = await host.call('posts.remove', { id }) as { ok: boolean, error?: string }
        if (!result.ok) throw new Error(result.error ?? '')
      }}
      onResult={confirmed => {
        setAsking(false)
        if (confirmed) toast({ tone: 'success', title: t('Post removed') })
      }}
    />
  </>
}
```

### 12 Form field: a key that is never kept, and a custom control

Without `value` the field keeps its own text. The host reads it once from the form and clears it.

```ts
import { formField } from './form-field.js'

const form = document.createElement('form')
const key = formField({
  label: t('API key'), name: 'key', type: 'password', required: true, autocomplete: 'off',
  hint: t('Sent once to the Keychain. It is not shown again.'),
})
const base = formField({ label: t('API base URL'), name: 'base', type: 'url', placeholder: 'https://api.example.com/v1' })
const budget = formField({ label: t('Monthly budget'), name: 'budget', type: 'number', prefix: '$', suffix: t('per month') })
form.append(base, key, budget)
form.addEventListener('submit', event => {
  event.preventDefault()
  const data = new FormData(form)
  form.reset()
  host.call('providers.save', data).catch(error => key.update({ error: String(error) }))
}, { signal: key.signal })
```

```tsx
import { useState } from 'react'
import { FormField } from './react-dialogs.js'

export function SignIn({ problem }: { problem: string }) {
  const [email, setEmail] = useState('')
  const [role, setRole] = useState('helper')
  return <form>
    <FormField
      label={t('Email')} type="email" name="email" autocomplete="email" required
      value={email} onChange={setEmail} error={problem}
    />
    <FormField
      label={t('Role')} hint={t('A Manager works on its own sites.')}
      control={link => <select {...link} name="role" value={role} onChange={event => setRole(event.currentTarget.value)}>
        <option value="helper">{t('Helper')}</option>
        <option value="manager">{t('Manager')}</option>
      </select>}
    />
  </form>
}
```

### 12a Viewer: a picture with zoom

The viewer is a dialog without a panel. The host owns `open` and `zoom`.

```ts
import { viewer } from './viewer.js'

export function showPicture(picture: HTMLImageElement) {
  const view = viewer({
    title: t('Picture'),
    content: picture,
    open: true,
    zoom: 1,
    onZoom: zoom => view.update({ zoom }),
    onClose: () => { view.update({ open: false }); setTimeout(() => view.dispose(), 400) },
    labels: { zoom: t('Zoom'), zoomIn: t('Zoom in'), zoomOut: t('Zoom out') },
  })
  return view
}
```

```tsx
import { Viewer } from './react-dialogs.js'
import type { ReactNode } from 'react'

/** A table that is too wide for the message it stands in. */
export function WideTable({ open, onClose, children }: { open: boolean, onClose(): void, children: ReactNode }) {
  return <Viewer title={t('Table')} frame="card" open={open} onClose={onClose} content={children} />
}
```

### 13 Toasts: one toaster, and a toast that is replaced by its ID

```ts
import { toast, toaster } from './toast.js'

document.querySelector('.rx2')?.append(toaster({ max: 3, queue: 20 })) // once, when the app starts, inside the themed root

export async function sync(provider: string) {
  const id = toast({ title: t('Syncing'), glyph: 'loader', duration: 0, dismissible: false })
  try {
    await host.call('providers.sync', { provider })
    toast({ id, tone: 'success', title: t('Synced') })
  } catch (error) {
    toast({ id, tone: 'error', title: t('The sync failed'), text: String(error), duration: 20000,
      action: { label: t('Try again'), run: () => void sync(provider) } })
  }
}
```

```tsx
import { Toaster, toast } from './react-dialogs.js'
import type { ReactNode } from 'react'

/** In the root layout. It also shows what DOM code sends with toast() from './toast.js'. */
export function Layout({ children }: { children: ReactNode }) {
  return <>
    {children}
    <Toaster max={3} queue={20} position="bottom-end" />
  </>
}

export function reportFailure(report: ReactNode) {
  toast({ id: 'studio-run', tone: 'error', title: t('That didn’t work'), text: report, duration: 20000 })
}
```

### 14 Tooltip: on a button that has its own name

```ts
import { tooltip } from './tooltip.js'

const inspect = document.createElement('button')
inspect.setAttribute('aria-label', t('Inspector'))
const tip = tooltip(inspect, { text: t('Show details of the request'), shortcut: '⌥⌘I', side: 'bottom' })
host.on<boolean>('requests.inspector', open => {
  tip.update({ text: open ? t('Hide details of the request') : t('Show details of the request') })
}, tip.signal)
```

```tsx
import { Tooltip } from './react-dialogs.js'

export function CopyLink({ onCopy }: { onCopy(): void }) {
  return <Tooltip text={t('Copy the public link')} side="top">
    <button aria-label={t('Copy link')} onClick={onCopy}>⧉</button>
  </Tooltip>
}
```

## Status, logs, steps and actions

The third batch, on `core.js`: the parts the approved screens drew by hand. Each has its own entry and its own style sheet on top of `ui.css`, and the React forms come from `@remixxx/ui/react-status`. The rules above hold: one options type, the host owns state, text from the caller or from `labels.js`.

| Contract | File | Entry | DOM | React (`@remixxx/ui/react-status`) |
|---|---|---|---|---|
| Status block | `status-block.d.ts` | `@remixxx/ui/status-block` | `statusBlock` | `StatusBlock` |
| Progress | `progress.d.ts` | `@remixxx/ui/progress` | `progress` | `Progress` |
| Log block | `log-block.d.ts` | `@remixxx/ui/log-block` | `logBlock` | `LogBlock` |
| Log list | `log-list.d.ts` | `@remixxx/ui/log-list` | `logList` | `LogList` of `react-shell` |
| Preview frame, pin, anchored card | `preview.d.ts` | `@remixxx/ui/preview` | `previewFrame`, `pin`, `anchorCard` | `PreviewFrame`, `Pin`, `AnchorCard` of `react-shell` |
| Segment bar | `segment-bar.d.ts` | `@remixxx/ui/segment-bar` | `segmentBar` | `SegmentBar` of `react-shell` |
| Chips of the message field | `prompt-chips.d.ts` | `@remixxx/ui/prompt-chips` | `promptChips` | `PromptChips` of `react-shell` |
| List foot | `list-foot.d.ts` | `@remixxx/ui/list-foot` | `listFoot` | `ListFoot` |
| Column list | `column-list.d.ts` | `@remixxx/ui/column-list` | `columnList`, `virtualColumnList` | `ColumnList`, `VirtualColumnList` of `react-shell` |
| Review desk | `review.d.ts` | `@remixxx/ui/review` | `reviewDesk` | `ReviewDesk` of `react-review` |
| Step list | `step-list.d.ts` | `@remixxx/ui/step-list` | `stepList` | `StepList` |
| Action bar | `action-bar.d.ts` | `@remixxx/ui/action-bar` | `actionBar` | `ActionBar` |
| Spinner | `spinner.d.ts` | `@remixxx/ui/spinner` | `spinner` | `Spinner` |
| Fact list | `fact-list.d.ts` | `@remixxx/ui/fact-list` | `factList` | `FactList` |

- **Buttons are data.** Every button of these parts is an `ActionButton` (`action-bar.d.ts`): an ID, a label, a tone. The part draws it and reports the press with the ID, so the UI, the keyboard and Chat call the same typed action of the host. A button may name that action itself, with `action` and `args` (`stopAction` on a progress): the element carries `data-action` and `data-args`, and the callback gets them after its other values.
- **Style sheets.** `status-block.css` brings `progress.css`, `log-block.css` and `spinner.css` with it, `step-list.css` brings `spinner.css`, and `log-block.css` brings `virtual-list.css`. The others stand alone.
- **Words** (Stop, Stopping…, Copy log, the state words of the steps, the amounts of a progress) are in `labels.d.ts`.
- **The log loads the virtual list** only when it is opened with more than 200 lines.
- **Size**, minified and gzipped, without what they share with the rest of the library (`core.js` 2.1 KB, `icons.js` 5.0 KB, `labels.js` 0.5 KB): status block 3.5 KB with the log block, progress and buttons in it, log block 2.2 KB, progress 0.9 KB, action bar 0.8 KB, fact list 0.7 KB, step list 0.6 KB, spinner 0.3 KB, all seven 4.2 KB in either form. The style sheets are 3.4 KB together. The virtual list (5.0 KB) is a chunk of its own.

### 15 Status block: a failure with steps and a log, and a running job with Stop

The step list is the block's free place. The host changes one step, and only that row changes.

```ts
import { statusBlock } from './status-block.js'
import { stepList, type Step } from './step-list.js'

let steps: readonly Step[] = [
  { id: 'files', label: t('Checked the model files'), state: 'done' },
  { id: 'start', label: t('Started the engine'), state: 'done' },
  { id: 'load', label: t('Loading the text model'), state: 'failed', reason: t('Stopped at 9.2 of 17 GB') },
]
const list = stepList({ label: t('Steps of the start'), steps })
const failure = statusBlock({
  title: t('Engine did not start'),
  what: t('The text model did not load: its file is incomplete.'),
  safe: t('All sites stay online. Nothing was changed.'),
  next: t('Starting again downloads the missing part first, about 4 minutes.'),
  content: list,
  actions: [{ id: 'engine.start', label: t('Start engine'), tone: 'primary' }, { id: 'logs.open', label: t('Open Logs'), tone: 'ghost' }],
  onAction: id => void host.call(id, {}),
  log: { lines: [], source: 'engine', actions: [{ id: 'logs.reveal', label: t('Show in Finder'), glyph: 'folderOpen', tone: 'ghost' }],
    onAction: (id, source) => void host.call(id, { source }) },
})
host.stream<string>('engine.log', {}, line => failure.appendLog(line), failure.signal)
host.on<{ id: string, state: Step['state'] }>('engine.step', change => {
  steps = steps.map(step => step.id === change.id ? { id: step.id, label: step.label, state: change.state } : step)
  list.update({ steps })
}, failure.signal)
document.body.append(failure)
failure.focus()
```

```tsx
import { StatusBlock } from './react-status.js'

export function Download({ job, stopping }: { job: { part: string, done: number, total: number, seconds: number }, stopping: boolean }) {
  return <StatusBlock
    tone="running"
    glyph="download"
    title={t('Downloading 4 updates')}
    what={t('Nothing changes on this Mac until every download is checked.')}
    next={t('Stop keeps what is already downloaded.')}
    progress={{
      label: job.part, done: job.done, total: job.total, unit: 'MB', secondsLeft: job.seconds,
      stopping, stopName: t('Stop the download'), onStop: () => void host.call('updates.stop', {}),
    }}
  />
}
```

A compact block stands under a row of a list.

```tsx
import { StatusBlock } from './react-status.js'

export function StoreProblem({ site }: { site: string }) {
  return <StatusBlock
    compact
    tone="warning"
    title={t('Its store does not answer')}
    what={t('Posts are kept and go out when it is back.')}
    actions={[{ id: 'retry', label: t('Try now'), name: t('Try now') + ': ' + site }]}
    onAction={() => void host.call('stores.retry', { site })}
  />
}
```

### 16 Progress: a job in a row, with Stop

```ts
import { progress } from './progress.js'

const row = progress({ label: t('Writing posts'), detail: t('Garden notes'), onStop: () => {
  row.update({ stopping: true })
  void host.call('autopilot.stop', {})
}, stopName: t('Stop writing posts') })
host.on<{ done: number, total: number, seconds: number }>('autopilot.progress', now => {
  row.update({ done: now.done, total: now.total, unit: t('posts'), secondsLeft: now.seconds })
}, row.signal)
```

### 17 Log block: lines that arrive while a job runs

```ts
import { logBlock } from './log-block.js'

const log = logBlock({
  lines: [],
  source: 'setup',
  maxLines: 10000,
  actions: [{ id: 'reveal', label: t('Show in Finder'), glyph: 'folderOpen', tone: 'ghost', name: t('Show the log file in Finder') }],
  onAction: (id, source) => void host.call('logs.' + id, { source }),
  onCopy: text => host.call('clipboard.write', { text }) as Promise<void>,
})
host.stream<string>('setup.log', {}, line => log.append(line), log.signal)
```

```tsx
import { useEffect, useRef, useState } from 'react'
import { LogBlock, type LogBlockElement } from './react-status.js'

export function JobLog({ job, earlier }: { job: string, earlier: readonly string[] }) {
  const log = useRef<LogBlockElement>(null)
  const [open, setOpen] = useState(false)
  useEffect(() => {
    const stop = new AbortController()
    host.stream<string>('jobs.log', { job }, line => log.current?.append(line), stop.signal)
    return () => stop.abort()
  }, [job])
  return <LogBlock ref={log} lines={earlier} source={job} open={open} onOpenChange={setOpen} search />
}
```

### 18 Step list: checks of a system

```tsx
import { StepList } from './react-status.js'
import type { Step } from './step-list.js'

export function Checks({ checks }: { checks: readonly Step[] }) {
  return <StepList label={t('System check')} steps={checks} />
}

export const sample: readonly Step[] = [
  { id: 'reach', label: t('Reach the server'), detail: t('Answered in 41 ms'), state: 'ok' },
  { id: 'install', label: t('Install the store'), state: 'running' },
  { id: 'key', label: t('Make the key'), state: 'waiting' },
  { id: 'backup', label: t('Make the first backup'), state: 'skipped', reason: t('Turned off in Settings') },
]
```

### 19 Action bar: Back, a locked main button with its reason, and only Stop while it runs

```ts
import { actionBar } from './action-bar.js'

const form = document.createElement('form') // the fields of the step, from the host
const bar = actionBar({
  label: t('Connect a store'),
  start: [{ id: 'back', label: t('Back'), glyph: 'chevronLeft', tone: 'ghost' }],
  end: [{ id: 'connect', label: t('Connect'), tone: 'primary', disabled: true }],
  reason: t('Enter the address of the store.'),
  onAction(id) {
    if (id === 'stop') return void host.call('stores.stop', {})
    if (id === 'back') return void host.call('stores.back', {})
    bar.update({ start: [], end: [{ id: 'stop', label: t('Stop'), name: t('Stop making the store') }], reason: undefined })
    void host.call('stores.connect', new FormData(form))
  },
})
form.addEventListener('input', () => {
  const ready = form.checkValidity()
  bar.update({ end: [{ id: 'connect', label: t('Connect'), tone: 'primary', disabled: !ready }], reason: ready ? undefined : t('Enter the address of the store.') })
}, { signal: bar.signal })
document.body.append(form, bar)
```

```tsx
import { ActionBar } from './react-status.js'

export function Footer({ missing, onContinue, onBack }: { missing: string, onContinue(): void, onBack(): void }) {
  return <ActionBar
    label={t('Set up Remixxx')}
    start={[{ id: 'back', label: t('Back'), glyph: 'chevronLeft', tone: 'ghost' }]}
    end={[{ id: 'continue', label: t('Continue'), tone: 'primary', disabled: missing !== '' }]}
    reason={missing}
    onAction={id => id === 'back' ? onBack() : onContinue()}
  />
}
```

**The wizard's footer should be this view.** `wizard.js` draws its own `<footer>` with five `button(...)` calls and its own rules for the row and for a locked button in `wizard.css`. It can call `view` from `action-bar.js` in their place: `actionsView({ label: p.label, className: 'ui-wizard-actions', pinned: false, start: [back], reason: invalid, end: [cancel, close, skip, main], onAction: id => e.on[id]() }, h, { id, root: e.row })`. Each button is an `ActionButton` with the ID the wizard uses today (`back`, `cancel`, `close`, `skip`, `continue`), `tone: 'neutral'` or `'primary'`, `disabled` where it is locked and `hidden` where the wizard hides it, so every button keeps its element and its place. `press` in the wizard's engine stays the one place that decides whether a press counts, and its focus rescue keeps working on `e.row`. What changes for the wizard: the reason gets the ID `<id>-why`, the end buttons stand in `.ui-actions-end`, and the locked look is the one of `action-bar.css`.

### 20 Spinner and fact list

```ts
import { spinner } from './spinner.js'
import { factList } from './fact-list.js'

const checking = spinner({ label: t('Looking for new versions') })
const store = factList({
  label: t('The store'),
  facts: [
    { id: 'address', label: t('Address'), value: 'https://stores.example.com/garden-notes', action: { id: 'copy', label: t('Copy'), name: t('Copy the address') } },
    { id: 'size', label: t('Size'), value: '224 KB' },
  ],
  onAction: (fact, action) => void host.call('stores.' + action, { fact }),
})
document.body.append(checking, store)
```

```tsx
import { FactList, Spinner } from './react-status.js'

export function Connected({ address, checking }: { address: string, checking: boolean }) {
  return <>
    {checking && <Spinner label={t('Checking the store')} />}
    <FactList facts={[
      { id: 'address', label: t('Address'), value: <code>{address}</code> },
      { id: 'key', label: t('Key'), value: t('In the Keychain'), action: { id: 'replace', label: t('Replace') } },
    ]} onAction={(fact, action) => void host.call('stores.' + action, { fact })} />
  </>
}
```

## Settings pages

`settings.js`, with `settings.css` after `ui.css`. In React `react-settings.js`. Every part is a definition on `core.js`. The positional `settingsPage`, `settingsSection` and `setting` of the main entry draw the same classes and stay as they are: use them for a title, a sentence and rows, and the parts below when a page needs a slot.

- **Page.** `settingsPage` is the scrolling region: a column of 768, the title at 112 (32 in a low or narrow window), the first block 32 under the header, sections 40 apart. `tabs` stand under the title, with a search field at the end of their line if you give one after them. `tabs` and `bar` stay in view while the page scrolls under them; with both, only `bar` does. What scrolls ends at 92 (12 in a low or narrow window), below the controls of the window. A control that takes the focus from the keyboard is brought clear of that edge and of the bar. `header` is for `settingsHeader`, the bar of a page that was opened from another page.
- **Header.** `settingsHeader` stands in `header` of the page: Back, the way to this page, buttons at the end. A page of `trail` with `href` is a link, one without it calls `onTrail`.
- **Row.** 69 high with a description, 52 with a button, 44 with a switch. The text has a column of 584; with `wide: true` it takes all the room beside the control. `truncate` keeps a title that a person wrote on one line. A control beside the text needs its own name. A row that adds something has `lead: avatar({ icon: icon('plus'), tone: 'neutral', size: 36 })`. With `href` or `onPress` the whole text is one link or button, and a `control` stays outside it.
- **State of a row.** `state: { label: 'Installed', tone: 'success' }` on a row sets a dot before its description. The color never stands alone: `label` is the word a screen reader says, and without a `hint` it is the description.
- **Two closer forms.** `rows: 'compact'` on a page or a section gives rows of 61, `spacing: 'close'` on a page gives sections 24 apart with headings of 32, and under a directory head sections 22 apart, headings of 33 with their rule in both sizes, and rows of 68 (60 with `rows` on the page or the section), and on a section a distance of 16 to the one before. Two sections with a heading that form one group stand 38 apart, not 40: `spacing: 'group'` on the second one.
- **Small heading.** `small: true` on a section is a heading of 13 without a rule, close under the part it belongs to. It keeps its `level` for screen readers.
- **Rows apart.** `rows: 'apart'` on a section sets its rows 12 from each other without rules, for things to choose from, such as projects.
- **A button that changes its words** takes `widest: 'Updating…'` and is as wide in each state. The longest words are laid out unseen and are not read aloud. Its text stands in a span `.r-button-room`; React changes the children as usual.
- **Controls in a row** need no style of the host: a button and a dropdown (`tone: 'well'`) are 28 high, a text field 36 and filled, a number field 28. A text field is 224 wide unless `controlWidth` says another width.
- **Bar.** Put `controlBar` of the main entry into `bar`: tabs or a search field take the room, filters and buttons stand at the end, all of one height. `{ control, width }` keeps a filter from changing its size with its value. In a narrow window the controls take the next line.
- **Text.** `settingsText` is a paragraph in the quiet color. `tone: 'lead'` is the opening text of a page in full ink, `caption` stands under a table, `empty` in the place of rows, `loading` with a busy mark while the rows of a section are fetched. `actions` are buttons at the end of the line. For one long text on a page use `textEditor` with `plain: true`.
- **Group.** `settingsGroup` is a heading that opens rows, such as one day of a history. In its rows the description stands beside the title. Groups follow each other in a section.
- **Output.** `settingsOutput` stands right after the row it belongs to and shows what a check or a command returned, with a button that copies it, a `message` and `actions`. The state in the row itself is `badge(text, tone, { dot: true })`. For a log that grows use the log block.
- **Usage.** `settingsUsage` draws one bar and its parts below, with `title` and `actions` above it. The bar is hidden from assistive technology, the list carries the values. With `look: 'card'` it is one limit in a frame: a title, a line with `hint` at its start and `text` at its end, and a thin bar with the role meter instead of the list. `details: { label, items }` adds a line under the parts that opens a list of names and amounts; it opens as a group does.
- **Table.** For a few rows with controls. The first column stays, and the arrows take one page of columns. At the end an arrow is `aria-disabled` and keeps the focus. `plain: true` leaves out the frame and the fill. For long lists use the virtual list.
- **Beside a picture.** `settingsSplit` puts rows or a plain table beside `media`, 318 wide unless `mediaWidth` says another width. Below 580 the picture stands under them. In a table `controlWidth` gives all dropdowns one width.
- **Intro.** `settingsIntro` opens a page about one feature: `title`, `text` and `actions` on the left, `media` in the right half, 340 high or more. With `media` and `actions` alone it is a picture of the whole width with the buttons in its lower corner.
- **Narrow.** Below 580 of its own width the page lets a control wrap under a text that would get less than 150.
- **Checks.** `node --test site/ui-settings.test.mjs`, in jsdom with React 19.

### 21 Settings page: a section, a row with a field, a table

```ts
import { button, toggle } from './index.js'
import { formField } from './form-field.js'
import { settingsPage, settingsRow, settingsSection, settingsTable } from './settings.js'

const rules = settingsTable({
  label: 'Rules by folder',
  columns: [{ id: 'folder', title: 'Folder' }, { id: 'read', title: 'Read' }],
  rows: [{ id: 'notes', cells: ['Notes', button('Always', { tone: 'well', after: 'chevronDown' })] }],
})
export const page = settingsPage({
  title: 'General',
  hint: 'What applies to every workspace',
  content: [
    settingsSection({
      title: 'Copies',
      content: [
        settingsRow({ title: 'Keep a copy', hint: 'Saves the last version before a change', control: toggle('Keep a copy', true) }),
        settingsRow({ title: 'Prefix', control: formField({ label: 'Prefix', labelHidden: true, value: 'copy-' }), controlWidth: 160 }),
      ],
    }),
    settingsSection({ title: 'Rules', rule: false, content: rules }),
  ],
})
```

```tsx
import { SettingsPage, SettingsRow, SettingsSection } from './react-settings.js'

export function General({ copies, onCopies }: { copies: boolean, onCopies: (on: boolean) => void }) {
  return <SettingsPage title="General" hint="What applies to every workspace" content={
    <SettingsSection title="Copies" content={
      <SettingsRow title="Keep a copy" hint="Saves the last version before a change" control={
        <input className="r-switch" type="checkbox" role="switch" aria-label="Keep a copy" checked={copies} onChange={event => onCopies(event.currentTarget.checked)} />
      } />
    } />
  } />
}
```

## Search picker, and the marks of a state

| Contract | File | Entry | DOM | React (`@remixxx/ui/react-shell`) |
|---|---|---|---|---|
| Search picker | `search-picker.d.ts` | `@remixxx/ui/search-picker` | `searchPicker` | `SearchPicker` |

- **The picker is content.** It draws a field, the rows found and commands under them, and closes nothing. The host puts it into `popover(trigger, title, picker, { header: false, align: 'start' })`, which gives the focus to the field (`data-autofocus`), closes on Escape and on a press outside, and gives the focus back to its button. The host closes the pop-up in `onSelect` and calls `clear()` when it closed.
- **Look.** `look: 'menu'` draws the field, the rows and the pop-up as a menu with a search field does, from the same parts (`menu-search.js`, `menu.css`). Roles and keys stay those of the picker. `line` is `search.line` of a menu.
- **Commands** stand under the rows, or above them with `above: true`. `note` is a muted word after a name, such as a date.
- **Search.** `items` are searched in the page, by name and detail, without accents and case: the text of each is folded once per array, so the same array must come with every update. `recent` are the rows before anything is typed. A host that searches elsewhere gives `results` after `onQuery`. At most `limit` rows are drawn, and a caption says how many more were found.
- **Keys and speech.** Focus stays in the field (a combobox). Down and Up move the active descendant through rows and commands and round, Return chooses it. The item in use is the selected option. The number found is said once after typing.
- **One focus ring for a list under a field.** The marked row has the fill. After Down or Up it also has the ring of the library (`data-keys` on the root), until the pointer moves. The command menu (`spotlight`, `CommandPalette`) does the same. With more contrast asked for in the system the marked row always has the ring.
- **Marks of a state, one shape each, so that colour is never the only sign:** stop sign (filled) for a failure, triangle for a warning, two bars for a pause, a square for what a person stopped, a clock for a state that is not known now, a broken link for what is off or not connected. `statusBlock` has the tones `error`, `warning`, `question`, `running`, `paused`, `stopped`, `unknown`, `off`, `done` and `info`. A step that was stopped has the square, a failed one the stop sign, as have the mark `error` of `navRow` and a toast with the tone `error`. `icon('stopSign')` draws the filled shape by itself (`iconFill`).

### 22 Search picker: the site of a workspace, searched by the host

```ts
import { button } from './index.js'
import { popover } from './components.js'
import { searchPicker, type PickerItem } from './search-picker.js'

declare const recent: readonly PickerItem[]
const trigger = button(t('Garden notes'), { after: 'chevronsUpDown' })
let asked = ''
const picker = searchPicker({
  label: t('Choose a site'), placeholder: t('Find among 1,284 sites'), heading: t('Recent'), recent, value: 'garden',
  commands: [{ id: 'all', label: t('All 1,284 sites') }, { id: 'new', label: t('New site…') }],
  onQuery(text) {
    asked = text
    picker.update({ busy: true })
    // The answer to an older text is dropped.
    void host.call('sites.search', { text, limit: 50 }).then(found => { if (asked === text) picker.update({ results: found as PickerItem[], busy: false }) })
  },
  onSelect(site) {
    panel.hidePopover()
    trigger.focus()
    void host.call('workspace.select', { site })
  },
  onCommand(command) {
    panel.hidePopover()
    void host.call('workspace.open', command === 'new' ? { page: 'sites', new: true } : { page: 'sites' })
  },
})
const panel = popover(trigger, t('Choose a site'), picker, { header: false, align: 'start' }).lastElementChild as HTMLElement
panel.addEventListener('toggle', () => { if (!panel.matches(':popover-open')) picker.clear() })
```

## Verify the examples

After installing the development dependencies, run `sh site/ui-checks/shell-contracts.sh site/ui-checks/node_modules`. This compiles the snippets in isolation. Use the interaction tests in the repository to check component behavior and verify focus, layout and accessibility in your target browsers.
