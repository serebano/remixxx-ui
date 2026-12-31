// The palette is the one of the macOS app, light and dark, and its inks can be read on its surfaces.
import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'

const read = name => readFileSync(new URL('./ui/lib/' + name, import.meta.url), 'utf8')
const root = read('base.css')
const pair = name => root.match(new RegExp('--rx-' + name + ':light-dark\\((#[0-9a-f]{3,6}),(#[0-9a-f]{3,6})\\)'))?.slice(1) ?? assert.fail(name)
const channel = value => value <= 0.03928 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4
const light = hex => {
  const full = hex.length === 4 ? [...hex.slice(1)].map(c => c + c).join('') : hex.slice(1)
  const [r, g, b] = [0, 2, 4].map(at => channel(parseInt(full.slice(at, at + 2), 16) / 255))
  return 0.2126 * r + 0.7152 * g + 0.0722 * b
}
const contrast = (a, b) => (Math.max(light(a), light(b)) + 0.05) / (Math.min(light(a), light(b)) + 0.05)

test('the colours are those of the macOS app in both themes', () => {
  const app = {
    bg: ['#fff', '#181818'], side: ['#f5f5f5', '#202020'], panel: ['#f3f3f3', '#242424'], field: ['#f7f7f7', '#1f1f1f'], selected: ['#e6e6e6', '#313131'], hover: ['#ededed', '#2b2b2b'],
    border: ['#e7e7e7', '#2b2b2b'], rule: ['#e7e7e7', '#2b2b2b'], text: ['#1a1a1a', '#fff'], muted: ['#686868', '#aeaeae'], dim: ['#6b6b6b', '#909090'], nav: ['#353535', '#d4d4d4'],
    action: ['#225fbe', '#2c68c7'], link: ['#225fbe', '#6fa3f2'], ok: ['#137a52', '#36cb72'], green: ['#137a52', '#36cb72'], warn: ['#7a5600', '#f6ba23'], warning: ['#c58a00', '#f6ba23'],
    danger: ['#b42f29', '#ff807b'], 'share-stop': ['#c74545', '#fa605c'], ram: ['#1766c8', '#549fff'], cpu: ['#7749c8', '#b08bff'], gpu: ['#007f78', '#38c8be'], orange: ['#ff9500', '#ff9f0a'],
  }
  for (const name in app) assert.deepEqual(pair(name), app[name], name)
})

test('every ink for words has a contrast of 4.5 on the page, the sidebar and a panel', () => {
  // --rx-warning, --rx-share-stop and the meters colour dots, bars and lines, never words.
  for (const ink of ['text', 'muted', 'dim', 'nav', 'link', 'ok', 'warn', 'danger']) {
    for (const surface of ['bg', 'side', 'panel']) {
      for (const theme of [0, 1]) assert.ok(contrast(pair(ink)[theme], pair(surface)[theme]) >= 4.5, [ink, 'on', surface, theme ? 'dark' : 'light'].join(' '))
    }
  }
  // White words on the main button.
  for (const theme of [0, 1]) assert.ok(contrast('#ffffff', pair('action')[theme]) >= 4.5)
})
