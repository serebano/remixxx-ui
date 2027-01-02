import { button } from './lib/index.js'
import { mark } from './lib/mark.js'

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

function samples(id, sizes, className) {
  const row = document.getElementById(id)
  for (const size of sizes) {
    const figure = document.createElement('figure')
    const caption = document.createElement('figcaption')
    caption.textContent = size
    figure.append(mark({ size, className }), caption)
    row.append(figure)
  }
}
samples('sizes', [16, 18, 24, 32, 48, 64, 96, 128])
samples('templates', [16, 18, 24, 36], 'ui-mark-template')
