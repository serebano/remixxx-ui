// The manifest covers the static build. Provenance binds that manifest to Git.
import { metadata } from './metadata.mjs'
import { discovery } from './discovery.mjs'
import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { lstatSync, readFileSync, readdirSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
const root = fileURLToPath(new URL('../dist/', import.meta.url))
const { GITHUB_SHA: commit, GITHUB_REPOSITORY: repository } = process.env
assert.equal(repository, 'serebano/remixxx-ui-web')
assert(/^[a-f0-9]{40}$/.test(commit) && !/^0+$/.test(commit))
const read = key => readFileSync(join(root, key))
const sha = body => createHash('sha256').update(body).digest('hex')
const raw = readFileSync(new URL('../dist.manifest.json', import.meta.url))
const table = JSON.parse(raw)
assert(lstatSync(root.slice(0,-1)).isDirectory())
const found = {}
for (const key of readdirSync(root,{recursive:true}).sort()) {
  const stat = lstatSync(join(root,key))
  if (stat.isDirectory()) { assert.equal(key,'lib'); continue }
  assert(stat.isFile() && stat.nlink === 1, key)
  assert(/^(?:lib\/)?[A-Za-z0-9_][A-Za-z0-9_.-]*\.(?:html|m?js|css|png|svg|json|md|d\.ts|tgz)$|^SHA256SUMS$/.test(key), key)
  const hash = sha(read(key))
  if (key.startsWith('rx-')) assert(key.includes('-'+hash.slice(0,24)+'.'), key)
  found[key]=hash
}
assert.deepEqual(found,table)
const {version,build} = JSON.parse(read('latest.json'))
const archive = 'remixxx-ui-'+version+'.tgz'
assert.equal(read('SHA256SUMS').toString(),table[archive]+'  '+archive+'\n')
assert(table[archive])
metadata(root, {commit,repository})
discovery(root, {commit,repository,version,build})
const publicFiles = {...found}
for (const key of readdirSync(root,{recursive:true})) {
  const stat = lstatSync(join(root,key))
  if (stat.isDirectory()) { assert.equal(key,'lib'); continue }
  assert(stat.isFile() && stat.nlink===1)
  if (!Object.hasOwn(found,key)) assert(/^(?:agents\.md|AGENTS\.md|llms?(?:-full)?\.txt|robots\.txt|sitemap\.xml|[a-z0-9-]+\.(?:png|jpe?g|webp))$/.test(key),key)
  publicFiles[key]=sha(read(key))
  if (Object.hasOwn(found,key) && !key.endsWith('.html')) assert.equal(publicFiles[key],found[key])
}
for(const key of ['AGENTS.md','agents.md']) publicFiles[key]=sha(read(key))
for(const key of ['index.html','examples.html']) {
  const html=read(key).toString()
  const canonical='https://ui.remi.xxx/'+(key==='index.html'?'':key)
  assert(html.includes('rel="canonical"') && html.includes('href="'+canonical+'"'))
  const ld=[...html.matchAll(/<script[^>]*type="application\/ld\+json"[^>]*>([\s\S]*?)<\/script>/g)]
  assert(ld.length>0)
  for(const m of ld) assert(JSON.parse(m[1]))
  const image=html.match(/<meta[^>]*property="og:image"[^>]*>/)?.[0].match(/content="([^"]+)"/)?.[1]
  assert(image?.startsWith('https://ui.remi.xxx/'))
  assert(Object.hasOwn(publicFiles,new URL(image).pathname.slice(1)))
}
for (const base of ['https://ui.remi.xxx/','https://serebano.github.io/remixxx-ui-web/']) {
  const seen = new Set()
  function resolve(from, ref) {
    const url = new URL(ref,base+from)
    assert(url.href.startsWith(base), ref)
    const name = url.pathname.slice(new URL(base).pathname.length) || 'index.html'
    assert(Object.hasOwn(publicFiles,name), from+' → '+ref)
    if (seen.has(name)) return
    seen.add(name)
    const text = read(name).toString()
    if (name.endsWith('.html')) {
      for(const m of text.replaceAll('<link rel="canonical" href="https://ui.remi.xxx/'+(name==='index.html'?'':name)+'">','').matchAll(/(?:src|href)="([^"]+)"/g)) resolve(name,m[1])
    } else if(name.startsWith('rx-')) {
      for(const m of text.matchAll(/["'](\.\/rx-[a-z0-9-]+\.(?:css|js))["']/g)) resolve(name,m[1])
    }
  }
  for(const ref of ['#workspace','#code','#buttons','examples.html#inventory','latest.json']) resolve('',ref)
  assert(seen.has(archive) && seen.has('index.html') && seen.has('examples.html'))
  console.log(base, seen.size, 'reachable assets')
}
const manifest=JSON.stringify(Object.fromEntries(Object.entries(publicFiles).sort(([a],[b])=>a<b?-1:a>b?1:0)))
const proof = { repository,commit,version,build,manifestSHA256:sha(manifest) }
writeFileSync(join(root,'manifest.json'),manifest,{flag:'wx'})
writeFileSync(join(root,'provenance.json'),JSON.stringify(proof)+'\n',{flag:'wx'})
console.log(proof)
