#!/usr/bin/env node
// What only a browser can tell about the library: whether it knows every selector, and where a few parts end up. See lib-checks.html.
// PLAYWRIGHT_PATH=<playwright-core> node site/ui-checks/lib-checks.mjs [folder that holds lib and the examples]
// ENGINE=webkit takes the WebKit of Playwright in place of the installed Chrome. `serve` can be used with another browser:
// window.__run() on the page gives the findings by check.
import { createReadStream, existsSync, readdirSync, readFileSync, statSync } from 'node:fs'
import http from 'node:http'
import { createRequire } from 'node:module'
import { extname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { entries, preludes } from './css-lists.mjs'

const here = fileURLToPath(new URL('.', import.meta.url))
const TYPES = { html: 'text/html', js: 'text/javascript', mjs: 'text/javascript', css: 'text/css', json: 'application/json', png: 'image/png', svg: 'image/svg+xml' }
/** Parts of one engine. The other one drops the rule, which is what it is for, so the selector is tried without them.
    A nested selector that starts with > stands for one below its parent. */
const vendor = /::-(webkit-(color-swatch(-wrapper)?|details-marker|(inner|outer)-spin-button|(meter|progress)-bar|meter-optimum-value|progress-value|search-cancel-button|slider-(runnable-track|thumb))|moz-(color-swatch|(meter|progress)-bar|range-(thumb|track)))(?![\w-])/g

/** Every selector of the library's style sheets, each once per file. remixxx.css serves the mockups only. */
export function selectorsOf(lib) {
  const sheets = readdirSync(lib).filter(name => name.endsWith('.css') && name !== 'remixxx.css')
  return { sheets, selectors: sheets.flatMap(file => [...new Set([...preludes(readFileSync(resolve(lib, file), 'utf8'))].flatMap(({ text }) => entries(text)))]
    .map(selector => ({ file, selector, plain: selector.replace(vendor, '').replace(/^(?=[>+~]|$)/, '*') }))) }
}
/** Serves the page on this Mac only. Resolves to the server and the address of the page. */
export function serve(ui = resolve(here, '../ui')) {
  const server = http.createServer((request, response) => {
    const path = decodeURIComponent(new URL(request.url, 'http://x').pathname)
    if (path === '/checks.json') return response.writeHead(200, { 'content-type': TYPES.json }).end(JSON.stringify(selectorsOf(resolve(ui, 'lib'))))
    if (/^\/stand\/(stand\.html|(?:stand|fixture|field-suite|canvas-suite|routing-suite)\.mjs)$/.test(path)) {
      const file = resolve(here, path.slice(7))
      response.writeHead(200, { 'content-type': TYPES[extname(file).slice(1)] + '; charset=utf-8', 'cache-control': 'no-store' })
      return createReadStream(file).pipe(response)
    }
    const file = path === '/' ? resolve(here, 'lib-checks.html') : path.startsWith('/ui/') ? resolve(ui, path.slice(4)) : ''
    if (!file || path !== '/' && !file.startsWith(resolve(ui) + '/') || !existsSync(file) || !statSync(file).isFile()) return response.writeHead(404).end()
    response.writeHead(200, { 'content-type': (TYPES[extname(file).slice(1)] || 'application/octet-stream') + '; charset=utf-8', 'cache-control': 'no-store' })
    createReadStream(file).pipe(response)
  })
  return new Promise(done => server.listen(0, '127.0.0.1', () => done({ server, url: `http://127.0.0.1:${server.address().port}/` })))
}
/** Prints the findings and says whether there are none. */
export function report(found) {
  for (const [name, bad] of Object.entries(found)) console.log((bad.length ? 'FAIL ' : 'ok   ') + name + bad.map(one => '\n       ' + one).join(''))
  return Object.values(found).every(bad => !bad.length)
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const { chromium, webkit } = createRequire(import.meta.url)(process.env.PLAYWRIGHT_PATH || 'playwright')
  const { server, url } = await serve(process.argv[2] && resolve(process.argv[2]))
  const browser = await (process.env.ENGINE === 'webkit' ? webkit.launch() : chromium.launch({ channel: process.env.PLAYWRIGHT_CHANNEL || 'chrome' }))
  let good = true
  try {
    // Once with a pointer and once as a touch screen.
    for (const hasTouch of [false, true]) {
      const page = await (await browser.newContext({ viewport: { width: 1100, height: 800 }, hasTouch, isMobile: hasTouch, reducedMotion: 'reduce' })).newPage()
      page.on('pageerror', error => { good = false; console.log('FAIL ' + error.message) })
      await page.goto(url)
      await page.waitForFunction(() => window.__ready)
      console.log(hasTouch ? 'touch' : 'pointer')
      good = report(await page.evaluate(() => window.__run())) && good
    }
  } finally { await browser.close(); server.close() }
  process.exitCode = good ? 0 : 1
}
