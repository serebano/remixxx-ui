// Run with a directory containing React 19 and react-dom as the first argument.
// Each run loads a private copy of the shipped library without a DOM or browser.
import { createRequire } from 'node:module'
import { cpSync, mkdtempSync, rmSync, symlinkSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import { pathToFileURL } from 'node:url'
import assert from 'node:assert/strict'

const temp = mkdtempSync(join(tmpdir(), 'remixxx-ssr-'))
try {
  symlinkSync(resolve(process.argv[2] || 'node_modules'), join(temp, 'node_modules'), 'dir')
  cpSync(new URL('../../ui/lib/', import.meta.url), join(temp, 'lib'), { recursive:true })
  const require = createRequire(join(temp,'package.json'))
  const { createElement: h } = require('react')
  const { renderToStaticMarkup: html } = require('react-dom/server')
  const ui = await import(pathToFileURL(join(temp,'lib/react.js')))
  const alt = await import(pathToFileURL(join(temp,'lib/react-controls.js')))
  assert.deepEqual(Object.keys(ui), Object.keys(alt))
  for (const key of Object.keys(ui)) assert.equal(ui[key],alt[key])
  const render = (component, props) => {
    const output = html(h(component, props))
    assert.doesNotMatch(output,/NaN|Infinity|undefined/)
    return output
  }
  const t = html(h(ui.Table, {caption:h('strong',null,'Live jobs'),wrap:true,compact:true,scrollClassName:'scroll'},
    h('thead', null, h('tr',null,h('th',{'aria-sort':'ascending','data-align':'end'},h('button',{onClick(){}},'Sort')))),
    h('tbody', null, h('tr',{'data-interactive':'',tabIndex:0,'data-tone':'critical',onClick(){}},
      h('td',null,h('em',null,'item')))),
    h('tbody',null,h('tr',{'aria-selected':true},h('td',null,'done')))))
  assert.match(t,/<caption><strong>Live jobs<\/strong><\/caption><thead>/)
  for (const item of ['data-align="end"', 'data-density="compact"', 'data-wrap=""', 'aria-sort="ascending"',
    'aria-selected="true"', 'data-tone="critical"', '<em>item</em>', 'rx-table-scroll scroll', 'data-interactive=""']) assert.ok(t.includes(item),item)
  assert.equal(t.match(/<tbody>/g).length,2)
  assert.match(render(ui.EmptyState,{title:'No live data yet',hint:'Waiting',glyph:'search'}),/No live data yet.*Waiting/)
  for (const [value,max,expected] of [[9,0,0],[-1,1,0],[2,3,67],[3,2,100],[NaN,4,0]]) {
    assert.ok(render(ui.Ring,{value,max,color:'red'}).includes('>'+expected+'%</text>'))
  }
  const compact = render(ui.Area,{label:'Trend',values:[2,3,null,4,7]})
  assert.equal(compact.match(/<path/g).length,4)
  assert.equal(render(ui.Area,{label:'Trend',values:[2,3,null,4,7],connectNulls:true}).match(/<path/g).length,2)
  const plot = render(ui.AreaChart,{label:'Load',labels:['a','b','c'],domain:[0,100],unit:'%',rightUnit:' GB',
    series:[{label:'Memory',values:[10,13,15]},{label:'GPU',side:'right',values:[null,1,2]}]})
  assert.match(plot,/100%/); assert.match(plot,/2 GB/)
  const workload = render(ui.WorkloadBars,{perMac:[{name:'A',jobs:1,images:3,gpuMin:.6,errors:0},{name:'B',jobs:2,images:0,gpuMin:5,errors:1}]})
  assert.deepEqual([...workload.matchAll(/data-series="([^"]+)"/g)].map(m=>m[1]),['Jobs','Images','GPU minutes','Errors'])
  assert.deepEqual([...workload.matchAll(/data-value="([^"]+)"/g)].map(m=>+m[1]),[1,2,3,0,.6,5,0,1])
  const resources = [1,2].map(n=>h(ui.ResourceAreas,{key:n,series:[{label:'now',cpu:20,mem:30},{label:'later',cpu:30,mem:60}]}))
  const gradients = html(h('div',null,resources))
  assert.equal(new Set([...gradients.matchAll(/linearGradient id="([^"]+)"/g)].map(m=>m[1])).size,4)
  assert.match(render(ui.ResourceAreas,{series:[]}),/Waiting for samples/)
  assert.throws(()=>render(ui.GroupedColumns,{label:'Test',labels:['a'],series:[{label:'B',values:[]}]}),RangeError)
  console.log(Object.keys(ui).length,'matching React exports. SSR, tables, rings, breakpoints in series, dual axes, grouped columns and gradient IDs passed.')
} finally {
  rmSync(temp,{recursive:true,force:true})
}
