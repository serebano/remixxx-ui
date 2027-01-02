import { format } from './chart-plots.js'
import { color, el, box, svg, canvas, key } from './chart-frame.js'

export function ringPlot(root, d) {
  const gauge = d.kind === 'gauge'
  const dial = box('dial')
  const g = canvas(dial, 160, 160, true)
  const legend = box('legend')
  root.append(dial)
  if (!gauge) root.append(legend)
  d.values.forEach((v, i) => {
    const ratio = d.goals[i] > 0 ? Math.min(1, v / d.goals[i]) : 0
    const circle = { cx:80, cy:80, r: 71 - 17*i, pathLength:100, fill:'none',
      'stroke-width':12, 'stroke-linecap':'round', transform:'rotate(' + (gauge ? 135 : -90) + ' 80 80)' }
    if (v === null) {
      svg(g, 'circle', {...circle, stroke:'var(--ui-stroke)', 'stroke-linecap':'butt', 'stroke-dasharray':'1 1.5'})
      if (gauge) dial.append(box('dial-label', el('span','', 'Unknown'), d.labels[i]))
      else legend.append(box('metric', d.labels[i], el('strong','', 'Unknown')))
      return
    }
    const arc = gauge ? 75 : 100
    svg(g, 'circle', {...circle, stroke:'var(--rx-panel)', 'stroke-dasharray':arc + ' 100'})
    if (ratio > 0) svg(g, 'circle', {...circle, stroke:color(i), 'stroke-dasharray':ratio * arc + ' 100'})
    if (gauge) {
      dial.append(box('dial-label', el('strong','',format(v, d.unit)), d.labels[i]))
    } else {
      legend.append(box('metric', key(d.labels[i], i), el('strong','',format(v) + ' / ' + format(d.goals[i], d.unit))))
    }
  })
}
