// Fictional inputs for the gallery. Status decisions, rights and action labels belong to the host.
export const scenarios = {
  all: '3 of 3 copies up to date', two: '2 of 3 copies up to date', catching: 'One Mac catching up',
  lost: 'Majority lost', plan: 'Plan waiting', single: 'Hub on one Mac', stranger: 'Unlisted Mac',
  signed: 'Signed, awaiting Apply', applied: 'After applying the sample plan', expired: 'Expired plan', conflict: 'Contradictory values',
  unproven: 'Unproven server key', absent: 'Tool absent', silent: 'Engine silent', helper: 'Helper',
  unavailable: 'Unavailable', five: 'Five copies', long: 'Long names', routes: 'Running jobs with sample routes',
}

const check = { id: 'check', icon: 'refresh', label: 'Check now' }
const details = { id: 'details', icon: 'info', label: 'Details' }
const sign = { id: 'sign', icon: 'lock', label: 'Review and sign…', main: true }
const apply = { id: 'apply', icon: 'check', label: 'Apply', main: true }
const warning = 'The Hub is closed for everyone while the data is copied'
const unknown = 'not known'
const known = (value, format = String) => value == null ? unknown : format(value)
const names = { studio: 'Studio Mac', desk: 'Desk Mac', travel: 'Travel Mac', pocket: 'Pocket Mac',
  guest: 'Guest Mac', attic: 'Attic Mac', loft: 'Loft Mac', hall: 'Hall Mac' }
const kinds = { render: 'images', text: 'text' }
const sites = [{ id: 'harbour', name: 'Harbour', waiting: 4 }, { id: 'garden', name: 'Garden', waiting: 2 }]

export function sample(key) {
  if (key === 'unavailable') return { available: false, message: 'This Hub is unavailable.' }
  const lost = key === 'lost', single = key === 'single', five = key === 'five', reduced = ['two', 'catching', 'conflict'].includes(key)
  const role = lost ? null : key === 'helper' ? 'helper' : 'admin'
  const voting = single ? ['studio'] : ['studio', 'desk', key === 'applied' ? 'attic' : 'travel', ...(five ? ['loft', 'hall'] : [])]
  const ids = single ? voting : [...voting, 'pocket']
  const online = id => !(key === 'two' && id === 'travel' || lost && ['desk', 'travel'].includes(id))
  const syncing = id => key === 'catching' && id === 'travel'
  const copies = key === 'absent' ? { known: false, code: 'not_here', message: 'The tool is missing on this Mac.' } : {
    known: true, says: lost ? 'stopped' : single ? 'single' : key === 'conflict' ? 'unknown' : reduced ? 'no_spare' : 'full',
    replicas: voting.length, required: single ? 1 : five ? 3 : 2, ready: lost ? 1 : reduced ? 2 : voting.length,
    writable: !lost && key !== 'conflict', health: lost ? 'unavailable' : reduced ? 'degraded' : 'healthy',
    ...(role === 'admin' && { revision: 'sample-7', servers: ids.map((id, i) => ({
      id: 's' + i, leader: ['all', 'two'].includes(key) && id === 'studio', name: names[id], copy: voting.includes(id), mac: key === 'unproven' && id === 'desk' ? null : id,
      status: syncing(id) ? 'syncing' : 'online', current: syncing(id) ? false : true, answeredMs: [2, 3, 5, 4, 7, 6][i],
      ...(!online(id) && { status: 'offline', current: null, answeredMs: null }),
    })) }),
  }
  const macs = key === 'silent' ? null : [...ids, ...(key === 'stranger' ? ['guest'] : [])].map(id => ({
    id, self: id === 'studio', online: online(id), listed: id !== 'guest',
    name: key === 'long' && id === 'desk' ? 'W'.repeat(256) : names[id],
    chip: ({ studio: 'M4 Max', desk: 'M4 Pro', travel: 'M3', pocket: 'M1' })[id] || 'M2',
    ramGb: ({ studio: 64, desk: 48, travel: 24, pocket: 16 })[id] || 16,
    models: !online(id) ? null : Array.from({ length: id === 'studio' ? 3 : id === 'desk' ? 2 : 1 },
      (_, i) => ({ name: 'Sample ' + (i + 1), state: 'Loaded' })),
    sites: id === 'studio' ? sites : [], autopilot: role !== 'admin' ? null : id === 'studio' ? ['harbour', 'garden'] : [],
    takes: id === 'guest' ? null : ['studio', 'desk'].includes(id) ? ['render', 'text'] : ['text'],
    now: lost || !online(id) || id === 'guest' ? null : { tool: id === 'desk' ? 'render' : 'text',
      progress: 45, for: id === 'studio' ? 'this Mac' : id === 'pocket' ? 'another Mac' : 'a site' },
    waiting: !online(id) || lost || id === 'guest' ? null : id === 'studio' ? 1 : id === 'desk' ? 2 : 0,
  }))
  return { available: true, role, copies, macs,
    queue: key === 'silent' ? null : { atLeast: true, text: 7, images: 3, other: five ? [{ name: 'Other', waiting: 2 }] : [] },
    plan: key === 'signed' ? { planId: 'sample', hosts: ['studio', 'desk', 'attic'], expiresAt: '14:26 UTC' } : null }
}

// The host supplies says. No quorum calculation or count from the visible nodes.
export function heading(c) {
  if (c?.known === false) return ['Copies not known on this Mac', c.message || unknown, 'off']
  if (!c?.known) return ['not known now', undefined, 'off']
  if (c.says === 'stopped' && Number.isInteger(c.replicas)) return c.replicas === 1 ? ['The Hub does not answer', undefined, 'danger'] : ['Majority lost', 'Saving stopped', 'danger']
  if (c.says === 'single') return ['Hub on one Mac', 'No copy elsewhere', 'ok']
  if (!['full', 'spare', 'no_spare'].includes(c.says) || ![c.ready, c.replicas, c.required].every(Number.isInteger)) return ['not known now', undefined, 'off']
  return [c.ready + ' of ' + c.replicas + ' copies up to date', c.says === 'no_spare' ? 'No Mac to spare' : undefined,
    c.says === 'full' ? 'ok' : 'warn']
}

function queuePart(queue, macs) {
  const rows = queue && Array.isArray(queue.other) ? [['text', queue.text], ['images', queue.images],
    ...queue.other.map(row => [row.name, row.waiting])] : null
  const prefix = queue?.atLeast ? 'At least ' : ''
  const total = rows?.every(([, n]) => Number.isInteger(n)) ? rows.reduce((sum, [, n]) => sum + n, 0) : null
  const running = macs?.filter(m => m.now).map(m => [kinds[m.now.tool] || m.now.tool, m.name, 'For ' + known(m.now.for)])
  return { id: 'queue', icon: 'inbox', label: 'Queue', value: known(total, n => prefix + n + ' wait'),
    details: { title: 'Jobs queue', text: 'A job waits in the Hub until a Mac with room takes it. Nobody chooses the Mac.',
      facts: rows?.map(([kind, n]) => ['Not yet offered to a Mac, ' + kind, known(n, count => prefix + count)]) || [['Waiting', null]],
      groups: running?.length ? [{ title: 'Running now', rows: running }] : [],
      note: 'Jobs already waiting for a GPU on a Mac are counted separately.' } }
}

function services(m) {
  const count = m.models?.length
  const parts = [{ id: m.id + '/model', label: 'Model', icon: 'cpu', tone: count ? 'ok' : 'off',
    value: known(count, n => n + (n === 1 ? ' model loaded' : ' models loaded')) }]
  if (m.self) parts.push({ id: m.id + '/studio', label: 'Studio', icon: 'image', value: null, tone: 'off' })
  if (m.autopilot?.length) parts.push({ id: m.id + '/autopilot', label: 'Autopilot', icon: 'robot', tone: 'ok',
    value: 'For ' + m.autopilot.length + ' sites' })
  if (m.sites?.length) parts.push({ id: m.id + '/sites', label: 'Sites', icon: 'globe', tone: 'ok', value: m.sites.length + ' sites' })
  return parts.map(part => ({ ...part, details: { title: part.label + ' on ' + m.name, facts: [['State', part.value]],
    actions: [{ id: 'open', label: 'Open ' + part.label, icon: part.icon }, details] } }))
}

function jobs(m) {
  const takes = known(m.takes, types => types.map(k => kinds[k]).join(', '))
  return { id: 'jobs:' + m.id, label: 'Takes ' + takes,
    value: [m.now ? 'runs 1' : unknown, m.waiting > 0 && m.waiting + ' wait'].filter(Boolean).join(' · '),
    details: { title: 'Jobs on ' + m.name, text: 'A Mac takes a job from the Hub by itself when it has room.',
      facts: [['Takes', takes], ['Runs now', m.now && (kinds[m.now.tool] || m.now.tool) + ' for ' + known(m.now.for)],
        ...(m.waiting > 0 ? [['Waiting for the GPU here', m.waiting + ', any work on this Mac']] : [])],
      actions: [{ id: 'queue', label: 'Open the queue', icon: 'inbox' }, { id: 'work', label: 'Work settings…', icon: 'pencil' }] } }
}

const help = { id: 'help', label: 'How the canvas works', details: { title: 'The canvas',
  text: 'Choose a Mac, service, site, job row or arrow label for details and actions.',
  legend: [['copy', 'A copy up to date'], ['behind', 'A copy catching up'], ['down', 'No answer or unlisted'],
    ['planned', 'Starts after applying a plan'], ['leaving', 'Ends after applying a plan'], ['work', 'Jobs and results without a copy']],
  note: 'Sample data only. No Hub is contacted. The sample routes show an example with known endpoints.' } }

export function scenario(key) {
  const data = sample(key), { copies, macs, role } = data
  const base = { label: 'Hub cluster', nodes: [], links: [], flows: [], tools: [check], help, empty: unknown, plan: null,
    message: key === 'expired' ? 'The plan expired.' : '', status: undefined, secondary: undefined, anchor: undefined }
  if (!data.available) return { ...base, empty: data.message }
  const admin = role === 'admin', signed = admin && data.plan, pending = signed || key === 'plan'
  const single = copies.says === 'single'
  const reason = !admin ? 'Only an Admin can make a plan.' : pending ? 'One plan already waits.' :
    !copies.revision || !macs || copies.servers?.some(s => s.mac == null) ? 'Membership not confirmed.' :
    !['full', 'single'].includes(copies.says) ? 'Every Mac has to answer and every copy must be up to date first.' : ''
  const review = (id, label, extra) => ({ id, label, disabled: !!reason, reason, ...extra })
  const [label, value, tone] = heading(copies)
  const status = { id: 'status', label, value, tone, details: {
    title: label, text: value, facts: [['Saving', copies.says === 'unknown' ? null : known(copies.writable, yes => yes ? 'Yes' : 'Stopped')],
      ['Changing the cluster', reason || 'With the Admin’s Touch ID']], actions: [check] } }
  const tools = admin ? [check, review('add', 'Add a Mac…', { icon: 'plus' })] : [check]
  const server = m => admin && m.listed === true && copies.servers?.find(s => s.mac === m.id)
  const anchor = macs?.find(m => m.self)
  const nodes = (macs || []).map(m => {
    const s = server(m), leaving = pending && m.id === 'travel', worker = s?.copy === false
    const style = leaving ? 'leaving' : !m.listed ? 'stranger' : !m.online ? 'off' : worker ? 'worker' : s?.leader ? 'leader' : undefined
    const state = leaving ? 'Up to date · leaves with the plan' : !m.listed ? 'Connected · not on the list' :
      !m.online ? 'No answer now' : m.self ? 'This Mac · online' : s?.status === 'syncing' ? 'Online · catching up' :
      worker ? 'Online · ' + m.chip + ', ' + m.ramGb + ' GB' : s?.current ? 'Online · up to date' : 'Online'
    const actions = [check, details]
    if (admin && !m.listed) actions.push(review('add', 'Add it with no vote…', { main: true }))
    else if (worker) actions.push(review('remove', 'Remove ' + m.name + '…', { danger: true }))
    else if (s?.copy) actions.push(review('change', single ? 'Add two Macs…' : 'Change the ' + copies.replicas + ' Macs…'))
    const facts = [['Holds', s ? worker ? 'No copy of the Hub' : 'A copy' : null],
      ...(s?.copy ? [['Up to date', known(s.current, yes => yes ? 'Yes' : 'No')]] : []),
      ...(s ? [['Answered in', known(s.answeredMs, n => n + ' ms')]] : []), ['Chip', m.chip + ', ' + m.ramGb + ' GB']]
    return { id: m.id, label: m.name, icon: ['travel', 'pocket', 'guest'].includes(m.id) ? 'laptop' : 'mini',
      state, style, tone: leaving ? 'plan' : !m.online || !m.listed ? 'off' : s?.status === 'syncing' ? 'warn' : 'ok',
      badge: style === 'leader' ? { label: 'Leads', icon: 'star' } : worker ? { label: 'No vote', icon: 'cpu' } : undefined,
      services: services(m), summary: m.listed ? jobs(m) : undefined,
      satellites: m.sites.map(site => ({ id: 'site:' + site.id, label: site.name, value: site.waiting, icon: 'globe',
        details: { facts: [['On', m.name], ...(m.autopilot?.includes(site.id) ? [['Autopilot', 'On']] : [])],
          actions: [{ id: 'site', label: 'Open the site', icon: 'globe' }, details] } })),
      details: { text: state, facts, actions, note: reason || (worker ? 'It has no vote and no copy.' : warning) } }
  })
  const links = []
  function link(from, to, kind, label) {
    links.push({ id: 'link:' + links.length, from, to, kind, label, details: {
      title: nodes.find(n => n.id === from).label + ' → ' + nodes.find(n => n.id === to).label, text: label, actions: [check] } })
  }
  if (anchor && server(anchor)) for (const m of macs) {
    const s = server(m)
    if (m === anchor) continue
    if (!m.listed) link(m.id, anchor.id, 'outside', 'connected · not listed')
    else if (s) {
      const [kind, word] = pending && m.id === 'travel' ? ['leaving', 'copy · ends with the plan'] :
        !s.copy ? ['work', 'member · no copy'] : s.status === 'offline' ? ['down', 'no answer'] :
        s.current == null ? ['idle', unknown] : s.current ? ['copy', 'copy up to date'] : ['behind', 'copy behind']
      link(anchor.id, m.id, kind, word)
    }
  }
  if (single) nodes.push({ id: 'slot', slot: true, label: 'Add two Macs', details: {
    text: 'From one Mac the Hub goes straight to three. One plan names two more Macs.',
    actions: [review('change', 'Choose two Macs…', { main: true })], note: warning } })
  let plan = null
  if (pending) {
    const actions = [signed ? apply : sign]
    plan = { title: 'Plan: Attic Mac in place of Travel Mac', target: 'attic',
      text: 'copies stay ' + copies.replicas + ', majority ' + copies.required + (signed ? ' · expires at ' + signed.expiresAt : ''),
      before: ['same', 'same', 'same'], after: ['same', 'same', 'new', 'gone'], warning, actions }
    nodes.push({ id: 'attic', label: names.attic, icon: 'mini', style: 'joining', tone: 'plan', state: 'Takes a copy with the plan',
      services: [{ id: 'attic/model', icon: 'cpu', label: 'Model', value: null, details: { facts: [['State', null]] } }],
      summary: { id: 'jobs:attic', label: 'Takes images, text', value: 'after the plan' },
      details: { text: plan.title, actions, note: warning } })
    link(anchor.id, 'attic', 'planned', 'copy · after the plan')
  }
  // These explicit paths demonstrate the visual overlay. The read response has no sender id.
  const flows = ['all', 'routes'].includes(key) ? [['studio', 'desk', 'images'], ['studio', 'travel', 'text'], ['desk', 'pocket', 'text']]
    .map(([from, to, kind], i) => ({ id: 'flow-' + i, from, to, label: kind + ' · via the Hub', moving: true,
      showFor: ['queue', 'jobs:' + from, 'jobs:' + to] })) : []
  const secondary = queuePart(data.queue, macs)
  if (flows.length) secondary.details.note += ' Routes use separate sample endpoints.'
  return { ...base, nodes, links, flows, plan, tools, anchor: anchor?.id, status, secondary }
}
