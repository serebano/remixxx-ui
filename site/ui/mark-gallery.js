import { button } from './lib/index.js'
import { mark } from './lib/mark.js'
import { spinner } from './lib/spinner.js'

const theme = document.querySelector('select')
theme.addEventListener('change', () => { document.body.dataset.theme = theme.value })

const preview = mark({ size: 128, label: 'Remixxx' })
document.querySelector('#stage').append(preview)
const controls = document.querySelector('#states')
for (const title of ['Rest', 'Intro', 'Working', 'Done']) {
  const state = title.toLowerCase()
  const control = button(title, {
    pressed: state === 'rest',
    onPress() {
      preview.update({ state })
      for (const item of controls.children) item.setAttribute('aria-pressed', String(item === control))
    },
  })
  controls.append(control)
}

function samples(id, sizes, make) {
  const row = document.getElementById(id)
  for (const size of sizes) {
    const figure = document.createElement('figure')
    const caption = document.createElement('figcaption')
    caption.textContent = size
    figure.append(make(size), caption)
    row.append(figure)
  }
}
const sizes = [12, 14, 16, 18, 24, 32, 48, 64, 96, 128]
samples('sizes', sizes, size => mark({ size }))
samples('spinners', sizes, size => spinner({ size, label: 'Working' }))
samples('templates', [16, 18, 24, 36], size => mark({ size, className: 'ui-mark-template' }))

const lines = document.getElementById('lines')
const words = document.createElement('span')
words.append(spinner({ size: 14, label: 'Saving' }), ' Saving the draft')
const shown = spinner({ size: 16, label: 'Checking', showLabel: true })
const busy = tone => {
  const control = button('Saving', { tone })
  control.setAttribute('aria-busy', 'true')
  control.prepend(spinner({ size: 14, label: 'Saving' }))
  return control
}
const stay = spinner({ size: 16, label: 'Publishing', showLabel: true })
const end = button('Finish', { onPress() {
  const done = end.textContent === 'Finish'
  stay.update({ state: done ? 'done' : 'working', label: done ? 'Published' : 'Publishing' })
  end.textContent = done ? 'Again' : 'Finish'
} })
lines.append(words, shown, busy('neutral'), busy('primary'), busy('danger'), stay, end)
