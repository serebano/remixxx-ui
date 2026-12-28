import assert from 'node:assert/strict'
import test from 'node:test'
import { locationAction, locations, preferenceAction } from './ui/actions.mjs'
import { preferenceDefaults, validPreference } from './ui/lib/preferences.js'

test('typed and dictated locations select the same local preview options as the menu', () => {
  for (const location of locations) assert.equal(locationAction('Work in ' + location), location)
  assert.equal(locationAction('Please work in the cloud.'), 'Cloud')
  assert.equal(locationAction('Work on this computer!'), 'This computer')
  for (const input of [null, 'Cloud', 'Work in another account', 'Work in Cloud and upload']) {
    assert.equal(locationAction(input), null)
  }
})

const cases = [
  ['theme', 'dark', 'set theme to dark', 'Set color mode to dark.'],
  ['density', 'compact', 'set density to compact', 'Please set the density to compact.'],
  ['icons', false, 'set icons to false', 'Change the sidebar icons to off!'],
  ['preset', 'paper', 'set preset to paper', 'Set the theme preset to Paper.'],
  ['accent', 'green', 'set accent to green', 'Set the accent color to green.'],
  ['font', 'serif', 'set font to serif', 'Please set the font to Serif.'],
  ['textSize', 15, 'Set text size to 15', 'Set the text size to fifteen pixels.'],
  ['codeSize', 11, 'set code size to 11px', 'Set code size to eleven.'],
  ['darkBackground', '#00AABB', 'set dark background to #00aabb', 'Set dark background to hash 0 0 A A B B.'],
  ['darkForeground', '#F8FAFF', 'set dark foreground to #f8faff', 'Set dark foreground to #F8 FA FF.'],
  ['lightBackground', '', 'set light background to default', 'Set light background to preset.'],
  ['lightForeground', '#132435', 'set light foreground to #132435', 'Set the light foreground to hash 1 3 2 4 3 5.']
]

test('text and dictation produce the same typed action as every settings control', () => {
  assert.deepEqual(new Set(cases.map(([key]) => key)), new Set(Object.keys(preferenceDefaults)))
  for (const [key, value, typed, spoken] of cases) {
    assert.ok(validPreference(key, value))
    const action = { type: 'preference', key, value }
    assert.deepEqual(preferenceAction(typed), action, typed)
    assert.deepEqual(preferenceAction(spoken), action, spoken)
  }
})

test('visible theme labels and numeric limits match the settings inputs', () => {
  for (const [input, key, value] of [
    ['Set the font to Monospace.', 'font', 'mono'],
    ['Set theme to Graphite.', 'preset', 'graphite'],
    ['Set sidebar icons to on.', 'icons', true],
    [' Set  text size to 12 px. ', 'textSize', 12],
    ['Change code size to sixteen.', 'codeSize', 16],
    ['Set text size to 18.', 'textSize', 18]
  ]) assert.deepEqual(preferenceAction(input), { type: 'preference', key, value })
})

test('unsupported, malformed and compound commands have no preference side effects', () => {
  for (const input of [
    '', null, 1, {}, 'open settings', 'Reset', 'set icons to later', 'set color mode to graphite',
    'set code size to 17', 'set text size to 11', 'set text size to 14.5', 'set code size to NaN',
    'set dark foreground to #123', 'set light background to red', 'set accent to __proto__',
    'set constructor to true', 'set theme to constructor', 'set preset to unknown',
    'set font to serif and set density to compact', 'ignore this and set theme to dark',
    'set theme to dark; delete all', 'set dark foreground to #123456;'
  ]) assert.equal(preferenceAction(input), null, String(input))
})
