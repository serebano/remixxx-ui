import { chart } from './lib/components.js'
const number = new Intl.NumberFormat('en-US', {maximumFractionDigits: 2})
const format = (n, unit = '') => unit === '$' ? '$' + number.format(n) : number.format(n) + unit
const sum = values => values.reduce((a, b) => a + b, 0)

// Fictional data sets. No dependency on accounts, browser storage or the clock.
const days = ['Mon','Tue','Wed','Thu','Fri','Sat','Sun']
const months = ['Jan','Feb','Mar','Apr','May','Jun']
const series = (kind,label,headline,note,labels,values,extra) => ({kind,label,headline,note,labels,values,...extra})
const calendarWeeks = ['Apr 6','Apr 13','Apr 20','Apr 27','May 4','May 11','May 18','May 25','Jun 1','Jun 8','Jun 15','Jun 22','Jun 29','Jul 6','Jul 13','Jul 20']
const contributions = days.map((_,i)=>calendarWeeks.map((_,j)=>((i*17+j*7+j*i*3)%19)% (i>4?3:13)))
const hourly = [
  [2,5,9,8,6,8,5,2], [1,6,12,10,4,7,8,4], [2,6,9,7,4,9,5,1], [3,5,7,6,8,11,4,2],
  [1,3,6,9,4,5,2,0], [0,1,3,3,4,1,0,0], [0,0,1,2,3,0,1,0]
]
const flow = (label, matrix)=>({kind:'sankey', label, headline:format(sum(matrix.flat())),note:'Sessions by source',
  rows:['Search','Direct','Social'], columns:['Docs','Studio','Other'],matrix})
const radar = (label,values,comparison)=>series('radar',label,format(sum(values)/5)+'/100','Average quality',
  ['Clarity','Speed','Coverage','Depth','Style'], values, {comparison,legend:['Current','Previous']})
const scatter = (label, points)=>({kind:'scatter',label,headline:points.length+' runs',note:'Build performance',
  axes:['Files changed','Seconds'],points})
const stages = (label,start,sequence)=>{
  const duration=sum(sequence.map(([i,minutes])=>i===0?0:minutes))
  return {kind:'stages',label,headline:Math.floor(duration/60)+' h '+duration%60+' min',note:'Time asleep',
    labels:['Awake','REM','Core','Deep'],start,sequence}
}
const dates = Array.from({length:30},(_,i) => i === 29 ? 'Today' : i < 28 ? (i+4)+' Dec' : '1 Jan')
const hours = Array.from({length:24},(_,i) => String(i).padStart(2,'0')+':00')
const jobs = [
  ['Text',[24,22,14,17,14,15,14,15,20,25,18,19,8,3,2]],
  ['Pictures',[9,10,8,7,7,6,6,10,9,7,6,8,4,1]],
  ['Clips',[1,2,2,2,2,3,2,2,2,1,2,2,1,0]],
  ['Checks',[6,5,3,3,4,2,4,4,7,5,4,5,1,0]]
].map(([label,values],i) => ({label,values:hours.map((_,h)=>values[h] ?? null),color:['var(--rx-link)','var(--rc-green)','var(--rc-purple)','var(--rc-amber)'][i]}))
const samples = {
  rings:[
    series('rings','Activity rings','3 goals','Daily activity',['Move','Exercise','Stand'],[425,24,9],{goals:[500,30,12]}),
    series('gauge','Radial','37 tasks','Completed this week',['of 50'],[37],{goals:[50]}),
    series('gauge','Sleep score','Last night','Sleep quality',['of 100'],[88],{goals:[100]}),
    series('gauge','Offline Mac','Memory','No sample',['Mac mini'],[null],{goals:[100]})
  ],
  trend:[
    series('line','Line','47 min','Focus time on Sunday',days,[26,31,23,36,39,32,47],{unit:' min'}),
    series('area','Area','231','Weekly visits',days,[14,27,20,46,39,53,32]),
    series('area','Running earnings','$2,860','Year to date',months,[340,710,1060,1810,2220,2860],{unit:'$'}),
    series('area','Visitors','212','Last 30 days',dates,[31,40,22,34,20,19,36,25,null,38,29,34,37,35,38,31,35,33,21,23,28,37,39,30,27,32,27,31,34,18],{smooth:false,partialIndex:29})
  ],
  columns:[
    series('columns','Combined bars + line','384','Tasks opened',days,[42,57,49,53,66,55,62],{comparison:[33,48,51,42,56,68,59],legend:['Opened','Done']}),
    series('columns','Orders','186','Orders placed',days,[14,25,19,33,35,39,21]),
    series('columns','Revenue','$8,600','Six-month revenue',months,[930,1510,1260,1430,1920,1550],{unit:'$'}),
    series('columns','Steps','60,520','Steps this week',days,[8240,9410,6840,10750,7850,9530,7900]),
    {kind:'columns',label:'Jobs by hour',headline:'Today',note:'Jobs done by kind',labels:hours,series:jobs,stacked:true,partialIndex:14,partialMarker:{at:14.53,label:'Now'},
      overlayLine:{label:'Yesterday',color:'var(--ui-tertiary)',values:[32,35,45,39,30,34,28,37,39,46,37,30,45,42,27,25,35,40,38,18,32,44,19,37]},
      bands:[{from:12.5,to:14.5,label:'Paused'}]},
    series('columns','Posts','Published','Last 30 days',dates,[19,18,23,21,20,19,22,26,24,18,23,20,19,26,25,22,24,18,22,10,...Array(10).fill(0)],
      {bands:[{from:20,to:30,label:'Paused',showLabel:false}],target:{label:'Plan',value:30}})
  ],
  ranked:[
    series('ranked','Ranked bars','375','Requests by team',['Product','Research','Design','Support','Operations'],[118,92,75,52,38]),
    series('ranked','Peak weekdays','Thursday','Most active day',days,[43,72,54,89,63,25,18]),
    series('ranked','Countries','Visitors','Share of visits',['Norway','Sweden','Germany','Other countries'],[38,25,12,25],{tone:'neutral',unit:'%'})
  ],
  calendar:[
    {kind:'calendar',label:'Contribution calendar',headline:format(sum(contributions.flat())),note:'Contributions over 16 weeks',rows:days,columns:calendarWeeks,matrix:contributions},
    {kind:'heatmap',label:'Heatmap',headline:'Tue, 10 AM',note:'Busiest hour',rows:days,columns:['8 AM','9 AM','10 AM','11 AM','Noon','1 PM','2 PM','3 PM'],matrix:hourly}
  ],
  funnel:[
    series('funnel','This week','12%','Visit to purchase',['Visits','Trials','Active','Paid'],[1200,780,430,144]),
    series('funnel','Last week','10%','Visit to purchase',['Visits','Trials','Active','Paid'],[1040,650,390,104])
  ],
  radar:[radar('Drafts',[86,74,60,95,81],[58,88,73,54,61]),radar('Reviews',[74,64,91,86,72],[65,81,64,52,62])],
  sankey:[flow('This week',[[84,42,18],[18,60,28],[21,14,33]]),flow('Last week',[[42,32,11],[21,52,19],[23,22,44]])],
  scatter:[
    scatter('Release',[[1,22],[3,32],[4,21],[4,48],[6,34],[8,47],[9,31],[9,76],[11,59],[13,43],[14,72],[14,61],[15,83],[17,75],[18,96],[20,88],[22,84],[24,120]]),
    scatter('Debug',[[1,9],[3,22],[4,29],[5,16],[6,17],[6,24],[7,40],[8,28],[9,23],[10,32],[11,20],[12,26],[14,39],[16,28],[17,48],[18,33],[20,51],[21,47],[24,60]])
  ],
  stages:[
    stages('Last night',1360,[[0,10],[2,33],[3,45],[2,15],[1,35],[2,25],[3,38],[2,26],[1,37],[0,12],[2,66],[1,34],[2,31],[1,35],[2,20],[0,18]]),
    stages('Previous',1390,[[0,16],[2,54],[3,64],[1,32],[2,43],[0,15],[2,34],[3,22],[2,45],[1,46],[2,38],[1,29],[0,12]])
  ]
}
export const chartDemos = Object.freeze(Object.fromEntries(Object.entries(samples).map(([id, variants]) =>
  [id, (variantIndex = 0) => chart(variants, variantIndex)])))
