import { calligraphic, mark } from './lib/mark.js'

const theme = document.querySelector('select')
theme.addEventListener('change', () => { document.body.dataset.theme = theme.value })

// One picture with its name and the two files: the drawing and the bolder one for small sizes.
function sample(options, size, words) {
  const figure = document.createElement('figure'), caption = document.createElement('figcaption')
  const file = calligraphic(options)
  figure.append(mark({ art: 'calligraphic', size, ...options, label: words || file.name.replace('.svg', '') }))
  if (words) caption.textContent = words
  else for (const small of [false, true]) {
    const { name, svg } = calligraphic({ ...options, small }), link = document.createElement('a')
    link.href = 'data:image/svg+xml,' + encodeURIComponent(svg)
    link.download = name
    link.textContent = small ? 'small' : name.replace('.svg', '')
    caption.append(link, ' ')
  }
  figure.append(caption)
  return figure
}
const tiles = document.querySelector('#tiles')
for (const tone of ['ink', 'ivory', 'rose', 'mono']) for (const shape of ['rounded', 'square', 'circle', 'maskable']) tiles.append(sample({ tone, shape }, 64))
const glyphs = document.querySelector('#glyphs')
for (const tone of ['ink', 'ivory', 'rose']) glyphs.append(sample({ tone, shape: 'none' }, 64))
glyphs.append(sample({ tone: 'current', shape: 'none' }, 64, 'text colour, rose dot'), sample({ tone: 'mono', shape: 'none' }, 64, 'text colour'))
const sizes = document.querySelector('#sizes')
for (const size of [16, 24, 32, 48, 64, 96, 128]) sizes.append(sample({ tone: 'ink', shape: 'rounded' }, size, String(size)))
