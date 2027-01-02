// Where the package is installed from, for every page and document that shows a command.
// Set `registry` to true once @remixxx/ui is on the npm registry and the published package was compared with this site's.
export const registry = false
export const name = '@remixxx/ui'
/** The address of the package of one version on this site. It always works, also after the registry has it. */
export const archive = version => `https://ui.remi.xxx/remixxx-ui-${version}.tgz`
/** One command per package manager, in the order of the tabs. */
export function installs(version) {
  const from = registry ? name : archive(version), named = registry ? name : name + '@' + from
  return [['npm', 'npm install ' + from], ['pnpm', 'pnpm add ' + from], ['yarn', 'yarn add ' + named], ['bun', 'bun add ' + named]]
}
/** A page without a build tool: the browser resolves the package name through an import map to this site. */
export const importMap = `<link rel="stylesheet" href="https://ui.remi.xxx/lib/ui.css">
<script type="importmap">
{ "imports": { "@remixxx/ui": "https://ui.remi.xxx/lib/index.js" } }
</script>
<main class="rx2"></main>
<script type="module">
  import { button } from '@remixxx/ui'

  document.querySelector('main').append(button('Continue', { tone: 'primary' }))
</script>`

/**
 * The install command with a tab per package manager and Copy. `parts` are the library's `segmented` and `iconButton`;
 * `copy(text)` is the page's way to copy.
 */
export function installBox(version, { segmented, iconButton }, copy) {
  const all = installs(version), box = document.createElement('div'), line = document.createElement('div'), code = document.createElement('code')
  let current = all[0][0]
  const command = () => all.find(([tool]) => tool === current)[1]
  const show = tool => { current = tool; code.textContent = command() }
  box.className = 'install'
  line.className = 'install-line'
  line.append(code, iconButton('Copy install command', 'copy', () => copy(command())))
  box.append(segmented('Package manager', all.map(([tool]) => ({ value: tool, label: tool })), current, show), line)
  show(current)
  return box
}
