// node site/ui-checks/agent.cjs with playwright-core on NODE_PATH
const assert = require('node:assert/strict')
const { chromium } = require('playwright-core')
const path = require('node:path')
const fs = require('node:fs')
const base = 'https://ui.remi.xxx/'
const live = process.env.UI_LIVE === '1'
const out = process.env.SCREENSHOT_DIR

async function run() {
  const browser = await chromium.launch({channel:'chrome',args:['--disable-background-networking']})
  try {
    const errors = []
    const page = await browser.newPage({viewport:{width:1472,height:960},reducedMotion:'reduce'})
    page.setDefaultTimeout(4800)
    page.setDefaultNavigationTimeout(65000)
    page.on('pageerror', e=>errors.push(e.message))
    page.on('response', res=>{if(res.status()>=400) errors.push(res.url())})
    if (!live) await page.route('**/*', r=>{
      const url = r.request().url()
      if (!url.startsWith(base)) return r.abort()
      return r.fulfill({path:path.join('site/ui',new URL(url).pathname.slice(4))})
    })
    if (out) fs.mkdirSync(out, {recursive:true})
    await page.goto(base + 'examples.html#agent-kit')
    const cards = page.locator('.k-agent-card')
    await cards.first().waitFor()
    assert.equal(await cards.count(),19)
    if (out) await page.screenshot({path:path.join(out,'overview.png')})
    const byName = name=>page.getByRole('button',{name,exact:true})
    const kit = page.locator('.k-agents')
    const dims = []
    for (const width of [1472,800,390,320]) {
      await page.setViewportSize({width,height:900})
      for(const theme of ['Light','Dark']){
        await page.locator('.k-top button[title="'+theme+'"]').click()
        // The languages of the examples: with one there is no switch to press.
        for(const lang of ['EN']){
          if(await byName(lang).count()) await byName(lang).click()
          const clipped = await page.evaluate(()=>[...document.querySelectorAll('.k-content,.k-agent-card,.ra-agent,.ra-row')]
            .filter(e=>e.scrollWidth>e.clientWidth+1).map(e=>e.outerHTML.slice(0,92)))
          assert.deepEqual(clipped,[],width+' '+lang+' '+JSON.stringify(clipped))
          if(width===1472 && lang==='EN' && out){
            await page.mouse.move(0,0)
            await kit.screenshot({path:path.join(out,'cards-'+theme+'.png'),animations:'disabled'})
            for(const card of await cards.all()){
              const key=await card.locator('small').first().innerText()
              await card.screenshot({path:path.join(out,key.slice(0,-2)+'-'+theme+'.png'),animations:'disabled'})
            }
          }
          dims.push([width,theme,lang])
        }
      }
    }
    await byName('EN').click()
    const tested=await page.evaluate(async()=>{
      const ui=await import('./lib/components.js')
      const {agentDemos,sample}=await import('./agent-examples.js')
      const calls=[]
      const here=document.createElement('div')
      document.body.append(here)
      const recorded=[]
      const cb=(...args)=>calls.push(args)
      function mount(key, options) {
        calls.length=0
        const root=ui[key]({...sample(key,'en'),...options})
        recorded.push(key)
        here.replaceChildren(root)
        return root
      }
      const check=(...args)=>{
        if(JSON.stringify(calls)!==JSON.stringify(args)) throw Error(recorded.at(-1)+' '+JSON.stringify(calls))
      }
      const click=(el,i=0)=>el.querySelectorAll('button')[i].click()
      const change=(el,value)=>{el.value=value;el.dispatchEvent(new Event('change',{bubbles:true}))}
      const input=(el,value)=>{el.value=value;el.dispatchEvent(new Event('input',{bubbles:true}))}
      let el=mount('modelComposer',{submit:cb})
      const area=el.querySelector('textarea')
      change(el.querySelector('select'),'1')
      click(el)
      input(area,'  Preview  ')
      el.querySelector('form').requestSubmit()
      check(['Preview',{index:1,model:'Atelier profile',file:null}])
      el=mount('toolConsent',{decide:cb,resettable:false})
      const trigger=el.querySelectorAll('button')[1]
      trigger.click();trigger.click();check([true])
      if(el.querySelector('button'))throw Error('Permission must be single use')
      el=mount('toolConsent',{decide:cb});click(el);click(el);click(el,1);check([false],[true])
      el=mount('changeReview',{decide:cb,before:'<img src=x>',after:'A\nB'})
      if(el.querySelector('img')||!el.innerText.includes('+2'))throw Error('Diff text or count')
      click(el);click(el,1);check([false],[true])
      el=mount('voiceDraft',{use:cb});click(el);check(['Open the Atelier project.'])
      el=mount('sourceAnswer',{open:cb});click(el,1);check([1])
      el=mount('threadFamily',{activate:cb});click(el,1);check([1])
      el=mount('executionTarget',{change:cb});click(el,2);check([2])
      el=mount('spendPolicy',{onChange:cb});el.querySelector('input').click();check([false])
      el=mount('agentSteps',{change:cb});for(let i=0;i<4;i++)click(el);check([1],[2],[3],[0])
      el=mount('commandPicker',{run:cb});input(el.querySelector('input'),'model');click(el);check(['Models'])
      el=mount('projectPicker',{choose:cb});click(el,2);check(['Garden'])
      el=mount('attachmentTray',{onChange:cb});click(el,1);click(el,2);check([['Sketch.png','README.md']],[['Sketch.png','Layout.swift','README.md']])
      el=mount('reasoningPicker',{selectLevel:cb});click(el,2);check(['Thorough'])
      el=mount('projectFiles',{open:cb});click(el,1);check(['Theme.swift'])
      el=mount('accountMenu',{choose:cb});click(el);check(['Preferences'])
      el=mount('resultShelf',{choose:cb});click(el,2);check(['screens/'])
      el=mount('themePreview',{choose:cb,onReference:cb});change(el.querySelector('select'),'2');el.querySelector('input').click();check(['dark'],[true])
      const sampleText=el.querySelector('.ra-sample')
      const weights=[getComputedStyle(sampleText.firstChild).fontWeight,getComputedStyle(sampleText.children[1]).fontWeight,getComputedStyle(sampleText.lastChild).fontSize]
      if(weights.join('/')!=='600/500/13px') throw Error('Reference type '+weights)
      el=mount('tabLauncher',{activate:cb});click(el,2);check(['Preview'])
      el=mount('changeSummary',{open:cb});click(el,1);check(['Theme.swift'])
      here.remove()
      return [...new Set(recorded)].sort()
    })
    assert.equal(tested.length,19)
    await page.setViewportSize({width:1280,height:900})
    for (const id of Array.from({length:19},(_,i)=>158+i)) {
      await page.evaluate(id=>location.hash=String(id),id)
      const demo=page.locator('.kit-demo[data-id="'+id+'"]')
      await demo.waitFor()
      await page.locator('summary').filter({hasText:/^Usage$/}).click()
      assert.match(await page.locator('.r-code pre').innerText(),/@remixxx\/ui\/components/)
      await byName('Reset example').click()
      assert.equal(await demo.locator('.ra-agent').count(),1)
    }
    await page.evaluate(()=>location.hash='167')
    const search=page.locator('.kit-demo input[type=search]')
    await search.fill('mod')
    await search.press('Enter')
    assert.equal(await page.locator('.kit-demo [role=status]').innerText(),'Models')
    await page.evaluate(()=>location.hash='168')
    const project=byName('Garden')
    await project.press('Space')
    assert.equal(await project.getAttribute('aria-pressed'),'true')
    assert.equal(await project.evaluate(el=>document.activeElement===el),true)
    assert.deepEqual(errors,[])
    console.log('Agent components',tested.length,'viewports × themes × languages',dims.length)
    if (out) fs.writeFileSync(path.join(out,'checks.json'),JSON.stringify({tested,dims,errors},null,2))
  } finally {await browser.close()}
}
run().catch(error=>{console.error(error);process.exitCode=1})
