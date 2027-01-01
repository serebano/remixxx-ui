import { codeDisclosure } from './example-code.js'
import { dashboardDemos } from './dashboard-examples.js'
import {agentDemos, agentSnippet, exampleTitle, languages} from './agent-examples.js'
import { releases } from './lib/releases.js'
import {panelDemos} from './panel-examples.js'
import {controlDemos} from './control-examples.js'
import {workspaceDemos} from './workspace-examples.js'
import * as ui from './lib/index.js'
import {inputDemos} from './inputs-examples.js'
import {surfaceDemos} from './surfaces-examples.js'
import {chartDemos} from './charts-examples.js'
import {blockDemos} from './blocks-examples.js'
import {sections,cases,status,getCase} from './examples.mjs'

const version=releases[0].version
const root=document.querySelector('#kit')
const node=(tag,cls,...items)=>{
  const n=document.createElement(tag)
  n.className=cls
  n.append(...items.filter(x=>x!=null))
  return n
}
const div=(cls,...items)=>node('div',cls,...items)
const small=t=>node('small','',t)
const group=id=>sections.find(s=>s[0]===id)
const anchor=(id,cls,...parts)=>{
  const a=node('a',cls,...parts)
  a.href='#'+id
  a.onclick=()=>setOpen(false)
  return a
}
const total=stage=>cases.filter(c=>!stage||c.stage===stage).length
const badge=stage=>node('span','k-badge k-'+stage,status[stage])
const ordered=sections.flatMap(([key])=>cases.filter(c=>c.section===key))
const narrow=matchMedia('(max-width: 780px)')
const prefersDark=matchMedia('(prefers-color-scheme: dark)')
const registry={...dashboardDemos,...agentDemos,...inputDemos,...surfaceDemos,...blockDemos,...panelDemos,...controlDemos,...workspaceDemos}
const prefsKey='remixxx.ui.preferences.v1'
function preferences(){
  try { return JSON.parse(localStorage.getItem(prefsKey)) || {} } catch { return {} }
}
const getTheme=()=>['light','dark'].includes(preferences().theme)?preferences().theme:'auto'
let theme=getTheme(), filter='', shown=ordered, id
function paint(){
  document.documentElement.dataset.theme=theme==='auto'?(prefersDark.matches?'dark':'light'):theme
}
paint()
prefersDark.onchange=paint
const modes=ui.segmented('Appearance',[['sun','Light','light'],['moon','Dark','dark'],['monitor','System','auto']].map(([glyph,label,value])=>({glyph,label,value,only:true})),theme,v=>{
  theme=v
  paint()
  try{localStorage.setItem(prefsKey,JSON.stringify({...preferences(),theme:v==='auto'?'system':v}))}catch{}
})
const brand=node('img','k-mark')
brand.src='./aperture-small.svg'
brand.alt=''
const menu=ui.iconButton('Toggle sidebar','panelLeft',()=>setOpen(!isOpen(),true))
const sidebar=node('aside','k-side')
sidebar.id='k-side'
sidebar.ariaLabel='Component browser'
menu.setAttribute('aria-controls',sidebar.id)
const main=node('main','k-content')
const path=div('k-path')
const navPair=div('k-pair')
const bar=node('header','k-top',menu,navPair,path,modes)
const frame=div('k-frame',bar,main)
const shade=div('k-shade')
shade.onclick=()=>setOpen(false)
const finder=ui.field('Search library',{search:true,placeholder:'Search library',onInput:update})
const filters=ui.select('Show components',Object.entries({'':'All examples',new:'New',since24:'Since 2.4',since23:'Since 2.3',next:'Since 2.2',base:'Existing',recipe:'Page recipes'}).map(([value,name])=>({value,label:name+'  ·  '+total(value)})),'',value=>{filter=value;update()})
const links=node('nav','k-list')
links.ariaLabel='Library sections'
const all=anchor('inventory','k-row',ui.icon('grid'),'Inventory')
const changes=anchor('changes','k-row',ui.icon('history'),'What’s new')
const home=node('a','k-row',ui.icon('panelLeft'),'Component explorer')
home.href='./#examples'
const download=node('a','k-download',ui.icon('download',14),'Download kit · '+version)
download.href='./remixxx-ui-'+version+'.tgz'
download.download=''
const back=ui.iconButton('Close sidebar','close',()=>setOpen(false))
back.classList.add('k-back')
const reset=()=>{
  finder.value='';filter='';filters.querySelector('select').value=''
  update()
}
const counter=node('span','k-count')
counter.setAttribute('role','status')
const clear=ui.button('Clear',{tone:'ghost',onPress:reset})
sidebar.append(div('k-brand',brand,'Remixxx UI',back),
  div('k-find',ui.icon('search',15),finder,node('kbd','','⌘K')),
  div('k-jump',home,all,anchor('agent-kit','k-row',ui.icon('sparkles'),'Agent components'),changes),div('k-filter',filters),links,div('k-foot',counter,clear),download)
root.append(sidebar,shade,frame)
function isOpen(){return root.classList.contains('open')}
function setOpen(v,force=false){
  if(!narrow.matches&&v===false&&!force) return
  root.classList.toggle('open',v)
  menu.setAttribute('aria-expanded',String(v))
  frame.inert=narrow.matches&&v
  if(v)highlight(true)
  if(narrow.matches&&v)back.focus()
  if(!v&&sidebar.contains(document.activeElement))menu.focus()
}

function syncSize(){
  root.classList.toggle('open',!narrow.matches)
  menu.setAttribute('aria-expanded',String(isOpen()))
  frame.inert=false
}
narrow.onchange=syncSize
syncSize()
function update(){
  const q=finder.value.trim().toLowerCase()
  shown=ordered.filter(c=>(!filter||c.stage===filter)&&[c.title,group(c.section)[1],c.key,c.source].join(' ').toLowerCase().includes(q))
  const active=filter||q
  clear.hidden=!active
  counter.textContent=shown.length+' of '+cases.length+' examples'
  links.replaceChildren()
  for(const [code,title,glyph] of sections){
    const subset=shown.filter(c=>c.section===code)
    if(!subset.length)continue
    links.append(div('k-group',ui.icon(glyph,14),title))
    for(const c of subset){
      const item=anchor(c.id,'k-row',node('span','k-name',c.title),c.stage==='new'?badge('new'):null)
      links.append(item)
    }
  }
  if(!shown.length)links.append(div('k-empty','No matching examples'))
  highlight(false)
  if(id==='inventory')indexPage(false)
  else if(getCase(id))drawArrows(getCase(id))
}
function highlight(move){
  for(const a of sidebar.querySelectorAll('a')){
    if(a.hash==='#'+id){
      a.setAttribute('aria-current','page')
      if(move&&a.parentNode===links){
        const top=links.getBoundingClientRect().top
        const dy=a.getBoundingClientRect().top-top
        if(dy<8||dy>links.clientHeight-40){
          const items=[...links.children]
          const upcoming=items.slice(0,items.indexOf(a)).reverse().find(e=>e.classList.contains('k-group'))
          links.scrollTop+=Math.max(upcoming.getBoundingClientRect().top-top-16,dy-links.clientHeight/2)
        }
      }
    }else a.removeAttribute('aria-current')
  }
}
finder.onkeydown=e=>{
  if(e.key==='Enter'&&shown.length){location.hash=shown[0].id;setOpen(false)}
  if(e.key==='ArrowDown'){e.preventDefault();links.querySelector('a')?.focus()}
}
document.addEventListener('keydown',e=>{
  if(document.querySelector('dialog[open]')||e.defaultPrevented)return
  if((e.metaKey||e.ctrlKey)&&e.key.toLowerCase()==='k'){
    e.preventDefault();setOpen(true);finder.focus();finder.select()
  }else if(e.key==='Escape'&&narrow.matches&&isOpen()&&!finder.value)setOpen(false)
})
const tip={
  141:'Open Add to insert a tool or attach a local file.',
  142:'Choose an approval mode. This demonstration changes no permissions.',
  143:'Select a sample model and adjust its effort. No service is connected.',
  144:'Drag the slider or use the arrow keys. Reset restores the initial effort.',
  146:'Remove attachments, edit the draft or send it locally.',
  151:'Open a file, filter the tree or resize it using the divider.',
  152:'Switch between the current file and its highlighted changes.',
  153:'Type help to see the available sample commands. The terminal has no shell access.',
  13:'Open a section to see how the surrounding rows adjust.',
  19:'Use the arrows to move between slides.',23:'Choose a swatch or enter a color value.',
  24:'Type to filter, then use the arrow keys and Return to choose.',
  26:'Right-click the item or focus it and press Shift F10.',
  28:'Pick a day, use the arrow keys to move, or press Page Up and Page Down to change months.',
  29:'Open the calendar and select a date. Escape closes it without changing the selection.',
  33:'Drop a file or choose one from your device. Files stay on this device.',
  35:'Enter a sample code. You can also paste all digits at once.',
  50:'Choose a provider to preview the selection. Sign-in stays disconnected.',
  55:'Select more than one tag to combine filters.',
  59:'Press Return to add a token and Backspace to remove it.',
  60:'Hover over the button or focus it with the keyboard.',
  61:'Use the arrow keys to explore folders and Return to open an item.',
  72:'Edit a cell and press Return to save it locally. Escape cancels the edit.',
  74:'Toggle individual items or mark all notifications as read.',
  75:'Answer each question to see a summary of your choices.',
  79:'Add a task or toggle an existing one to update the total.'
}
function example(c){
  if(c.stage==='recipe')return div('k-composition',...c.key.split('+').map(key=>{
    const sub=getCase(key)
    return div('k-part',anchor(key,'k-part-name',sub.title,ui.icon('chevronRight',13)),example(sub))
  }))
  const [key,n]=c.key.split('.')
  if(key.startsWith('chart_'))return chartDemos[key.slice(6)](+n)
  return registry[key]()
}
function indexPage(change){
  const box=div('k-inner')
  const display=change?ordered.filter(c=>c.stage==='new'):shown
  box.append(node('h1','k-heading',change?'What’s new':'Inventory'),node('p','k-intro',change?
    'Remixxx UI '+version+' · '+total('new')+' new examples.':
    display.length+' examples across '+new Set(display.map(c=>c.section)).size+' sections. Use the sidebar to search or filter.'))
  if(change){
    const full=node('a','k-log','Full changelog',ui.icon('arrowRight',14))
    full.href='./#changelog'
    box.append(full)
  }
  if(!display.length)box.append(ui.button('Show all examples',{onPress:reset}))
  for(const [code,title,glyph]of sections){
    const list=display.filter(c=>c.section===code)
    if(!list.length)continue
    const group=div('k-collection')
    group.append(node('h2','k-section',ui.icon(glyph),title,small(list.length)))
    list.forEach(c=>group.append(anchor(c.id,'k-index',c.title,badge(c.stage),ui.icon('chevronRight',14))))
    box.append(group)
  }
  main.replaceChildren(box)
}
let language = 'en'
const agentCases = cases.filter(c=>c.section==='agentkit')

function langControl() {
  // One language needs no switch.
  if (languages.length < 2) return null
  return ui.segmented('Example language', languages, language, value=>{
    if(language===value)return
    language=value
    render()
    main.querySelector('.r-segments button[aria-pressed=true]')?.focus({preventScroll:true})
  })
}
function agentGrid(){
  const grid = div('k-agents')
  const box = div('k-inner k-agent-set',
    div('k-title', node('h1','k-heading','Agent components'),langControl()),
    node('p','k-intro','Open a title for code and a larger preview. All actions use sample data on this device.'), grid)
  for(const c of agentCases){
    const title = anchor(c.id,'k-agent-link',exampleTitle(c,language),ui.icon('chevronRight',14))
    title.lang=language
    const sample = div('k-agent-body',agentDemos[c.key](language))
    sample.lang = language
    grid.append(node('article','k-agent-card',node('h2','',title),node('small','',c.key+'()'),sample))
  }
  main.replaceChildren(box)
}
function render(){
  main.querySelector('[data-component=PageTabs]')?.dispose()
  main.querySelector('[data-component=AgentComposer]')?.dispose()
  const hash=location.hash.slice(1)
  const c=['inventory','changes','agent-kit'].includes(hash)?null:getCase(hash)||getCase(28)
  id=c?String(c.id):hash
  const title=c?exampleTitle(c,language):id==='agent-kit'?'Agent components':id==='inventory'?'Inventory':'What’s new'
  document.title=title+' · Remixxx UI'
  path.replaceChildren(...(c?[anchor('inventory','k-crumb',group(c.section)[1]),ui.icon('chevronRight',13)]:[]),node('span','k-current',title))
  drawArrows(c)
  if(c){
    const box=div('k-inner')
    if(c.section==='panes'||c.section==='work'||c.section==='drafts')box.classList.add('k-wide')
    const resizeHelp='Drag a divider or focus it and use the arrow keys. Choose one panel below to enlarge it. Double-click a divider to reset it.'
    const compactHelp = [123,127].includes(c.id) ? 'Select a panel or choose All panels to drag the dividers. Use arrow keys on a divider or double-click to reset it.' : ''
    const intro=compactHelp||tip[c.id]||(c.section==='panes'?resizeHelp:'')||(c.stage==='recipe'?'A composition of library examples. Each block can be explored separately.':c.section==='charts'?'Change the chart view or open the data table to inspect the sample values.':'')
    const header=div('k-title',node('h1','k-heading',title),badge(c.stage))
    const demo=div('kit-demo')
    demo.dataset.id=id
    const agent = c.section==='agentkit'
    function resetExample(){
      demo.querySelector('[data-component=PageTabs]')?.dispose()
      demo.querySelector('[data-component=AgentComposer]')?.dispose()
      demo.replaceChildren(agent ? agentDemos[c.key](language) : example(c))
    }
    const restart=ui.iconButton('Reset example','refresh',resetExample)
    const panel=div('k-panel',div('k-strip','Preview',restart),demo)
    if(agent){
      header.append(...[langControl()].filter(Boolean))
      demo.lang=language
      demo.classList.add('k-agent-demo')
    }
    box.append(header)
    if(intro)box.append(node('p','k-intro',intro))
    box.append(panel)
    if(agent){
      const code=codeDisclosure('Usage','agent/'+language+'/'+c.key,agentSnippet(c.key,language),'app.js')
      const hint=node('p','k-intro','Only the preview changes here. Connect the typed callbacks to your app to handle actions.')
      box.append(hint,code,anchor('agent-kit','k-log','All agent components',ui.icon('arrowRight',14)))
    }
    const siblings=ordered.filter(x=>x.section===c.section&&x!==c)
    const recommendations=siblings.sort((x,y)=>Math.abs(x.id-c.id)-Math.abs(y.id-c.id)).slice(0,4)
    if(siblings.length)box.append(node('h2','k-section','Related examples'),div('k-related',...recommendations.map(x=>anchor(x.id,'k-related-link',x.title,ui.icon('chevronRight',14)))))
    box.append(div('k-note','Remixxx UI '+version+' · Examples use local sample data.'))
    main.replaceChildren(box)
    resetExample()
  }else if(id==='agent-kit')agentGrid()
  else indexPage(id==='changes')
  main.scrollTop=0
  highlight(true)
}
window.addEventListener('hashchange',render)
update()
render()


function drawArrows(c){
  const seq=c&&shown.includes(c)?shown:ordered
  const i=seq.indexOf(c)
  navPair.replaceChildren()
  if(c){
    for(const [offset,label,glyph]of [[-1,'Previous','chevronLeft'],[1,'Next','chevronRight']]){
      const next=seq[i+offset]
      const b=ui.iconButton(label+' example',glyph,()=>location.hash=next.id)
      b.disabled=!next
      navPair.append(b)
    }
  }
}
