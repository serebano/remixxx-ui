// A host of the packed package. types.mjs compiles it next to an import of every entry.
import { factList } from '@remixxx/ui/fact-list'
import { clusterCanvas } from '@remixxx/ui/cluster-canvas'
import { routingCanvas, type RoutingState } from '@remixxx/ui/routing-canvas'
import { iconButton, navList, navRow, navSection, sidebar } from '@remixxx/ui'
import { directoryHead } from '@remixxx/ui/directory'
import { anchorCard, pin } from '@remixxx/ui/preview'
import { reviewDesk } from '@remixxx/ui/review'
import { releases } from '@remixxx/ui/releases.js'
import pkg from '@remixxx/ui/package.json'
import { timeline } from '@remixxx/ui/timeline'
import { Timeline, type TimelineProps } from '@remixxx/ui/react'
import '@remixxx/ui/timeline.css'
import '@remixxx/ui/ui.css'
import { statTile } from '@remixxx/ui'
import { StatTile } from '@remixxx/ui/react'

const tiles = document.createElement('div')
const labels = { fullScreen: 'Plein écran', exitFullScreen: 'Quitter le plein écran' }
declare const routes: RoutingState
clusterCanvas({ label: 'Network', nodes: [], labels, onFullScreen: full => tiles.hidden = full })
routingCanvas({ label: 'Routing', state: routes, onChange() {}, labels, onFullScreen: full => tiles.hidden = full })
// @ts-expect-error The callback receives a boolean.
clusterCanvas({ label: 'Network', nodes: [], onFullScreen(value: string) {} })
// @ts-expect-error The callback receives a boolean.
routingCanvas({ label: 'Routing', state: routes, onChange() {}, onFullScreen(value: string) {} })
tiles.className = 'mp-tiles'
tiles.append(statTile('CPU load', '45%'))
const macSummary = <div className="rx2"><div className="mp-stack">
  <section className="mp-section">
    <header><h2>Macs</h2><small>Online machines</small></header>
    <div className="mp-tiles"><StatTile label="CPU load" value="45%" /></div>
  </section>
</div></div>

const sample = { label: 'Import', empty: 'No events', domain: [0, 2], rows: [{ label: 'Start', start: 0, end: 0 }] } as const satisfies TimelineProps
timeline(sample).update({ rows: [], domain: undefined })
const figure = <Timeline {...sample} />
// @ts-expect-error An omitted end cannot be interpreted as a point.
timeline({ ...sample, rows: [{ label: 'Start', start: 0 }] })

const list = factList({ id: 'about', className: 'host', facts: [{ id: 'v', label: 'Version', value: releases[0]?.version ?? pkg.version }] })
list.update({ className: undefined })
const mark = pin({ id: 'one', className: 'host', n: 1, look: 'sent', onPress() {} })
mark.update({ className: 'other', n: 2 })
anchorCard({ id: 'note', className: 'host', label: 'Note', anchor: { x: 0, y: 0, width: 1, height: 1 } }).update({ className: 'other' })
directoryHead({ id: 'head', className: 'host', title: 'Garden notes' }).update({ className: 'other' })
reviewDesk({ id: 'desk', className: 'host', items: [], onDecide() {} }).update({ className: 'other' })
iconButton('Search', 'search', undefined, { label: 'Search the pages' })
sidebar({ place: 'page', line: 'block-end' }, navRow('Posts'), null)
sidebar(navRow('Posts'))
navList({ rows: 'tall', place: 'page' }, navRow('Posts', 'file', false, undefined, { detail: 'A page', end: '14:31', more: 'end' }))
navList(navRow('Posts'))
navSection('Pages', { rows: 'tall' }, navRow('Posts'))
// @ts-expect-error The small form belongs to a section.
navList({ rows: 'small' })
// @ts-expect-error Only a place that exists.
sidebar({ place: 'body' })
// @ts-expect-error A wrong type has to be refused: the declarations are not `any`.
factList({ facts: 1 })
// @ts-expect-error
pin({ n: '1' })

import { agentComposer, type SourceOptions } from '@remixxx/ui/agent-field'
import { AgentComposer, MeterRow, UsageRing } from '@remixxx/ui/react-agent-field'
import '@remixxx/ui/agent-field.css'

const reading: SourceOptions = {
  sources: [{ id: 'mac', name: 'This Mac', state: 'ready', context: { used: 0, size: 8192 } }],
  chosen: 'mac', answering: null, next: null, onChange(change) { console.log(change.model) },
}
const agentDraft = { ...reading, value: '', onInput() {}, onSend() {} }
agentComposer(agentDraft).update({ canSend: false })
const agentParts = <><AgentComposer {...agentDraft} /><UsageRing source={reading.sources[0]!} /><MeterRow label="Week" value={null} /></>
