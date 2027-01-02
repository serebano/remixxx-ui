// The publication to the npm registry and the workflow that runs it: node --test site/ui-npm-release.test.mjs
// npm itself runs here against a registry on this machine. Nothing leaves it.
import { test, before, after } from 'node:test'
import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { createServer } from 'node:http'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { decide, npm, publish, registryDocument, requireTools, verify } from '../scripts/npm-release.mjs'

const published = (...versions) => ({ versions: Object.fromEntries(versions.map(version => [version, {}])) })

test('an unknown package and a higher version are published, a published one is left alone', () => {
  assert.equal(decide(null, '2.0.0'), 'publish')
  assert.equal(decide(published(), '2.0.0'), 'publish')
  assert.equal(decide(published('2.9.0', '2.1.0'), '2.10.0'), 'publish')
  assert.equal(decide(published('2.0.0', '2.1.0'), '2.0.0'), 'already-published')
})

test('a version lower than a published one fails, and prereleases do not crash', () => {
  assert.throws(() => decide(published('2.10.0', '2.1.0'), '2.9.0'), /2\.9\.0 is not higher than the published 2\.10\.0/)
  assert.equal(decide(published('3.0.0-beta.1'), '3.0.0'), 'publish')
  assert.equal(decide(published('2.0.0'), '2.1.0-rc.1'), 'publish')
  assert.throws(() => decide(published('3.0.0'), '3.0.0-beta.2'), /not higher/)
  assert.throws(() => decide(null, 'next'), /Not a semantic version/)
})

test('only a 404 means that the package is unknown', async () => {
  const answer = status => async url => {
    assert.equal(url, 'https://registry.npmjs.org/@remixxx%2fui')
    return { status, json: async () => published('1.0.0') }
  }
  assert.equal(await registryDocument(answer(404)), null)
  assert.deepEqual(await registryDocument(answer(200)), published('1.0.0'))
  await assert.rejects(registryDocument(answer(503)), /503/)
})

test('trusted publishing asks for recent tools', () => {
  assert.doesNotThrow(() => requireTools('11.5.1', '22.14.0'))
  assert.throws(() => requireTools('11.5.0', '26.0.0'), /npm 11\.5\.1 or newer, found 11\.5\.0/)
  assert.throws(() => requireTools('12.0.0', '22.13.9'), /Node\.js 22\.14\.0/)
})

const secret = 'test-only-value'
const folder = mkdtempSync(join(tmpdir(), 'npm-release-test-'))
const [userconfig, globalconfig] = ['user', 'global'].map(name => join(folder, name + '-npmrc'))
writeFileSync(userconfig, '')
writeFileSync(globalconfig, '')
// Built from nothing, so that no credential of this machine or of a runner can take part.
const env = { PATH: process.env.PATH, HOME: folder, npm_config_userconfig: userconfig, npm_config_globalconfig: globalconfig,
  npm_config_cache: join(folder, 'cache'), npm_config_offline: 'false', npm_config_fetch_retries: '0',
  npm_config_update_notifier: 'false' }
let registry, server, tarball, bytes, answer, uploads, missing

before(async () => {
  writeFileSync(join(folder, 'package.json'), JSON.stringify({ name: '@remixxx/ui', version: '1.0.0',
    publishConfig: { access: 'public', provenance: true } }))
  assert.equal((await npm(['pack'], env, { cwd: folder, echo: () => {} })).status, 0)
  tarball = join(folder, 'remixxx-ui-1.0.0.tgz')
  bytes = readFileSync(tarball)
  server = createServer((request, response) => {
    const send = (status, body) => response.writeHead(status, { 'content-type': 'application/json' }).end(JSON.stringify(body))
    request.resume().on('end', () => {
      if (request.method === 'PUT') {
        uploads.push(request.headers.authorization)
        return send(...answer)
      }
      if (request.url === '/package.tgz') return response.writeHead(200).end(bytes)
      if (request.url !== '/@remixxx%2fui' || missing-- > 0 || !uploads.length) return send(404, { error: 'Not found' })
      send(200, { name: '@remixxx/ui', 'dist-tags': { latest: '1.0.0' }, versions: { '1.0.0': { name: '@remixxx/ui', version: '1.0.0',
        dist: { tarball: registry + 'package.tgz', integrity: 'sha512-' + createHash('sha512').update(bytes).digest('base64') } } } })
    })
  })
  await new Promise(done => server.listen(0, '127.0.0.1', done))
  registry = `http://127.0.0.1:${server.address().port}/`
})

after(() => {
  server?.close()
  rmSync(folder, { recursive: true, force: true })
})

// The real npm. Provenance needs a hosted runner, so it is switched off here after being checked.
const output = join(folder, 'github-output')
const told = () => readFileSync(output, 'utf8')

async function attempt(extra, reply = [201, { ok: true }]) {
  answer = reply
  uploads = []
  writeFileSync(output, '')
  const calls = []
  const run = (args, given) => {
    const file = args[args.indexOf('--userconfig') + 1]
    calls.push({ args, env: given, npmrc: args.includes('--userconfig') ? readFileSync(file, 'utf8') : '' })
    return npm([...args, '--provenance=false'], given, { echo: () => {} })
  }
  const result = publish({ tarball, env: { ...env, GITHUB_OUTPUT: output, ...extra }, run, registry })
  return { result: await result.catch(error => error), calls }
}

test('without a trusted publisher and without a token nothing is uploaded and the job can end green', async () => {
  const { result, calls } = await attempt({ NPM_TOKEN: '' })
  assert.equal(result, 'npm: skipped, neither a trusted publisher nor NPM_TOKEN is set')
  assert.equal(calls.length, 1)
  assert.deepEqual(uploads, [])
  assert.equal(told(), '')
})

test('the token is used only after npm found no other credential, and is never written down', async () => {
  const { result, calls } = await attempt({ NPM_TOKEN: secret })
  assert.equal(result, 'published with NPM_TOKEN')
  assert.equal(told(), 'published=true\n')
  assert.equal(calls.length, 2)
  assert.ok(!JSON.stringify([calls[0].env, calls[0].args]).includes(secret), 'the first attempt carries no token')
  assert.equal(calls[1].env.NODE_AUTH_TOKEN, secret)
  assert.ok(calls[1].args.includes('--provenance'))
  assert.ok(!calls[1].args.includes('verbose') && !calls[1].args.join(' ').includes(secret))
  assert.match(calls[1].npmrc, /:_authToken=\$\{NODE_AUTH_TOKEN\}\n$/)
  assert.deepEqual(uploads, ['Bearer ' + secret])
})

test('a version that the registry already has counts as published', async () => {
  const { result } = await attempt({ NPM_TOKEN: secret },
    [403, { error: 'You cannot publish over the previously published versions: 1.0.0.' }])
  assert.equal(result, 'npm: already published')
  assert.equal(told(), '')
})

// The exchange itself needs GitHub, so npm is stood in for here.
test('a first attempt that succeeds is trusted publishing, and no token goes with it', async () => {
  writeFileSync(output, '')
  const calls = []
  const run = async (args, given) => { calls.push(given); return { status: 0, output: '' } }
  assert.equal(await publish({ tarball, env: { GITHUB_OUTPUT: output, NPM_TOKEN: secret, NODE_AUTH_TOKEN: secret }, run }),
    'published with trusted publishing')
  assert.deepEqual(calls, [{ GITHUB_OUTPUT: output }])
  assert.equal(told(), 'published=true\n')
})

test('a real failure of the registry fails the job', async () => {
  const { result } = await attempt({ NPM_TOKEN: secret }, [500, { error: 'broken' }])
  assert.match(result.message, /npm publish failed \(E500\)/)
  const refused = await attempt({ NPM_TOKEN: secret }, [403, { error: 'Forbidden' }])
  assert.match(refused.result.message, /E403/)
  assert.equal(told(), '')
})

test('the registry package is compared with the Pages package, also when the registry lags', async () => {
  uploads = ['done']
  missing = 2
  const sha256 = createHash('sha256').update(bytes).digest('hex')
  const options = { version: '1.0.0', env, registry, delay: 10, run: (args, given, place) => npm(args, given, { ...place, echo: () => {} }) }
  assert.equal(await verify({ ...options, sha256 }), sha256)
  await assert.rejects(verify({ ...options, sha256: '0'.repeat(64) }), /differs from the Pages package/)
  missing = 5
  await assert.rejects(verify({ ...options, sha256, attempts: 2 }), /does not serve/)
  // A first publication needed about two minutes: the wait by default covers five.
  const source = readFileSync(new URL('../scripts/npm-release.mjs', import.meta.url), 'utf8')
  const [, tries, pause] = /export async function verify\(\{[^}]*attempts = (\d+), delay = (\d+)/.exec(source)
  assert.ok(tries * pause >= 290000, 'the wait for the registry is at least about five minutes')
})

const workflow = readFileSync(new URL('../.github/workflows/pages.yml', import.meta.url), 'utf8')
const jobs = Object.fromEntries(workflow.slice(workflow.indexOf('\njobs:\n')).split(/\n(?=  [\w-]+:\n)/).slice(1)
  .map(text => [text.match(/^  ([\w-]+):/)[1], text]))
const line = (job, key) => jobs[job].match(new RegExp('^    ' + key + ': (.*)$', 'm'))?.[1]

test('the npm job runs only where the deployment runs, never for a pull request or a fork', () => {
  assert.deepEqual(Object.keys(jobs), ['check', 'deploy', 'npm'])
  assert.equal(line('npm', 'needs'), '[check, deploy]')
  assert.equal(line('npm', 'if'), line('deploy', 'if'))
  for (const guard of ["github.repository_id == '1515719491'", 'github.event.repository.private == false',
    "github.event_name == 'push'", "github.ref == 'refs/heads/main'", 'github.event.forced == false']) {
    assert.ok(line('npm', 'if').includes(guard), guard)
  }
  assert.ok(!line('npm', 'if').includes('||'))
  assert.doesNotMatch(workflow, /pull_request_target|workflow_dispatch/)
})

test('the npm job has its own environment and only the rights it needs', () => {
  assert.match(workflow, /^permissions: \{\}$/m)
  assert.equal(line('npm', 'environment'), 'npm')
  assert.match(jobs.npm, /\n    permissions:\n      contents: read\n      id-token: write\n    \S/)
  assert.match(jobs.npm, /\n      group: web-npm-release\n      cancel-in-progress: false\n/)
})

test('the token reaches one step, and every action is pinned', () => {
  const steps = workflow.split(/\n(?=      - )/)
  assert.equal(steps.filter(step => step.includes('NPM_TOKEN')).length, 1)
  assert.equal(workflow.match(/secrets\./g).length, 1)
  assert.match(jobs.npm, /\n        env:\n          NPM_TOKEN: \$\{\{ secrets\.NPM_TOKEN \}\}\n        run: node scripts\/npm-release\.mjs publish /)
  assert.doesNotMatch(workflow, /NODE_AUTH_TOKEN|registry-url/)
  for (const use of workflow.match(/uses: .*/g)) assert.match(use, /^uses: actions\/[\w-]+@[a-f0-9]{40} # v[\d.]+$/)
})
