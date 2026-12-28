// Lists that the examples hand to promptBox. A host brings its own.
export const models = [
  { label: 'Automatic', hint: 'Chooses a model for each task' },
  { label: 'Large', hint: 'For long and difficult work' },
  { label: 'Small', hint: 'For quick answers' },
]
export const approvals = [
  { label: 'Ask every time', hint: 'Each change to a file and each request online waits for you' },
  { label: 'Ask when risky', hint: 'Routine steps run, the rest waits for you' },
  { label: 'Never ask', hint: 'Nothing waits for you, also outside this project', tone: 'warning' },
]
export const levels = [
  { label: 'Quick' }, { label: 'Balanced' }, { label: 'Thorough' },
  { label: 'Maximum', hint: 'Slower, and uses more of your plan' },
]

const commands = [
  { label: 'Brief', hint: 'Say what the result should be', glyph: 'pointer', insert: '/brief ' },
  { label: 'Plan', hint: 'Write the steps before the work starts', glyph: 'list', insert: '/plan ' },
  { label: 'Rewrite', hint: 'Say it again, shorter', glyph: 'edit', insert: '/rewrite ' },
  { label: 'Review', hint: 'Check the changes of this chat', glyph: 'check', insert: '/review ' },
]
const files = ['Outline.md', 'Palette.json', 'Review.md', 'Layout notes.md']
  .map(label => ({ label, glyph: 'file', group: 'Files', insert: '@' + label.replaceAll(' ', '-') + ' ' }))

export const add = [
  { label: 'Files and folders', glyph: 'paperclip', shortcut: '⌘U', pick: 'files', group: 'Add' },
  { label: 'Choose folder', glyph: 'folderOpen', pick: 'folder', group: 'Add' },
  { label: 'Attach a file of this project', glyph: 'folder', group: 'Add', items: files },
  ...commands.map(command => ({ ...command, group: 'Commands' })),
]
export const suggest = { '/': commands, '@': files }
