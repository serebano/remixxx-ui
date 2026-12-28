import assert from 'node:assert/strict'
import { readFileSync, writeFileSync, readdirSync } from 'node:fs'
import { join } from 'node:path'

export function discovery(dist, { commit, repository, version, build }) {
  const site = 'https://ui.remi.xxx/'
  const project = 'https://github.com/' + repository
  const base = project + '/blob/' + commit + '/'
  const text = path => readFileSync(new URL('../' + path, import.meta.url), 'utf8')
  const agents = text('AGENTS.md').replace(/\]\((?![a-z]+:|#|\/)([^)\s]+)\)/gi, (_,target) =>
    '](' + new URL(target,base).href + ')')
  assert(agents.trim().length > 0)
  const write = (file, body) => writeFileSync(join(dist, file), body, { flag:'wx' })
  const read = file => readFileSync(join(dist, file), 'utf8')
  write('AGENTS.md', agents)
  try { write('agents.md', agents) } catch (e) {
    if (e.code !== 'EEXIST' || process.platform === 'linux') throw e
    assert.equal(read('agents.md'), agents)
  }
  const info = [
    '# Remixxx UI',
    '> Web components for JavaScript and React 19, with CSS and TypeScript declarations.',
    'Version ' + version + ', build ' + build + '. Source revision ' + commit + '.',
    '## Start here',
    '- [Explorer](' + site + '): Try the components and inspect their source.',
    '- [Example gallery](' + site + 'examples.html): Browse interactive examples.',
    '- [Agent instructions](' + site + 'AGENTS.md): Check integration and testing guidance.',
    '- [Quick start](' + base + 'README.md): Install and use the package.',
    '- [Public API](' + base + 'API.md): Check supported imports and declarations.',
    '- [Component guide](' + site + 'lib/README.md): Review options and usage.',
    '- [Full documentation](' + site + 'llms-full.txt): Read the current documentation together.',
    '## Distribution',
    '- [Package](' + site + 'remixxx-ui-' + version + '.tgz): Install @remixxx/ui locally.',
    '- [Checksums](' + site + 'SHA256SUMS): Verify the archive.',
    '- [Release metadata](' + site + 'latest.json): Check version and build.',
    '- [Source](' + project + '): Review the public repository.',
    '- [License](' + base + 'LICENSE): MIT for original code.',
    '- [Third-party notices](' + base + 'THIRD_PARTY.md): Review dependencies.'
  ].join('\n')+'\n'
  write('llms.txt', info)
  write('llm.txt', info)
  const sections = ['AGENTS.md','README.md','API.md','site/ui/lib/README.md','CONTRIBUTING.md','THIRD_PARTY.md','LICENSE']
  const docs = sections.map(path => {
    const body = text(path).replace(/\]\((?![a-z]+:|#|\/)([^)\s]+)\)/gi, (_,target) =>
      '](' + new URL(target,base+path).href + ')')
    return 'Source: ' + base + path + '\n\n' + body.trim()
  })
  write('llms-full.txt', [info,...docs].join('\n\n---\n\n')+'\n')
  write('robots.txt', 'User-agent: *\nAllow: /\nSitemap: '+site+'sitemap.xml\n')
  write('sitemap.xml', '<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n' +
    ['', 'examples.html'].map(path => '  <url><loc>'+site+path+'</loc></url>').join('\n')+'\n</urlset>\n')
  assert.equal(read('llm.txt'),read('llms.txt'))
  assert.equal(read('AGENTS.md'),read('agents.md'))
  if(process.platform==='linux') assert(readdirSync(dist).includes('agents.md'))
}
