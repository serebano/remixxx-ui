import {button,iconButton,icon,menu,dialog,spotlight,segmented,codeBlock,toggle,setting,select,avatar,field,navRow,checkbox} from '../site/ui/lib/index.js'
import {chart} from '../site/ui/lib/components.js'
import {installBox,importMap} from '../site/ui/install.mjs'
import {commandLine} from '../site/ui/lib/command-line.js'
const $=s=>document.querySelector(s)
const assets=JSON.parse($('#assets').textContent)
const {pages,config}=assets
const node=(tag,cls,...children)=>{const el=document.createElement(tag);el.className=cls;el.append(...children);return el}
const div=(cls,...children)=>node('div',cls,...children)
const btn=(label,action,options={})=>button(label,{tone:'ghost',onPress:action,...options})
const opts=labels=>labels.map(x=>({value:x,label:x}))
const themes=config.themes
const downloads='remixxx-ui-'+config.version+'.tgz'
const home=['overview','quick-start','try-components','ai-guide','content']
let toastTimer
function status(msg){
 const el=$('#status')
 if(el.parentNode!==(document.querySelector('dialog[open]')||document.body))(document.querySelector('dialog[open]')||document.body).append(el)
 el.textContent=msg;clearTimeout(toastTimer);toastTimer=setTimeout(()=>el.textContent='',2800)
}
function openModal(el){
 document.body.append(el)
 el.addEventListener('close',()=>{if(el.contains($('#status')))document.body.append($('#status'));el.remove()},{once:true})
 el.showModal()
 return el
}
function showText(title,text){
 const value=node('textarea','manual')
 value.readOnly=true;value.value=text;value.setAttribute('aria-label',title)
 const el=dialog(title,value)
 openModal(el);value.focus();value.select()
}
async function copy(value){
 try{
   if(!navigator.clipboard?.writeText)throw Error()
   await navigator.clipboard.writeText(value)
   status('Copied to clipboard')
 }catch{
   showText('Select and copy manually',value)
 }
}
for(const el of document.querySelectorAll('i[data-icon]'))el.replaceWith(icon(el.dataset.icon,15))
const frameDialog=$('#destination')
let oldFocus,frame
const storage='remixxx.ui.preferences.v'+config.schema
function preferences(){
 try{return JSON.parse(localStorage.getItem(storage))||{}}catch{return {}}
}
function preferredTheme(){
 const value=preferences().theme
 return themes.some(t=>t.value===value)?value:'system'
}
function setTheme(value,persist=true){
 if(persist){
  try{localStorage.setItem(storage,JSON.stringify({...preferences(),theme:value}))}catch{}
 }
 document.documentElement.dataset.theme=value
 const reply=themes.find(t=>t.value===value)
 chooser.replaceChildren(icon(reply.glyph))
 chooser.title='Appearance · '+reply.label
 chooser.setAttribute('aria-label',chooser.title)
 for(const row of picker.querySelectorAll('.r-menu .r-button'))row.setAttribute('aria-pressed',String(row.textContent.trim()===reply.label))

}
function search(){
 const items=[
 {label:'Quick start',value:'quick-start',glyph:'terminal'},
 {label:'AI guide',value:'ai-guide',glyph:'sparkles'},
 {label:'Workspace',value:'workspace',glyph:'layout'},
 {label:'Component gallery',value:'gallery',glyph:'grid'},
 ...pages.map(p=>({group:'Components',label:p.title,value:p.id,glyph:p.glyph,hint:p.parts.join(' ')}))]
 openModal(spotlight({items,placeholder:'Search components and guides',onSelect:go}))
}
const searchKey=btn('Search',search,{glyph:'search',label:'Search components and guides'})
searchKey.classList.add('find')
searchKey.append(node('kbd','',/Mac/.test(navigator.platform)?'⌘ K':'Ctrl K'))
const chooser=iconButton('Appearance','monitor',()=>{})
const picker=menu(chooser,themes,setTheme)
picker.id='appearance'
const mobile=menu(iconButton('Navigation','menu',()=>{}),[
 {label:'Overview',value:'overview',glyph:'layout'},
 {label:'Components',value:'components',glyph:'components'},
 {label:'Workspace',value:'workspace',glyph:'windowPlus'},
 {label:'Quick start',value:'quick-start',glyph:'terminal'},
 {label:'AI guide',value:'ai-guide',glyph:'sparkles'},
 {label:'Gallery',value:'gallery',glyph:'grid'}],go)
mobile.id='mobile'
$('#tools').append(searchKey,picker,mobile)
setTheme(preferredTheme(),false)
addEventListener('storage',e=>{if(e.key===storage)setTheme(preferredTheme(),false)})
$('#actions').append(btn('Get started',()=>go('quick-start'),{tone:'primary',size:'large',after:'arrowRight'}),
 btn('Browse components',()=>go('components'),{size:'large',tone:'outline'}))
document.addEventListener('keydown',e=>{
 if((e.metaKey||e.ctrlKey)&&e.key.toLowerCase()==='k'&&!document.querySelector('dialog[open]')){
  e.preventDefault();search()
 }
})
const data={
 Day:{goals:[4,3,2],values:[3,2,1],axis:['9am','11am','1pm','3pm','5pm','7pm'],series:[1,1.5,0.5,1.5,1,0.5]},
 Week:{goals:[20,12,8],values:[17,9,4],axis:['Mon','Tue','Wed','Thu','Fri','Sat','Sun'],series:[4,6,3,7,5,2,3]},
 Month:{goals:[80,48,32],values:[50,39,23],axis:['Week 1','Week 2','Week 3','Week 4'],series:[21,28,33,30]}
}
let range='Week',style='rings',currentSpec
const chartLabels={rings:'Goals',columns:'Hours',area:'Trend'}
function render(){
 const d=data[range],hours=d.values.reduce((a,b)=>a+b)
 currentSpec={kind:style,label:chartLabels[style],headline:hours+' hours',note:range==='Day'?'Today':'This '+range.toLowerCase(),unit:' h',
  ...style==='rings'?{labels:['Design','Code','Review'],values:d.values,goals:d.goals}:{labels:d.axis,values:d.series}}
 const plot=chart(currentSpec)
 $('#plot').replaceChildren(plot)
 plot.querySelector('.rc-details')?.addEventListener('toggle',e=>$('.stage').classList.toggle('expanded',e.target.open))
 $('.stage').classList.remove('expanded')
}
$('#period').append(segmented('Time range',opts(['Day','Week','Month']),range,v=>{range=v;render()}))
$('#style').append(segmented('Chart type',[
 {label:'Rings',value:'rings',glyph:'pieChart'},
 {label:'Bars',value:'columns',glyph:'chart'},
 {label:'Area',value:'area',glyph:'activity'}
],style,v=>{style=v;render()}))
function chartCode(){
 const spec=Object.entries(currentSpec).map(([key,value])=>'  '+JSON.stringify(key)+': '+JSON.stringify(value)).join(',\n')
 return "import '@remixxx/ui/ui.css'\nimport { chart } from '@remixxx/ui/components'\n\nconst main = document.querySelector('main')\nmain.classList.add('rx2')\nmain.append(chart({\n"+spec+"\n}))"
}
function viewCode(title,code){
 const el=dialog(title,node('p','help','Use this in a project with Remixxx UI installed and a <main> element.'),codeBlock(code,'example.js',copy))
 el.classList.add('demo-code')
 openModal(el)
}
$('#source').append(btn('Code',()=>viewCode('Focus time · '+range,chartCode()),{glyph:'code',label:'View chart code'}))
render()
$('#install').append(installBox(config.version,{segmented,commandLine},copy))
$('#no-build').append(btn('Without a build tool',()=>{const el=dialog('Without a build tool',node('p','help','The browser resolves the package name through an import map. This loads the newest version from this site.'),codeBlock(importMap,'index.html',copy,{language:'html'}));el.classList.add('demo-code');openModal(el)},{glyph:'code'}))
const code={
 JavaScript:`import '@remixxx/ui/ui.css'
import { button } from '@remixxx/ui'

const main = document.querySelector('main')
main.classList.add('rx2')

let count = 0
const add = button('Add item', {
  tone: 'primary',
  onPress: () => {
    add.textContent = 'Items: ' + ++count
  }
})
main.append(add)`,
 'React 19':`import '@remixxx/ui/ui.css'
import { useState } from 'react'
import { Button } from '@remixxx/ui/react'

export default function App() {
  const [count, setCount] = useState(0)
  return (
    <main className="rx2">
      <Button tone="primary"
        onClick={() => setCount(n => n + 1)}>
        {count ? 'Items: ' + count : 'Add item'}
      </Button>
    </main>
  )
}`
}
let language='JavaScript'
function sample(lang){
 language=lang
 const js=lang==='JavaScript'
 $('#step3').textContent=js?'Mount the button':'Render the component'
 $('#requirements').textContent=js?'Use the module in a bundled project with a <main> element on the page.':'Use this as App.jsx in a React 19 project with React DOM and CSS imports enabled.'
 const view=codeBlock(code[lang],js?'main.js':'App.jsx')
 $('#snippet').replaceChildren(view)
 let count=0
 const add=btn('Add item',()=>add.textContent='Items: '+ ++count,{tone:'primary'})
 $('#test').replaceChildren(add)
}
$('#language').append(segmented('Code language',opts(Object.keys(code)),language,sample))
$('#copy').append(btn('Copy code',()=>copy(code[language]),{glyph:'copy'}))
sample(language)
function exhibit(title,slug,...parts){
 const a=node('a','',title,icon('arrowUpRight',15))
 a.href='#'+slug
 $('#samples').append(node('article','specimen',div('sample',...parts),a))
}
const matches=div('matches')
const files=[['Navigation','navigation','sidebar'],['Buttons','buttons','pointer'],['Form controls','forms','sliders']]
function filter(text){
 const rows=files.filter(([name])=>name.toLowerCase().includes(text.trim().toLowerCase()))
 matches.replaceChildren(...rows.map(([label,slug,glyph])=>navRow(label,glyph,false,()=>go(slug))))
 if(!rows.length)matches.append(node('p','empty','No matching components'))
}
const find=field('Filter example links',{placeholder:'Filter components',search:true,onInput:filter})
filter('')
exhibit('Search & navigation','navigation',find,matches)
const master=toggle('Notifications',true,update)
const mentions=toggle('Mentions',true,update)
const news=toggle('Product updates',false,update)
function update(){mentions.disabled=news.disabled=!master.checked}
exhibit('Settings','forms',...['Notifications','Mentions','Product updates'].map((name,i)=>setting(name,[master,mentions,news][i])))
const group=[['Avery Chen','AC','#4772be'],['Sam Reed','SR','#8c60b8'],['Mira Lee','ML','#447b77']]
exhibit('People & roles','collections',...group.map(([name,init,tone],i)=>{
 const options=opts(['Editor','Viewer','Owner'])
 const target=select(name+' role',options,['Owner','Editor','Viewer'][i])
 return div('person',avatar(init,28,tone),node('span','person-name',name),target)
}))
function prompt(){
 $('#prompt').textContent=assets.prompt+($('#task').value.trim()?'\n\nTask\n'+$('#task').value.trim():'')
}
$('#task').addEventListener('input',prompt)
prompt()
$('#prompt-tools').append(btn('Copy prompt',()=>copy($('#prompt').textContent),{tone:'primary',glyph:'copy'}))
function go(value){
 if(location.hash==='#'+value)route()
 else location.hash=value
}
function closeFrame(){
 if(frameDialog.open)location.hash=lastHome
}
$('#back').append(btn('Overview',closeFrame,{glyph:'arrowLeft'}))
$('#frame-tools').append(iconButton('Close example','close',closeFrame))
frameDialog.addEventListener('cancel',ev=>{ev.preventDefault();closeFrame()})
function unload(){
 $('#frame').replaceChildren();frame=null
}
function route(){
 const dest=location.hash.slice(1)||'overview'
 document.title='Remixxx UI · Overview'
 if(home.includes(dest)||dest==='license'){
   if(frameDialog.open){frameDialog.close();unload();oldFocus?.focus({preventScroll:true})}
   if(dest==='license'){
     const license=dialog('MIT license',node('pre','license',assets.license));license.classList.add('demo-code')
     license.addEventListener('close',()=>history.replaceState({},'','#overview'))
     openModal(license); return
   }
   const target=document.getElementById(dest)
   if(dest==='overview')window.scrollTo({top:0})
   else{target.scrollIntoView({block:'start'});target.querySelector('h2[tabindex]')?.focus({preventScroll:true})}
   for(const a of document.querySelectorAll('.main-nav a'))if(a.hash==='#'+(dest==='ai-guide'?dest:'overview'))a.setAttribute('aria-current','page');else a.removeAttribute('aria-current')
   return
 }
 const [name,detail]=dest.split('/')
 const isGallery=name==='gallery'
 const id=name==='components'?'examples':name
 const pg=pages.find(item=>item.id===id)
 if(!isGallery&&!pg&&id!=='workspace'){go('overview');return}
 const label=isGallery?'Example gallery':id==='workspace'?'Workspace':pg.title
 if(!frameDialog.open){oldFocus=document.activeElement;frameDialog.showModal()}
 unload()
 $('#frame-title').textContent=label;document.title=label+' · Remixxx UI'
 frame=document.createElement('iframe');frame.title=label;frame.allow='clipboard-write'
 frame.src=(isGallery?'./examples.html':'./explorer.html')+'#'+(isGallery?encodeURIComponent(detail||'inventory'):id)
 // The two same-origin views remain usable as standalone pages.
 frame.addEventListener('load',()=>{
  const view=frame?.contentDocument
  if(!view)return
  view.addEventListener('keydown',e=>{
   if(e.key==='Escape'&&!e.defaultPrevented&&!view.querySelector('dialog[open],:popover-open')){
    e.preventDefault()
    closeFrame()
   }
  })
  view.addEventListener('click',e=>{
   if(e.defaultPrevented||e.ctrlKey||e.metaKey||e.shiftKey||e.altKey||e.button!==0)return
   const href=e.target.closest('a')?.getAttribute('href')||''
   if(href.startsWith('./#')||href.startsWith('./examples.html#')){
    e.preventDefault()
    go((href.startsWith('./#')?'':'gallery/')+href.split('#').at(-1))
   }
  },true)
 })
 $('#frame').append(frame)
}
let lastHome='#overview'
addEventListener('hashchange',e=>{
 const old=new URL(e.oldURL).hash.slice(1)||'overview'
 if(home.includes(old))lastHome='#'+old
 route()
})
route()
