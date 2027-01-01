// Resource cards: what a Mac has and what it leaves to others. A card for each resource with a bar that shows the part in use
// now, the part left to other Macs and the limit as a mark; a legend; and the list of the jobs that fit. One definition on
// core.js, without state. Styles are in resource-cards.css.
import { dom } from './core.js'
import { glyph } from './glyph.js'
import { cls, rootRef } from './spinner.js'

const part = (value, total) => total > 0 ? Math.min(1, Math.max(0, (Number(value) || 0) / total)) : 0
const TINTS = ['ram', 'cpu', 'gpu']
const round = value => String(Math.round((Number(value) || 0) * 10) / 10)

function view(p, h, self) {
  const items = p.items || [], legend = p.legend || [], fits = p.fits || [], words = p.labels || {}
  return h('div', { ref: rootRef(p, self), id: p.id, className: cls('ui-resources', p), role: 'group', 'aria-label': p.label },
    h('div', { key: 'c', className: 'ui-resources-cards' }, items.map((item, n) => {
      const total = Number(item.total) || 0, used = part(item.used, total), shared = Math.min(1 - used, part(item.shared, total)), limit = item.limit == null ? null : part(item.limit, total)
      const unit = item.unit ? ' ' + item.unit : ''
      // Without the three numbers there is no bar and nothing is said about a use that nobody measured.
      const measured = item.total != null && item.used != null && item.shared != null
      // The bar is one picture with one name: every part of it in words and numbers.
      const name = item.name || item.label + ': ' + round(item.used) + ' ' + (words.of || 'of') + ' ' + round(total) + unit + ' ' + (words.used || 'in use') + ', ' + round(item.shared) + unit + ' ' + (words.shared || 'for other Macs') +
        (item.limit == null ? '' : ', ' + (words.limit || 'limit') + ' ' + round(item.limit) + unit)
      return h('section', { key: item.id, className: 'ui-resources-card', 'data-tint': item.tint || TINTS[n % 3], 'data-zone': item.zone, 'aria-label': item.label },
        h('div', { key: 'h', className: 'ui-resource-head' }, item.glyph ? glyph(h, item.glyph, 14) : null, h('span', { key: 'l' }, item.label)),
        item.value ? h('div', { key: 'v', className: 'ui-resource-value' },
          h('strong', { key: 'n' }, item.value), item.caption ? h('span', { key: 'c' }, item.caption) : null) : null,
        !measured ? null : h('div', { key: 'b', className: 'ui-resource-bar', role: 'img', 'aria-label': name, style: { '--ui-resource-used': String(used), '--ui-resource-shared': String(shared), '--ui-resource-limit': limit == null ? undefined : String(limit) } },
          h('span', { key: 'u', className: 'ui-resource-used' }),
          h('span', { key: 's', className: 'ui-resource-shared' }),
          limit == null ? null : h('span', { key: 'm', className: 'ui-resource-limit' })),
        item.reading ? h('div', { key: 'r', className: 'ui-resource-reading', 'aria-hidden': 'true' }, item.reading) : null,
        item.say ? h('p', { key: 'p', className: 'ui-resource-say' }, item.say) : null)
    })),
    legend.length ? h('ul', { key: 'l', className: 'ui-resources-legend', 'aria-label': words.legend || 'Legend' }, legend.map(entry =>
      h('li', { key: entry.tone + entry.label, className: 'ui-resources-key', 'data-tone': entry.tone }, h('i', { key: 'i', 'aria-hidden': 'true' }), entry.label))) : null,
    fits.length ? h('div', { key: 'f', className: 'ui-resources-fits' },
      p.fitsTitle ? h('h3', { key: 't', className: 'ui-resources-title', id: (self?.id || p.id || 'ui-resources') + '-f' }, p.fitsTitle) : null,
      h('ul', { key: 'u', className: 'ui-resources-jobs', 'aria-labelledby': p.fitsTitle ? (self?.id || p.id || 'ui-resources') + '-f' : undefined, 'aria-label': p.fitsTitle ? undefined : words.fits || 'Which jobs fit' }, fits.map(job =>
        h('li', { key: job.id, className: 'ui-resources-job', 'data-ok': job.ok ? 'true' : 'false' },
          h('span', { key: 'm', className: 'ui-resources-mark', 'aria-hidden': 'true' }, glyph(h, job.ok ? 'check' : 'close', 14)),
          h('span', { key: 'n', className: 'ui-resources-job-name' }, job.name),
          // The mark is said in words: fits, or does not fit.
          h('span', { key: 'w', className: 'ui-spoken' }, ', ' + (job.ok ? words.fitsYes || 'fits' : words.fitsNo || 'does not fit')),
          job.detail ? h('span', { key: 'd', className: 'ui-resources-job-detail' }, job.detail) : null)))) : null)
}

export const definition = { view }
export const resourceCards = /* @__PURE__ */ dom(definition)
