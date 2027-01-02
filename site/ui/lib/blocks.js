import * as ui from './index.js'
import { labels } from './labels.js'
import { mark } from './mark.js'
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
export function buttonGroup(label,items,{joined=false,tight=false}={}) {
  const root=joined?el('div','rk-joined',...items):row(...items)
  if(tight)root.dataset.tight=''
  root.setAttribute('role','group')
  root.ariaLabel=label
  root.classList.add('rk-group')
  return root
}
/** The way to a file as one capsule: a button per step with a slash between them, the last one strong. */
export function pathGroup(label,steps) {
  const root=buttonGroup(label,steps.flatMap((step,i)=>i?[el('span','rk-slash','/'),step]:[step]),{joined:true})
  root.classList.add('rk-path')
  // A name keeps its own direction, so a Latin one loses its end and not its beginning on a page from right to left.
  for(const step of steps)if(step.matches?.('.r-button')&&!step.dir)step.dir='auto'
  // The step '…' stands for the part that is left out. It has the width of a sign, and its name under the pointer.
  for(const step of steps){
    const button=step.matches?.('.r-button')?step:step.querySelector?.(':scope > .r-button')
    if(button?.textContent.trim()!=='…')continue
    step.dataset.ellipsis=''
    if(button.ariaLabel&&!button.title)button.title=button.ariaLabel
  }
  // A step that is cut in a narrow bar says its whole name under the pointer. For screen readers the name is always whole.
  const named=new WeakSet
  root.addEventListener('pointerover',event=>{
    const step=event.target.closest?.('.r-button')
    if(!step||!root.contains(step))return
    const cut=step.scrollWidth>step.clientWidth
    if(cut&&(!step.title||named.has(step))){step.title=step.textContent.trim();named.add(step)}
    else if(!cut&&named.has(step)){step.removeAttribute('title');named.delete(step)}
  })
  foldSteps(root,steps)
  return root
}
/** In a bar that is too narrow the steps between the first and the last ones go into a menu, from the start, until the others are whole.
    Two such steps at least: one alone is as short as the menu. A path that begins with an icon has its whole way there already. */
function foldSteps(root,steps) {
  const plain=step=>step.matches?.('.r-button:not(.r-only,[aria-haspopup],[data-ellipsis])')
  // The longest run of plain steps between the first and the last: a step with a menu of its own stays, and so does the order.
  let between=[],run=[]
  for(const step of steps.slice(1,-1)){run=plain(step)?[...run,step]:[];if(run.length>between.length)between=run}
  const view=root.ownerDocument.defaultView
  if(between.length<2||!plain(steps[0])||!view?.ResizeObserver)return
  const slash=el('span','rk-slash','/')
  let list,trigger,made='',bar,room=-1,own=-1,frame=0,stale=false
  const read=folded=>JSON.stringify(folded.map(step=>[step.textContent.trim(),step.disabled]))
  const make=folded=>{
    made=read(folded)
    trigger=ui.iconButton(labels().pathSteps,'more')
    const next=ui.menu(trigger,folded.map(step=>({label:Object.assign(el('bdi'),{textContent:step.textContent.trim()}),value:step,disabled:step.disabled})),step=>step.click())
    next.classList.add('rk-fold')
    if(list)list.replaceWith(next)
    else between[0].before(next,slash)
    list=next
  }
  // Not with hidden, which belongs to the host: a step it hides is in no menu.
  const hide=(step,on)=>{step.toggleAttribute('data-folded',on);step.nextElementSibling.toggleAttribute('data-folded',on)}
  const cut=()=>steps.some(step=>!step.hidden&&!step.hasAttribute('data-folded')&&plain(step)&&step.scrollWidth>step.clientWidth)
  const fit=narrow=>{
    const at=root.ownerDocument.activeElement,inMenu=!!list?.contains(at)
    for(const step of between)hide(step,false)
    const seen=between.filter(step=>!step.hidden)
    if(list)list.hidden=slash.hidden=true
    if(narrow&&seen.length>1&&cut()){
      if(!list)make(seen)
      list.hidden=slash.hidden=false
      let count=0
      do hide(seen[count++],true); while(count<seen.length&&cut())
      const folded=seen.slice(0,count)
      if(made!==read(folded))make(folded)
    }else if(trigger?.getAttribute('aria-expanded')==='true')list.lastElementChild.hidePopover()
    // The focus never stays on something that is gone: from an open menu it goes to the button of the new one, or to the steps.
    const now=root.ownerDocument.activeElement
    const to=inMenu?list.hidden?seen.find(step=>!step.disabled)||steps[0]:list.contains(at)?at:trigger:between.includes(at)?at.hasAttribute('data-folded')?trigger:at.hidden?now:at:now
    if(to!==now)to.focus({preventScroll:true})
  }
  const look=()=>{
    frame=0
    const parent=root.parentElement
    if(parent!==bar){if(bar)watch.unobserve(bar);bar=parent;if(bar)watch.observe(bar)}
    const now=bar?bar.clientWidth:0,width=root.offsetWidth
    if(!width||now===room&&width===own&&!stale)return
    stale=false
    fit(bar.matches('.r-toolbar'))
    room=now;own=root.offsetWidth
  }
  // In the next frame: a width that changes while the observer reports is an error in the window.
  const later=()=>{frame||=view.requestAnimationFrame(look)}
  const watch=new view.ResizeObserver(later)
  watch.observe(root)
  // A step with another name, or one that can be pressed or is shown now or no longer.
  new view.MutationObserver(all=>{
    if(!all.some(({target})=>steps.some(step=>step.contains(target))))return // what fit() changes itself is no news
    stale=true
    later()
  }).observe(root,{subtree:true,childList:true,characterData:true,attributes:true,attributeFilter:['disabled','hidden']})
}
/** How many lines came and went, green and red, such as beside the choice of a review in a joined group. */
export function changeTotals(added,removed,label) {
  const root=el('span','rk-totals',...[['added','+'+added],['removed','-'+removed]].map(([kind,text])=>{const n=el('span','',text);n.dataset.kind=kind;return n}))
  if(label){root.setAttribute('role','group');root.ariaLabel=label}
  return root
}
export function counter(label,value=1,{min=0,max=99,onChange}={}) {
  return ui.stepper(label,{value,min,max,onChange})
}
export function chip(label,selected=false,onChange,{glyph='tag'}={}) {
  const item=button(label,()=>{
    selected=!selected
    item.ariaPressed=String(selected)
    onChange?.(selected)
  },glyph,'ghost')
  item.classList.add('rk-chip')
  item.ariaPressed=String(selected)
  return item
}
export function tagGroup(labels,onChange) {
  const set=new Set()
  return buttonGroup('Filter tags',labels.map(name=>chip(name,false,active=>{
    if(active)set.add(name)
    else set.delete(name)
    onChange?.([...set])
  })))
}
export function divider(label='') {
  const bar=el('div','rk-divider',label)
  bar.setAttribute('role','separator')
  return bar
}
export function linkButton(label,href) {
  const link=el('a','rk-link',label,ui.icon('arrowRight',14))
  const url=new URL(href,document.baseURI || location.href)
  const local=location.protocol==='tauri:' && /^\/(?![\/\\])/.test(href) &&
    url.protocol===location.protocol && url.host===location.host && !url.username && !url.password
  if(!local&&!['http:','https:'].includes(url.protocol)&&!href.startsWith('#'))throw Error('Use a web or local section link')
  link.href=href
  return link
}
export function providerButton(label,onChoose) {
  const b=button(label,()=>onChoose?.(label),'user','outline')
  return b
}
/** The one loading sign of a page or an area: the mark, 32 px, in the middle of the space it is given. */
export function loading(label) {
  const said=document.createElement('span')
  said.className='rd-said'
  said.textContent=label
  const status=document.createElement('div')
  status.className='rk-loading'
  status.setAttribute('role','status')
  status.append(mark({size:32,state:'working',className:'ui-spin rk-spin'}),said)
  return status
}
export function spinner(label) {
  const icon=mark({size:17,state:'working',className:'ui-spin rk-spin'})
  const status=row(icon,label)
  status.setAttribute('role','status')
  return status
}
export function editableGrid(columns,rows,onChange) {
  if (!columns.length || rows.some(row=>row.length!==columns.length)) throw new RangeError('Match each row to the column count')
  const table=el('table','rk-grid')
  table.ariaLabel='Editable data'
  const head=table.createTHead().insertRow()
  columns.forEach(label=>head.append(el('th','',label)))
  const body=table.createTBody()
  rows.forEach((values,r)=>{
    const tr=body.insertRow()
    values.forEach((v,c)=>{
      const input=ui.field(columns[c]+' '+(r+1),{value:String(v)})
      if(typeof v==='number'){input.type='number';input.min='0';input.step='1'}
      input.required=true
      let last=String(v)
      input.onchange=()=>{
        if(!input.validity.valid||!input.value.trim()){input.value=last;return}
        last=input.value
        onChange?.(r,c,input.type==='number'?input.valueAsNumber:last)
      }
      input.onkeydown=e=>{
        if(e.key==='Escape'){input.value=last;input.blur()}
        if(e.key==='Enter'){input.blur();body.rows[r+1]?.cells[c]?.firstChild.focus()}
      }
      tr.insertCell().append(input)
    })
  })
  return el('div','rk-scroll',table)
}
export function taskList(initial,onChange) {
  const tasks=initial.map(t=>({...t}))
  const list=stack(),status=hint('')
  const update=()=>{
    const done=tasks.filter(t=>t.done).length
    status.textContent=done+' of '+tasks.length+' complete'
    onChange?.(tasks.map(t=>({...t})))
  }
  const add=t=>{
    const toggle=ui.checkbox(t.label,!!t.done,v=>{t.done=v;update()})
    list.append(el('label','rk-task',toggle,el('span','',t.label)))
  }
  tasks.forEach(add)
  const input=ui.field('Task title',{placeholder:'Add a task'})
  input.maxLength=80
  const submit=ui.iconButton('Add task','plus')
  submit.type='submit'
  const form=el('form','rk-row rk-grow',input,submit)
  form.onsubmit=e=>{
    e.preventDefault()
    if(!input.value.trim())return
    const item={label:input.value.trim(),done:false}
    tasks.push(item);add(item);input.value='';update();input.focus()
  }
  status.textContent=tasks.filter(t=>t.done).length+' of '+tasks.length+' complete'
  return stack(status,list,form)
}
export function inbox(items) {
  const rows=stack(),unread=new Set(items)
  const count=hint('')
  const all=button('Mark all read',()=>{unread.clear();draw();count.focus()},'check','ghost')
  count.tabIndex=-1
  function draw() {
    count.textContent=unread.size+' unread'
    all.disabled=!unread.size
    rows.replaceChildren(...items.map(({title:label,hint},i)=>{
      const item=items[i]
      const b=button(label,()=>{
        if(unread.has(item))unread.delete(item)
        else unread.add(item)
        draw()
        rows.children[i].focus()
      },unread.has(item)?'bell':'circleCheck','ghost')
      b.ariaPressed=String(unread.has(item))
      b.ariaLabel=label+(unread.has(item)?' · Unread':' · Read')
      b.append(muted(hint))
      b.classList.add('rk-inbox')
      return b
    }))
  }
  draw()
  return stack(row(count,all),rows)
}
export function questionnaire(questions,onAnswer) {
  let i=0
  if (!questions.length || questions.some(q => !q.options.length)) throw new RangeError('Provide at least one question and a choice for each')
  const responses=[],root=stack()
  function draw() {
    const progress=ui.progressRow('Question '+(i+1)+' of '+questions.length,Math.round((i+1)*100/questions.length))
    const {title:label,options}=questions[i]
    const previous=button('Back',()=>{i--;draw();root.querySelector('button').focus()},'chevronLeft')
    previous.disabled=i===0
    root.replaceChildren(progress,title(label),...options.map(choice=>button(choice,()=>{
      responses[i]=choice
      if(i+1<questions.length){i++;draw();root.querySelector('button').focus()}
      else {
        onAnswer?.([...responses])
        const reset=button('Start over',()=>{i=0;draw();root.querySelector('button').focus()},'refresh')
        root.replaceChildren(title('Your choices'),...responses.map((a,k)=>row(muted(questions[k].title),a)),reset)
        reset.focus()
      }
    },'chevronRight','outline')),previous)
  }
  draw()
  return root
}
