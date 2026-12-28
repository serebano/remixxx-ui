import { preferenceDefaults, validPreference } from './lib/preferences.js'

/** @typedef {'This computer' | 'Cloud'} Location */
/** @type {readonly Location[]} */
export const locations = Object.freeze(['This computer', 'Cloud'])

/**
 * Resolve a preview location from a typed command or a dictation transcript.
 * @param {unknown} text
 * @returns {Location | null}
 */
export function locationAction(text) {
  if (typeof text !== 'string') return null
  const command = text.trim().toLowerCase().replace(/\s+/g, ' ').replace(/[.!?]+$/, '')
  const target = /^(?:please )?work (?:in|on) (?:the )?(.+)$/.exec(command)?.[1]
  return locations.find(name => name.toLowerCase() === target) ?? null
}

// Keep command names in sync with the typed settings keys. Include the labels
// displayed by the preferences view for inputs whose labels differ from the key.
/** @typedef {import('./lib/preferences.js').PreferenceValues} Values */
const keys = /** @type {(keyof Values)[]} */ (Object.keys(preferenceDefaults))
const names = new Map(keys.map(key => [
  key.replace(/[A-Z]/g, letter => ' ' + letter.toLowerCase()), key
]))
names.set('color mode', 'theme')
names.set('theme preset', 'preset')
names.set('sidebar icons', 'icons')
names.set('accent color', 'accent')
names.set('font size', 'textSize')

const numbers = new Map(['eleven', 'twelve', 'thirteen', 'fourteen', 'fifteen', 'sixteen', 'seventeen', 'eighteen']
  .map((word, index) => [word, index + 11]))

/**
 * Resolve one local preference from a typed command or a dictation transcript.
 * @param {unknown} text
 * @returns {{type: 'preference', key: keyof Values, value: Values[keyof Values]} | null}
 */
export function preferenceAction(text) {
  if (typeof text !== 'string') return null
  const command = text.trim().toLowerCase().replace(/\s+/g, ' ').replace(/[.!?]+$/, '')
  const match = /^(?:please )?(?:set|change) (?:the )?([a-z ]+) to (.+)$/.exec(command)
  if (!match) return null
  let key = names.get(match[1])
  if (!key) return null
  /** @type {string | boolean | number} */
  let value = match[2]
  if (key === 'textSize' || key === 'codeSize') {
    const size = value.replace(/ ?(?:px|pixels?)$/, '')
    value = numbers.get(size) ?? (/^\d{2}$/.test(size) ? Number(size) : NaN)
  } else if (key === 'icons') {
    if (['on', 'true', 'enabled'].includes(value)) value = true
    else if (['off', 'false', 'disabled'].includes(value)) value = false
  } else if (key.endsWith('Background') || key.endsWith('Foreground')) {
    if (['default', 'preset'].includes(value)) value = ''
    else if (/^(?:#|hash )(?: ?[a-f0-9]){6}$/.test(value)) {
      value = value.replace(/^hash /, '#').replaceAll(' ', '').toUpperCase()
    }
  } else if (key === 'font' && value === 'monospace') value = 'mono'
  else if (match[1] === 'theme' && validPreference('preset', value)) key = 'preset'

  return validPreference(key, value) ? { type: 'preference', key, value } : null
}
