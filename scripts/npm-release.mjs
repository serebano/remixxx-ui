// Publication of the package to the npm registry, used by the Pages workflow.
//   node scripts/npm-release.mjs decide [version]           prints publish or already-published
//   node scripts/npm-release.mjs publish <tarball>          trusted publishing first, then NPM_TOKEN
//   node scripts/npm-release.mjs verify <version> <sha256>  the registry must carry the package that Pages serves
import { spawn } from 'node:child_process'
import { createHash } from 'node:crypto'
import { appendFileSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import { setTimeout as sleep } from 'node:timers/promises'
import { fileURLToPath } from 'node:url'

const NAME = '@remixxx/ui'
const REGISTRY = 'https://registry.npmjs.org/'

function parse(version) {
  const match = /^(\d+)\.(\d+)\.(\d+)(?:-([0-9A-Za-z.-]+))?(?:\+[0-9A-Za-z.-]+)?$/.exec(version)
  if (!match) throw new Error('Not a semantic version: ' + version)
  return { core: match.slice(1, 4).map(Number), pre: match[4] ?? '' }
}

// A release comes after its prereleases. Prereleases of one release are ordered as text only.
function compare(a, b) {
  const x = parse(a), y = parse(b)
  for (let i = 0; i < 3; i++) if (x.core[i] !== y.core[i]) return x.core[i] - y.core[i]
  if (x.pre === y.pre) return 0
  if (!x.pre || !y.pre) return x.pre ? -1 : 1
  return x.pre < y.pre ? -1 : 1
}

// The registry document is null when the package is unknown.
export function decide(document, version) {
  parse(version)
  const published = Object.keys(document?.versions ?? {})
  if (published.includes(version)) return 'already-published'
  const newest = published.sort(compare).at(-1)
  if (newest && compare(newest, version) >= 0) {
    throw new Error(`${NAME} ${version} is not higher than the published ${newest}; raise the version`)
  }
  return 'publish'
}

// An anonymous read. The abbreviated document is enough to know the versions.
export async function registryDocument(get = fetch) {
  const response = await get(REGISTRY + NAME.replace('/', '%2f'),
    { headers: { accept: 'application/vnd.npm.install-v1+json' }, signal: AbortSignal.timeout(30000) })
  if (response.status === 404) return null
  if (response.status !== 200) throw new Error('The registry answered ' + response.status)
  return response.json()
}

export function requireTools(npmVersion, nodeVersion) {
  for (const [tool, found, least] of [['npm', npmVersion, '11.5.1'], ['Node.js', nodeVersion, '22.14.0']]) {
    if (compare(found, least) < 0) throw new Error(`Trusted publishing needs ${tool} ${least} or newer, found ${found}`)
  }
}

export function npm(args, env, { cwd, echo = chunk => process.stderr.write(chunk) } = {}) {
  return new Promise((done, fail) => {
    const child = spawn('npm', args, { cwd, env, stdio: ['ignore', 'pipe', 'pipe'] })
    let stdout = '', output = ''
    child.stdout.on('data', chunk => { stdout += chunk; output += chunk; echo(chunk) })
    child.stderr.on('data', chunk => { output += chunk; echo(chunk) })
    child.on('error', fail)
    child.on('close', status => done({ status, stdout, output }))
  })
}

const taken = /cannot publish over the (?:previously published|existing) version/i
const code = output => /^npm (?:error|ERR!) code (\S+)/m.exec(output)?.[1]
const unauthorised = ['ENEEDAUTH', 'E401', 'E403', 'E404']
const existing = 'npm: already published'

// Returns the line for the log and tells the workflow when it published. Every real failure is thrown.
export async function publish({ tarball, env = process.env, run = npm, registry = REGISTRY }) {
  const { NPM_TOKEN: token, NODE_AUTH_TOKEN: _, ...clean } = env
  const args = ['publish', resolve(tarball), '--access', 'public', '--registry', registry]
  const failed = result => new Error(`npm publish failed (${code(result.output) ?? 'exit ' + result.status})`)
  // No token is present here, so the detailed log is safe and says why trusted publishing was not accepted.
  const done = way => {
    if (env.GITHUB_OUTPUT) appendFileSync(env.GITHUB_OUTPUT, 'published=true\n')
    return 'published with ' + way
  }
  const first = await run([...args, '--loglevel', 'verbose'], clean)
  if (first.status === 0) return done('trusted publishing')
  if (taken.test(first.output)) return existing
  // Without any credential npm stops with ENEEDAUTH: that alone means nothing is set up yet.
  if (!token && code(first.output) === 'ENEEDAUTH') return 'npm: skipped, neither a trusted publisher nor NPM_TOKEN is set'
  if (!token || !unauthorised.includes(code(first.output))) throw failed(first)
  const folder = mkdtempSync(join(tmpdir(), 'npm-release-'))
  try {
    const userconfig = join(folder, 'npmrc')
    // The file names the variable. The secret itself is never written.
    writeFileSync(userconfig, registry.replace(/^https?:/, '') + ':_authToken=${NODE_AUTH_TOKEN}\n')
    const second = await run([...args, '--provenance', '--userconfig', userconfig], { ...clean, NODE_AUTH_TOKEN: token })
    if (second.status === 0) return done('NPM_TOKEN')
    if (taken.test(second.output)) return existing
    throw failed(second)
  } finally {
    rmSync(folder, { recursive: true, force: true })
  }
}

// Downloads the published package into an empty folder. The registry accepts a package and serves it later:
// 2.148.0 was not there after five minutes, so the wait is twenty.
export async function verify({ version, sha256, env = process.env, run = npm, registry = REGISTRY, attempts = 120, delay = 10000 }) {
  const folder = mkdtempSync(join(tmpdir(), 'npm-verify-'))
  try {
    for (let attempt = 1; ; attempt++) {
      const result = await run(['pack', `${NAME}@${version}`, '--registry', registry, '--prefer-online',
        '--cache', join(folder, 'cache')], env, { cwd: folder })
      if (result.status === 0) break
      if (attempt >= attempts) throw new Error(`The registry does not serve ${NAME}@${version} yet`)
      await sleep(delay)
    }
    const found = createHash('sha256').update(readFileSync(join(folder, `remixxx-ui-${version}.tgz`))).digest('hex')
    if (found !== sha256) throw new Error(`The registry package ${found} differs from the Pages package ${sha256}`)
    return found
  } finally {
    rmSync(folder, { recursive: true, force: true })
  }
}

async function main([command, first, second]) {
  if (command === 'decide') {
    const version = first ?? JSON.parse(readFileSync(new URL('../site/ui/lib/package.json', import.meta.url))).version
    const decision = decide(await registryDocument(), version)
    console.error(decision === 'publish' ? `npm: ${NAME} ${version} is not published yet` : `npm: already published ${NAME} ${version}`)
    console.log(decision)
  } else if (command === 'publish' && first) {
    requireTools((await npm(['--version'], process.env, { echo: () => {} })).stdout.trim(), process.versions.node)
    console.log(await publish({ tarball: first }))
  } else if (command === 'verify' && first && second) {
    console.log('registry and Pages carry the same package ' + await verify({ version: first, sha256: second }))
  } else {
    throw new Error('Use: decide [version] | publish <tarball> | verify <version> <sha256>')
  }
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  await main(process.argv.slice(2)).catch(error => {
    console.error(error.message)
    process.exitCode = 1
  })
}
