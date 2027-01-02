import assert from 'node:assert/strict'
import { readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'

const origin = 'https://ui.remi.xxx/'
const social = 'social.png'
const copy = {
  'index.html': {
    title: 'Remixxx UI — Web components for JavaScript and React',
    description: 'Explore accessible controls, layouts and charts. Copy examples and use modular JavaScript, CSS tokens and TypeScript declarations in your web app.',
    heading: 'Remixxx UI',
    link: './examples.html',
    action: 'Browse the examples'
  },
  'examples.html': {
    title: 'Component examples — Remixxx UI',
    description: 'Try Remixxx UI controls, layouts and agent components. Explore interactive examples, inspect code and choose a component for your web project.',
    heading: 'Remixxx UI examples',
    link: './',
    action: 'Open the component explorer'
  }
}

export function metadata(root, { commit, repository }) {
  assert.equal(repository, 'serebano/remixxx-ui')
  assert(/^[a-f0-9]{40}$/.test(commit) && !/^0+$/.test(commit))
  const pkg = JSON.parse(readFileSync(join(root, 'lib/package.json')))
  assert.equal(pkg.name, '@remixxx/ui')
  assert.equal(pkg.license, 'MIT')
  assert(/^\d+\.\d+\.\d+$/.test(pkg.version))
  const repo = 'https://github.com/' + repository
  const card = readFileSync(new URL('../assets/social.png', import.meta.url))
  assert.equal(card.subarray(0, 8).toString('hex'), '89504e470d0a1a0a')
  assert.equal(card.readUInt32BE(16), 1200)
  assert.equal(card.readUInt32BE(20), 630)
  writeFileSync(join(root, social), card, { flag: 'wx' })
  for (const [file, { title, description, heading, link, action }] of Object.entries(copy)) {
    const url = file === 'index.html' ? origin : origin + file
    const data = {
      '@context': 'https://schema.org', '@type': 'SoftwareSourceCode', name: 'Remixxx UI',
      description, url, image: origin + social, codeRepository: repo, version: pkg.version,
      programmingLanguage: ['JavaScript', 'CSS', 'TypeScript'],
      license: repo + '/blob/' + commit + '/LICENSE', runtimePlatform: 'Web browser'
    }
    let html = readFileSync(join(root, file), 'utf8')
    assert.equal(html.match(/<title>/g)?.length, 1)
    assert.equal(html.match(/<noscript>/g)?.length, 1)
    assert(html.includes('href="./favicon.svg"'))
    assert(!html.includes('rel="canonical"'))
    const tags = [
      '<title>' + title + '</title>',
      '<link rel="icon" type="image/png" sizes="192x192" href="./mark.png">',
      '<link rel="apple-touch-icon" href="./apple-touch-icon.png">',
      '<meta name="description" content="' + description + '">',
      '<link rel="canonical" href="' + url + '">',
      ...Object.entries({
        'og:type': 'website', 'og:site_name': 'Remixxx UI', 'og:url': url,
        'og:title': title, 'og:description': description, 'og:image': origin + social,
        'og:image:width': '1200', 'og:image:height': '630', 'og:image:type': 'image/png',
        'og:image:alt': 'Remixxx UI for JavaScript and React'
      }).map(([key, value]) => '<meta property="' + key + '" content="' + value + '">'),
      ...Object.entries({
        card: 'summary_large_image', title, description, image: origin + social,
        'image:alt': 'Remixxx UI for JavaScript and React'
      }).map(([key, value]) => '<meta name="twitter:' + key + '" content="' + value + '">'),
      '<script type="application/ld+json">' + JSON.stringify(data) + '</script>'
    ].join('\n  ')
    const summary = '<main><h1>' + heading + '</h1><p>' + description +
      '</p><nav aria-label="Documentation"><a href="' + link + '">' + action +
      '</a> · <a href="./llms.txt">Documentation index</a></nav>' +
      '<p>Enable JavaScript to try the controls or <a href="./remixxx-ui-' + pkg.version +
      '.tgz" download>download the library</a>.</p></main>'
    const fallback = file === 'index.html'
      ? '<p>Enable JavaScript to try the controls.</p><nav aria-label="Documentation">' +
        '<a href="./examples.html">Browse the examples</a> · <a href="./llms.txt">Documentation index</a></nav>'
      : summary
    html = html.replace(/  <meta name="description"[^>]*>\n/, '')
      .replace(/<title>[^<]+<\/title>/, () => tags)
      .replace(/<noscript>[^]*?<\/noscript>/, () => '<noscript>' + fallback + '</noscript>')
    assert.equal(html.match(/<meta name="description"/g)?.length, 1)
    assert.equal(html.match(/<main\b/g)?.length, 1)
    assert.equal(html.match(/<h1\b/g)?.length, 1)
    writeFileSync(join(root, file), html)
  }
}
