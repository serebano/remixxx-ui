// This command has no deployment privileges. Use a disposable environment for untrusted changes.
import assert from 'node:assert/strict'
import { execFileSync, spawnSync } from 'node:child_process'
import { readFileSync, readdirSync } from 'node:fs'
import { createRequire } from 'node:module'
import { fileURLToPath } from 'node:url'

const root = fileURLToPath(new URL('../', import.meta.url))
const tools = new URL('../site/ui-checks/', import.meta.url)
const locked = JSON.parse(readFileSync(new URL('package.json', tools))).devDependencies
const deps = fileURLToPath(new URL('node_modules/', tools))
const req = createRequire(new URL('package.json', tools))
for (const [name, version] of Object.entries(locked)) {
  assert.equal(req('./node_modules/' + name + '/package.json').version, version, name)
}
const options = { cwd: root, stdio: 'inherit', env: {
  ...process.env, UI_DEPS: deps, npm_config_ignore_scripts: 'true', npm_config_offline: 'true'
} }
const run = (...args) => execFileSync(process.execPath, args, options)
run('scripts/api.mjs')
run('site/ui-checks/syntax-data.mjs', '--check')
const suites = readdirSync(new URL('../site/', import.meta.url)).filter(n => /^ui[\w.-]*\.test\.mjs$/.test(n))
assert(suites.length > 0)
const result = spawnSync(process.execPath, ['--test', '--test-reporter=tap', '--test-concurrency=2',
  ...suites.sort().map(n => 'site/' + n), 'tests/examples.test.mjs'],
  { ...options, maxBuffer: 32 * 1024 * 1024, encoding: 'utf8', stdio: ['ignore', 'pipe', 'inherit'] })
if (result.error) throw result.error
const summary = result.stdout
if (result.status !== 0) {
  console.error(summary)
  process.exit(1)
}
console.log(summary.slice(summary.lastIndexOf('\n1..')))
assert.match(summary, /^# pass [1-9]\d*$/m)
for (const field of ['skipped', 'todo', 'cancelled', 'fail']) {
  assert(summary.split('\n').includes('# ' + field + ' 0'), 'Incomplete suite: ' + field)
}
execFileSync('sh', ['site/ui-checks/shell-contracts.sh', deps], options)
run('site/ui-checks/types.mjs')
run('site/ui-checks/test-consumer-build.mjs')
run('site/ui-checks/budget.mjs')
