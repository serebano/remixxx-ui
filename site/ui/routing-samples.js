// Example host only. The library receives the finished snapshots, including all reasons.
export const scenarios = {
  start: '01 · Start', hard: '02 · Hard code to Atlas', fallback: '03 · Usage full',
  two: '04 · Picture and page', connect: '05 · Configure a line', preview: '06 · Preview a preset',
  narrow: '07 · Narrow 640', light: '08 · Light', chat: '09 · Chat presets', saveAs: '10 · Preset menu',
  garden: '11 · Garden Journal', harbour: '12 · Harbour Shop', mid: '13 · Width 1024',
  none: '14 · No one can answer', blocked: '15 · Not allowed yet',
}
const samples = [
  ['simple', 'Simple question', 'What is the capital of Portugal?'],
  ['hard', 'Hard code change', 'Refactor the sync module to remove the race between save and upload, across all files.'],
  ['page', 'Page design', 'Design a landing page for a small plant shop.'],
  ['picture', 'A picture', 'Draw a lighthouse at dusk, soft colours.'],
  ['two', 'Picture and page', 'Draw a hero picture of a harbour and build the page around it.'],
  ['long', 'Long conversation', 'And now summarise everything we decided so far.'],
  ['private', 'Something private', 'Here is my password list, tidy it into a table.'],
].map(([id, label, text]) => ({ id, label, text }))
const threshold = (id, label, value, min, max, unit = '') => ({ type: 'threshold', id, label, min, max, value, unit })
const words = (id, label, value) => ({ type: 'phrases', id, label, value: value.split(',').filter(Boolean) })
const card = (label, summary, fields, facts) => ({ label, summary, fields, facts })
const line = (id, label, to, icon, phrases) => ({ id, label, to, icon,
  fields: phrases == null ? [] : [words('words-' + id, 'Own phrases', phrases)] })
const item = (id, label) => ({ id, label })
const presets = [
  ['local', 'Everything on this Mac', 'Nothing leaves this Mac.'],
  ['example', 'Atlas and Claude Code', 'Simple here, hard code to Atlas, UI to Claude Code.'],
  ['save', 'Save usage', 'Agents only for hard work, and less of their week.'],
  ['workshop', 'Workshop', 'Code on Studio Mac, UI to Claude Code.'],
  ['home', 'Home only', 'This Mac and the Hub.'],
].map(([id, label, description], i) => ({ id, label, description, ready: i < 3 }))

export const profile = s => structuredClone({ kinds: s.kinds, difficulty: s.difficulty, thresholds: s.thresholds,
  rules: s.rules, criteria: s.criteria, fallback: s.fallback, reading: s.cards.reading.fields, words: s.cards.difficulty.fields })

export function presetProfiles() {
  return new Map(['start', 'hard', 'chat', 'garden', 'harbour'].map(key => {
    const state = initial(key, 'Atlas')
    return [state.preset, profile(state)]
  }))
}

function initial(key, agent) {
  const project = ['saveAs', 'garden', 'chat'].includes(key) ? 'garden' : key === 'harbour' ? 'harbour' : null
  const preset = ['start', 'none', 'preview', 'connect'].includes(key) ? 'local' :
    key === 'chat' ? 'save' : project === 'garden' ? 'workshop' : project ? 'home' : 'example'
  const local = preset === 'local', home = preset === 'home', agents = !local && key !== 'blocked'
  const full = ['fallback', 'mid', 'narrow'].includes(key)
  const week = full ? 95 : 41
  const remote = (id, label, icon, allowed, percent) => ({ id, label, icon,
    permission: { allowed, warning: 'Messages that Auto sends to ' + label + ' then leave this Mac.' },
    facts: [['Price', 'Not reported'], ['Usage', percent ? percent + ' % of week used' : 'Not reported']],
    usage: percent ? { percent, label: percent + ' %', tone: percent >= 95 ? 'almost' : undefined } : undefined })
  const fields = {
    usage: [threshold('usage-limit', 'Skip an agent from', key === 'saveAs' ? 70 : preset === 'save' ? 50 : 80, 20, 100, ' %')],
    context: [threshold('context-limit', 'Look further from', 85, 50, 100, ' %')],
    privacy: [words('private', 'Words that mean private', 'password,private,diary,medical')],
  }
  const state = {
    cards: {
      message: card('Message', 'Nothing yet', [threshold('before', 'Conversation before it', 2400, 0, 130000, ' tokens')]),
      reading: card('Auto reads it', 'Names the work', [
        { type: 'choice', id: 'reader', label: 'Read by', value: 'auto', options: [
          item('auto', 'Fast model'), item('qwen', 'Qwen4 27B'), item('words', 'Word rules')] },
        threshold('seconds', 'Time limit', 20, 3, 600, ' s')]),
      kinds: card('Kind of work', 'One of five, or two in order'),
      difficulty: card('Difficulty', '', [words('hard-words', 'Words that mean hard', 'refactor,race,migrate,across all,architecture,rewrite')]),
      rules: card('Own rules'), criteria: card('Criteria, in order'), destinations: card('Where it goes'),
      answer: card('Answer', 'Who answers'), fallback: card('If it cannot', 'The next in this order'),
    },
    kinds: [line('conv', 'Conversation', 'qwen4', 'message', ''), line('code', 'Code', project === 'garden' && preset !== 'save' ? 'studio' : 'qwen4',
      'code', 'code,function,bug,fix,refactor,module,test,compile,error,script'),
      line('web', 'Pages, UI', key === 'saveAs' ? 'atlas' : ['example', 'workshop'].includes(preset) ? 'claude' : 'qwen4',
        'layout', 'page,website,landing,layout,ui,css,button,design'),
      line('make', 'Make a picture', 'aster', 'image', 'draw,picture of,image of,illustration,logo,paint'),
      line('read', 'Read a picture', 'qwen36', 'search', 'describe,what is in')],
    thresholds: [threshold('low', 'Simple up to', 30, 5, 60), threshold('high', 'Hard from', 70, 40, 95)],
    difficulty: [line('simple', 'Simple', null), line('medium', 'Medium', null), line('hard', 'Hard', home ? 'studio' : null)],
    rules: local || home ? [] : [line('hard-code', 'Code · Hard', 'atlas')],
    criteria: [['privacy', 'Privacy'], ['kind', 'Kind of work'], ['level', 'Difficulty'], ['tools', 'Pictures, tools'],
      ['context', 'Context'], ['usage', 'Usage left'], ['speed', 'Speed'], ['cost', 'Cost']].map(([id, label]) =>
      ({ id, label, enabled: id !== 'cost', fixed: id === 'tools', fields: fields[id] })),
    groups: [
      { label: 'This Mac', destinations: [
        { ...item('qwen4', 'Qwen4 27B'), icon: 'cpu', summary: 'Loaded', facts: [['Context', '131k tokens'], ['Speed', '42 tokens/s']] },
        { ...item('qwen36', 'Qwen3.6 27B'), icon: 'cpu', facts: [['Context', '66k tokens']] },
        { ...item('aster', 'Aster Image'), icon: 'image', facts: [['Pictures', 'Makes them']] }] },
      { label: 'Hub', destinations: [{ ...item('studio', 'Studio Mac'), icon: 'globe', summary: 'Qwen4 72B' },
        { ...item('desk', 'Desk Mac'), icon: 'globe', summary: 'Qwen3.6 27B' }] },
      { label: 'Agents', warning: 'leaves this Mac', destinations: [remote('atlas', agent, 'hexagonDot', agents, week),
        remote('claude', 'Claude Code', 'diamondDot', agents, 36), remote('grok', 'Grok Build', 'box', false),
        remote('anti', 'Antigravity', 'target', false)] },
      { label: 'Cloud', warning: 'leaves this Mac', destinations: [remote('api', 'Example Cloud', 'plug', false)] },
    ],
    fallback: local ? ['qwen4', 'qwen36'] : home ? ['qwen4', 'desk'] : preset === 'workshop' ? ['claude', 'qwen4'] : ['claude', 'qwen4', 'studio'],
    samples: structuredClone(samples), whatIf: [['full', agent + ' week at 95 %', full], ['context', 'Context 90 % full', false],
      ['off', 'Studio Mac off', false], ['signed', 'Claude Code signed out', key === 'mid'], ['offline', 'No internet', false]]
      .map(([id, label, enabled]) => ({ id, label, enabled })),
    project, projects: [{ ...item('garden', 'Garden Journal'), preset: 'workshop' }, { ...item('harbour', 'Harbour Shop'), preset: 'home' }],
    preset, defaultPreset: project || key === 'blocked' ? 'local' : preset, presets: structuredClone(presets), draft: '', picture: false,
  }
  const example = state.presets.find(p => p.id === 'example')
  state.presets.find(p => p.id === 'workshop').description = 'Uses Claude Code, ' + agent + '.'
  example.label = agent + ' and Claude Code'
  example.description = 'Simple here, hard code to ' + agent + ', UI to Claude Code.'
  if (key === 'saveAs') state.presets.find(p => p.id === preset).changed = true
  if (home) {
    state.kinds[0].keep = true
    state.criteria.splice(1, 0, state.criteria.splice(2, 1)[0])
  }
  if (preset === 'save') {
    state.rules.push(line('hard-ui', 'Pages, UI · Hard', 'claude'))
    state.criteria.splice(1, 0, state.criteria.splice(5, 1)[0])
    state.fallback = ['qwen4', 'studio']
  }
  if (!['start', 'saveAs', 'connect'].includes(key)) {
    state.sample = key === 'none' ? 'long' : key === 'two' ? 'two' : 'hard'
    state.message = state.draft = samples.find(x => x.id === state.sample).text
    if (key === 'none') state.cards.message.fields[0].value = 118000
  }
  if (key === 'connect') state.pendingLine = permissionPrompt('web', state.groups[2].destinations[1])
  return state
}

export function scenario(key, agent = 'Atlas') {
  const state = initial(key, agent)
  const profiles = presetProfiles()
  describe(state, id => profiles.get(id))
  if (state.message) trial(state, key)
  return { state, selected: { connect: 'allowLine', preview: 'preview/example', saveAs: 'preset' }[key] || null }
}

export function permissionPrompt(id, d) {
  return { id, to: d.id, title: 'Allow ' + d.label + ' in Auto?', accept: 'Allow', cancel: 'Not now' }
}

function preview(s, profile) {
  const { kinds, difficulty, rules, fallback, criteria, thresholds } = profile
  const destinations = s.groups.flatMap(g => g.destinations)
  const dest = id => destinations.find(d => d.id === id)
  const label = id => dest(id)?.label || 'no line'
  const changes = [], highlight = []
  for (const row of [...kinds, ...difficulty, ...rules]) {
    const was = [...s.kinds, ...s.difficulty, ...s.rules].find(r => r.id === row.id)
    if (was && was.to === row.to && was.keep === row.keep) continue
    highlight.push(row.id)
    if (!was || was.to !== row.to) changes.push((was ? row.label + ': ' + label(was.to) : 'New rule: ' + row.label) + ' → ' + label(row.to))
    if (was && was.keep !== row.keep) changes.push(row.label + (row.keep ? ': kept on this Mac' : ': no longer kept on this Mac'))
  }
  for (const row of s.rules) if (!rules.some(r => r.id === row.id)) changes.push('Rule removed: ' + row.label)
  if (criteria.some((c, i) => c.id !== s.criteria[i]?.id || c.enabled !== s.criteria[i]?.enabled)) {
    changes.push('Criteria, in order: ' + criteria.filter(c => c.enabled).map(c => c.label).join(', '))
    criteria.forEach((c, i) => { if (c.id !== s.criteria[i]?.id || c.enabled !== s.criteria[i]?.enabled) highlight.push(c.id) })
  }
  if (fallback.length !== s.fallback.length || fallback.some((id, i) => id !== s.fallback[i])) {
    changes.push('If it cannot: ' + fallback.map(label).join(', then '))
    fallback.forEach((id, i) => { if (id !== s.fallback[i]) highlight.push('fallback/' + id) })
  }
  const wanted = new Set([...kinds, ...difficulty, ...rules].map(r => r.to).concat(fallback))
  const blocked = [...wanted].filter(id => dest(id)?.permission?.allowed === false)
  const warning = blocked.length ? blocked.map(label).join(' and ') + ': not allowed yet on this Mac. ' +
    'A preset never allows a destination by itself. Until you allow it, the path goes to the next in order.' : undefined
  return { changes, highlight, warning, routes: structuredClone({ kinds, difficulty, rules, fallback, criteria, thresholds }) }
}

export function describe(s, getProfile) {
  const { cards, thresholds, presets } = s
  const allowed = s.groups.flatMap(g => g.destinations).filter(d => d.permission?.allowed).map(d => d.label)
  cards.destinations.summary = allowed.length ? 'Allowed: ' + allowed.join(', ') : 'Agents and cloud are off'
  cards.criteria.summary = s.criteria.filter(c => c.enabled).length + ' of ' + s.criteria.length + ' on'
  cards.difficulty.summary = 'Simple to ' + thresholds[0].value + ' · Hard from ' + thresholds[1].value
  cards.rules.summary = s.rules.length ? 'Come before the lines' : 'None yet'
  cards.message.summary = s.message ? 'What Auto looks at' : 'Nothing yet'
  cards.message.facts = [['Picture', s.picture ? 'Attached' : 'None'], ['Project', s.projects.find(p => p.id === s.project)?.label || 'None open'],
    ['Before it', Math.round(cards.message.fields[0].value / 1000) + 'k tokens']]
  const [mode, seconds] = cards.reading.fields
  cards.reading.facts = [['By', mode.options.find(o => o.id === mode.value).label], ['Time limit', seconds.value + ' s'],
    ['Own phrases', String(s.kinds.reduce((n, k) => n + k.fields[0].value.length, 0))]]
  for (const p of presets) {
    p.usedIn = s.projects.filter(x => x.preset === p.id).map(x => x.label)
    if (s.defaultPreset === p.id) p.usedIn.unshift('everywhere')
    p.preview = preview(s, getProfile(p.id))
  }
  s.counts = presets.find(p => p.id === s.preset)?.usedIn.join(', ') || 'not in use'
}

// Small, deterministic simulator for the gallery. No account, model, storage or network.
export function trial(s, id) {
  const marks = [], steps = [], destinations = s.groups.flatMap(g => g.destinations)
  const what = key => s.whatIf.some(x => x.id === key && x.enabled)
  const dest = key => destinations.find(x => x.id === key)
  const on = key => s.criteria.find(c => c.id === key).enabled
  const mark = (id, text, tone = 'say') => marks.push({ id, text, tone })
  const text = s.message.toLowerCase()
  const hit = field => field.value.find(word => text.includes(word.toLowerCase()))
  const hard = hit(s.cards.difficulty.fields[0]), score = hard ? 100 : /page|design/.test(text) ? 46 : 18
  const level = s.difficulty[score <= s.thresholds[0].value ? 0 : score >= s.thresholds[1].value ? 2 : 1]
  const kinds = s.kinds.filter(k => hit(k.fields[0]))
  if (s.picture) kinds.unshift(s.kinds[4])
  if (!kinds.length) kinds.push(s.kinds[0])
  kinds.sort((a, b) => Number(b.id === 'make') - Number(a.id === 'make'))
  const many = kinds.length > 1, work = many ? 'Two steps, in order' : kinds[0].label
  const limit = name => s.criteria.find(x => x.id === name).fields[0].value
  const full = what('full') ? 95 : 41
  dest('atlas').usage = { label: full + ' %', percent: full, tone: full >= 95 ? 'almost' : undefined }
  dest('claude').usage = what('signed') ? undefined : { label: '36 %', percent: 36 }
  dest('claude').summary = what('signed') ? 'Signed out' : undefined
  mark('message', 'What Auto looks at')
  mark('reading', 'Read by the model')
  mark('kinds', work)
  if (on('level')) {
    mark('difficulty', level.label + ' · ' + score + ' of 100')
    mark(level.id, hard ? '“' + hard + '”' : score <= 30 ? 'Short and plain' : 'By length')
  }
  const results = []
  let skips = 0
  for (const kind of kinds.slice(0, 2)) {
    const prefix = many ? 'Step ' + (steps.length + 1) + ' · ' : ''
    const rule = s.rules.find(r => r.label === kind.label || r.label === kind.label + ' · ' + level.label)
    const locked = on('privacy') && (kind.keep || hit(s.criteria.find(c => c.id === 'privacy').fields[0]))
    const first = locked ? kind : rule || s.criteria.map(c => c.enabled && (c.id === 'kind' ? kind : c.id === 'level' ? level : null)).find(r => r?.to) || kind
    mark(kind.id, prefix + (hit(kind.fields[0]) ? '“' + hit(kind.fields[0]) + '”' : 'Nothing else fits'), first === kind ? 'on' : 'say')
    if (rule && first === rule) mark(rule.id, 'Matches', 'on')
    const attempts = [], skipped = []
    let winner = null
    for (const key of new Set([first.to, ...(kind.fallback ?? s.fallback)])) {
      const d = dest(key)
      if (!d || locked && !s.groups[0].destinations.includes(d)) continue
      const pct = Math.round((what('context') ? 118000 : s.cards.message.fields[0].value) / (key === 'qwen4' ? 131072 : 65536) * 100)
      const reason = d.permission?.allowed === false ? 'Not allowed yet' : d.permission && what('offline') ? 'No internet'
        : key === 'claude' && what('signed') ? 'Signed out' : key === 'studio' && what('off') ? 'Studio Mac is off'
        : on('usage') && d.usage?.percent >= limit('usage') ? d.usage.label + ' of week used'
        : on('context') && key.startsWith('qwen') && pct >= limit('context') ? pct > 100 ? 'Conversation does not fit' : 'Context ' + pct + ' % full' : ''
      const outcome = reason ? d.permission?.allowed === false ? 'blocked' : 'skipped' : 'answered'
      const value = reason ? reason + ', skipped' : 'Answers'
      const tone = reason ? 'skip' : 'ok'
      mark(key, prefix + value, tone)
      if (attempts.length) mark('fallback/' + key, prefix + value, tone)
      attempts.push({ destination: key, outcome, reason: value })
      if (!reason) { winner = key; break }
      skipped.push(d.label + ' skipped: ' + reason.toLowerCase())
      skips++
    }
    const win = dest(winner)
    const why = !win ? 'Auto picks no one else' : locked ? 'kept on this Mac' :
      skipped.length ? dest(attempts[0].destination).label + ' could not' :
      (first === rule ? level.label + ' ' + kind.label : first === level ? level.label + ' work' : kind.label).toLowerCase()
    const answer = prefix + (win ? win.label + ' answers' : 'No one can answer')
    results.push((skipped.length ? skipped.join('; ') + '. ' : '') + answer + ' · ' + why)
    if (!win) mark('none', 'Auto stops and says so', 'none')
    steps.push({ line: first.id, title: prefix + kind.label, winner, attempts,
      answer,
      detail: !win ? 'Every choice was skipped. Auto picks no one else.' : win.permission ? 'Leaves this Mac' +
        (winner === 'atlas' ? ' · GPT-6.3 Astra' : winner === 'claude' ? ' · Sonnet 5.6' : '') :
        s.groups[1].destinations.includes(win) ? win.summary + ', over the Hub' : 'On this Mac',
      warning: attempts[0] && attempts[0].destination !== winner ? dest(attempts[0].destination).label + ' · ' + attempts[0].reason : undefined })
  }
  const winner = dest(steps[0].winner)
  const facts = { privacy: 'Not private', kind: work, level: level.label, tools: 'Nothing special',
    context: !winner ? 'Does not fit' : what('context') ? 'Fits' :
      ({ atlas: 'Fits, 1 % full', claude: 'Fits, under 1 % full', qwen4: 'Fits, 2 % full' }[winner.id] || 'Fits'), usage: winner?.usage ? winner.usage.label + ' of week used' : 'No limit here',
    speed: winner?.summary === 'Loaded' ? 'Already loaded' : 'Not measured', cost: 'Not reported' }
  for (const c of s.criteria) if (c.enabled) mark(c.id, facts[c.id])
  mark('criteria', skips ? skips + ' skipped' : 'All passed', skips ? 'skip' : 'on')
  if (skips) mark('fallback', 'The next in order', 'skip')
  mark('answer', !winner ? 'Auto stops' : skips ? dest(steps[0].attempts[0].destination).label + ' could not' : many ? work : level.label + ' ' + work.toLowerCase())
  s.trial = { id, score: on('level') ? score : undefined, steps, marks,
    status: results.join(' · then ') + '. Nothing was sent.' }
}
