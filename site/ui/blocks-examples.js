import { buttonGroup, counter, chip, tagGroup, divider, linkButton, providerButton, spinner, editableGrid, taskList, inbox, questionnaire } from './lib/components.js'
import * as ui from './lib/index.js'
import * as prompts from './prompt-data.js'
const el = (tag,cls,...children) => {
  const e=document.createElement(tag)
  e.className=cls
  e.append(...children.filter(c=>c!=null))
  return e
}
const row=(...c)=>el('div','rk-row',...c)
const stack=(...c)=>el('div','rk-stack',...c)
const muted=t=>el('small','rk-muted',t)
const title=t=>el('strong','rk-title',t)
const hint=t=>el('output','rk-output',t)
const button=(t,onPress,glyph,tone='neutral')=>ui.button(t,{glyph,tone,onPress})
const choices=names=>names.map(label=>({label,value:label}))
function interactive(draw,start='') {
  const out=hint(start)
  return stack(draw(value=>out.textContent=value),out)
}
function dialogButton(label,dialog,glyph) {
  const open=button(label,()=>dialog.showModal(),glyph)
  return row(open,dialog)
}

function sampleMap(index) {
  const graphic=el('div','rk-map')
  graphic.ariaLabel='Illustrative neighborhood, three locations'
  graphic.setAttribute('role','img')
  const svg=document.createElementNS('http://www.w3.org/2000/svg','svg')
  svg.setAttribute('viewBox','0 0 420 150')
  svg.setAttribute('preserveAspectRatio','xMidYMid slice')
  for(const [d,color,width] of [
    ['M-20 112C90 200 215 65 290 91S390 60 460 85','var(--rx-tint)',29],
    ['M-2 50L455 10M-5 97L275 45L440 60M38 -10L113 165M133 -20L182 165M215 -5L239 172M333 -5L325 165M420 133L-11 145','var(--rx-border)',5],
    ['M110 75L168 64L184 105L255 94L267 53L315 56','var(--rx-link)',2.5]
  ]){
    const p=document.createElementNS(svg.namespaceURI,'path')
    p.setAttribute('d',d);p.setAttribute('stroke',color);p.setAttribute('stroke-width',width);p.setAttribute('fill','none');svg.append(p)
  }
  ;[[110,75],[184,105],[315,56]].forEach(([x,y],i)=>{
    const pin=document.createElementNS(svg.namespaceURI,'circle')
    for(const [attr,v] of Object.entries({cx:x,cy:y,r:i===index?8:5,fill:i===index?'var(--rx-link)':'var(--rx-muted)',stroke:'var(--rx-bg)','stroke-width':3}))pin.setAttribute(attr,v)
    svg.append(pin)
  })
  graphic.append(svg)
  return graphic
}
function switchCard(label,items,draw) {
  const body=stack()
  const show=i=>body.replaceChildren(draw(i))
  show(0)
  return stack(ui.segmented(label,items.map((label,value)=>({label,value})),0,show),body)
}
function agentBuilder() {
  const name=ui.field('Agent name',{value:'Design reviewer'})
  const role=ui.select('Role',choices(['Review','Summarize','Organize']),'Review')
  const result=hint('')
  return stack(title('Draft a local agent'),name,row(role,button('Preview agent',()=>{
    result.textContent=name.value.trim()?name.value.trim()+' · '+role.querySelector('select').value:'Choose a name.'
  },'play','solid')),result)
}
function searchResults() {
  const rows=stack()
  const entries=[['Interface guidelines','Library · Controls','Use one primary action for each decision.'],['Keyboard navigation','Library · Input','Tab moves between controls. Arrow keys move inside a group.'],['Theme settings','Library · Appearance','Match the system or choose a fixed appearance.']]
  const filter=q=>{
    const found=entries.filter(a=>a.join(' ').toLowerCase().includes(q.trim().toLowerCase()))
    rows.replaceChildren(...found.map(([label,source,detail])=>ui.disclosure(label,stack(muted(source),detail))))
    if(!found.length)rows.append(muted('No matching samples'))
  }
  filter('')
  return stack(ui.field('Search sample results',{search:true,placeholder:'Search sample results',onInput:filter}),rows)
}
function prompt(type) {
  return interactive(show=>{
    const send=t=>show(t?'Local draft · '+t:'Attachment preview cleared')
    if(type==='composer')return ui.composer({onSend:send,placeholder:'Write a message'})
    const attachments=type==='attachments'?[new File(['# Outline'],'Outline.md'),new File(['{}'],'Palette.json')]:[]
    return ui.promptBox({...prompts,home:true,attachments,onSend:send})
  })
}
function simulation(kind) {
  const root=stack()
  function draw(active) {
    const label={job:'Reviewing layout',activity:'Comparing drafts',loading:'Preparing reply',spinner:'Syncing preview'}[kind]
    const action=button(active?'Stop':'Replay',()=>{draw(!active);root.querySelector('button').focus()},active?'stop':'refresh')
    const running=kind==='job'?ui.jobCard(label,{status:'Running',progress:65,hint:'13 of 20 screens'}):spinner(label)
    root.replaceChildren(active?running:row(ui.icon('check'),'Stopped'),row(action))
  }
  draw(true)
  return root
}
export const blockDemos={
  palette:()=>stack(...['bg','side','panel','text','border','link','action'].map(t=>{
    const dot=el('i','rk-swatch')
    dot.style.background='var(--rx-'+t+')'
    return row(dot,title(t),muted('--rx-'+t))
  })),
  type:()=>stack(...[['21px','Conversation title'],['16px','Section heading'],['14px','Message body'],['13px','Menu item'],['12px','Detail']].map(([size,label])=>{
    const s=el('span','',label);s.style.fontSize=size;return row(s,muted(size))
  })),
  places:()=>switchCard('Place',['Studio','Library','Café'],i=>stack(sampleMap(i),muted(['Studio · 2 min walk','Library · 4 min walk','Café · 8 min walk'][i]))),
  markets:()=>switchCard('Asset',['RMO','PLN','NVA'],i=>ui.statTile(['RMO 42.18','PLN 76.45','NVA 12.61'][i],['+1.2%','−0.4%','+3.1%'][i],'Sample quotes · fictional symbols',ui.sparkline('Price history',[[3,5,4,6,4,7,9],[6,8,5,6,3,4,2],[1,3,2,5,3,8,9]][i]))),
  weather:()=>switchCard('Forecast',['Today','Tomorrow','Friday'],i=>stack(row(ui.icon(['sun','cloud','sun'][i],30),title(['21 °C','17 °C','23 °C'][i])),muted(['Clear · 9 km/h','Overcast · 14 km/h','Sunny · 7 km/h'][i]))),
  avatar:()=>interactive(show=>row(ui.avatarButton('Demo account','AR',()=>show('Alex Reed · Demo profile')),title('Alex Reed'))),
  crumbs:()=>interactive(show=>ui.breadcrumbs('Folder',choices(['Projects','Studio','Assets']),show)),
  button:()=>interactive(show=>row(button('Save draft',()=>show('Saved in the preview'),'check','solid'),button('Cancel',()=>show('Cancelled'),null,'ghost'))),
  group:()=>interactive(show=>buttonGroup('Alignment',['Left','Center','Right'].map(t=>button(t,()=>show('Aligned '+t.toLowerCase()))))),
  chip:()=>interactive(show=>row(chip('In review',false,v=>show(v?'Only reviews':'All items')))),
  checkbox:()=>row(el('label','rk-row',ui.checkbox('Keep a copy',true),'Keep a copy')),
  close:()=>{const root=row();function draw(){root.replaceChildren(title('Preview'),ui.iconButton('Close preview','close',()=>root.replaceChildren(button('Reopen',draw))))}draw();return root},
  command:()=>interactive(show=>dialogButton('Open Spotlight',ui.spotlight({items:[...['New chat','Show files','Open settings'].map(label=>({label,value:label,group:'Quick actions'})),{label:'Main store',value:'main',group:'Stores',glyph:'database',detail:'db.example.com',badge:{text:'Open',tone:'success'}},{label:'Archive store',value:'archive',group:'Stores',glyph:'database',detail:'archive.example.com\nNot set up on this Mac',badge:'Unavailable',disabled:true}],onSelect:show}),'search')),
  counter:()=>row(title('Versions'),counter('versions',2)),
  divider:()=>stack('Pinned items',divider('Recent'),'Release review'),
  dropdown:()=>interactive(show=>row(ui.menu(button('Sort by',null,'chevronDown'),choices(['Name','Last edited','Size']),show))),
  input:()=>ui.field('Project name',{placeholder:'Project name'}),
  link:()=>row(linkButton('View typography','#7')),
  meter:()=>stack(title('Workspace storage'),ui.meterBar('Storage',36,100),muted('36 of 100 GB')),
  modal:()=>interactive(show=>{
    const name=ui.field('Name',{value:'Design kit'})
    const cancel=button('Cancel',()=>dialog.close())
    const save=button('Save',()=>{if(name.value.trim()){show(name.value.trim());dialog.close()}},'check','solid')
    const dialog=ui.dialog('Rename project',stack(name,row(cancel,save)))
    name.oninput=()=>{save.disabled=!name.value.trim()}
    name.onkeydown=e=>{if(e.key==='Enter')save.click()}
    return dialogButton('Open dialog',dialog,'edit')
  }),
  notice:()=>{const where=document.createElement('code');where.textContent='Downloads';return ui.notice(['The selected files are ready in ',where,'.'],'success')},
  number:()=>row(title('Retries'),ui.numberField('Retries',{min:0,max:8,value:2})),
  progress:()=>ui.progressRow('Indexing files',72,'36 of 50 files'),
  search:()=>interactive(show=>ui.field('Search projects',{search:true,placeholder:'Search projects',onInput:q=>show(['Studio','Mobile','Release'].filter(x=>x.toLowerCase().includes(q.toLowerCase())).join(' · ')||'No results')}),'Studio · Mobile · Release'),
  segmented:()=>interactive(show=>row(ui.segmented('View',choices(['List','Grid','Details']),'Grid',show))),
  select:()=>row(ui.select('Language',choices(['English','Română','Italiano']),'Română')),
  skeleton:()=>ui.skeleton('Loading three rows',3),
  slider:()=>ui.rangeField('Opacity',{value:70,min:0,max:100}),
  provider:()=>interactive(show=>row(...['Personal account','Work account'].map(t=>providerButton(t,a=>show(a+' selected · Offline preview'))))),
  spinner:()=>simulation('spinner'),
  toggle:()=>ui.setting('Show line numbers',ui.toggle('Show line numbers',true)),
  table:()=>ui.dataTable('Versions',['Build','Files'],[['2.0',16],['2.1',20],['Preview',24]]),
  tabs:()=>ui.tabStrip('Files',['Source','Changes','History'].map((label,value)=>({label,value,content:['Layout.css','2 changes','Edited yesterday'][value]})),0),
  tags:()=>interactive(show=>tagGroup(['Design','Code','Docs'],t=>show(t.join(' · ')||'All tags'))),
  text:()=>ui.textEditor('Description','Follow the system appearance.'),
  builder:agentBuilder,
  limits:()=>interactive(show=>row(title('Maximum steps'),counter('steps',8,{min:1,max:20,onChange:n=>show('Limit · '+n+' steps')}))),
  job:()=>simulation('job'),
  activity:()=>stack(simulation('activity'),ui.disclosure('Activity log',ui.activityList('Steps',[{title:'Read sample',detail:'Layout.css'},{title:'Checked contrast',detail:'Light and dark'}]))),
  account:()=>interactive(show=>stack(title('Choose a sample profile'),...['Personal','Studio'].map(t=>providerButton(t,v=>show('Previewing '+v))))),
  agenda:()=>switchCard('Day',['Mon 14','Tue 15','Wed 16'],i=>ui.activityList('Schedule',[{time:'10:00',title:['Planning','Review','Standup'][i],detail:'Studio'},{time:'14:00',title:['Design sync','Testing','Release'][i],detail:'Workspace'}])),
  composer:()=>prompt('composer'),attachments:()=>prompt('attachments'),loading:()=>simulation('loading'),prompt:()=>prompt('prompt'),
  grid:()=>interactive(show=>editableGrid(['Project','Open tasks'],[['Desktop',3],['Mobile',7],['Web',4]],(r,c,v)=>show('Row '+(r+1)+' · '+v)),'Edit a cell and press Enter.'),
  sortable:()=>ui.dataTable('Workspace activity',['Member','Changes','Files'],[['Alex',18,6],['Jamie',42,12],['Sam',16,8]]),
  inbox:()=>inbox([{title:'Review requested',hint:'Layout'},{title:'Export ready',hint:'Assets'},{title:'New comment',hint:'Notes'}]),
  questions:()=>questionnaire([{title:'Preferred view',options:['List','Grid']},{title:'Appearance',options:['System','Light','Dark']}]),
  settings:()=>dialogButton('Open settings',ui.dialog('Workspace settings',stack(ui.setting('Show hidden files',ui.toggle('Show hidden files',false)),ui.setting('Preview images',ui.toggle('Preview images',true)))),'settings'),
  sidebar:()=>interactive(show=>{const bar=ui.sidebar();function pick(n){bar.replaceChildren(...['Inbox','Projects','Files'].map((t,i)=>ui.navRow(t,['inbox','layers','folder'][i],n===i,()=>{pick(i);show(t)})))}pick(0);return bar}),
  stats:()=>row(ui.statTile('Files','128','12 changed'),ui.statTile('Tasks','24','4 open')),
  tasks:()=>taskList([{label:'Check layout',done:true},{label:'Review keyboard navigation'},{label:'Test narrow windows'}]),
  results:searchResults
}
