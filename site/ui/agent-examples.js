import * as ui from './lib/agent.js'

// All examples are local. The installable components have no example data.
// The languages of the examples, in the order of the switch, and the words of the components in each one that is
// not English. To add a language: name it here, give its `labels` and titles, and its texts in the second argument of t().
export const languages = [{ label: 'EN', value: 'en' }]
const labels = {}
const titles = {}

export function sample(key, language = 'en') {
  // The text in the language asked for, or the English one: t('Report', { de: 'Bericht' }).
  const t = (en, other) => other?.[language] ?? en
  const data = {
    modelComposer: {models: [t('Local model'), t('Atelier profile')], file: 'design.md'},
    toolConsent: {title: t('Read folder'), path: 'atelier/src',
      scope: t('Read only · this request'), resettable: true},
    changeReview: {file: 'src/Title.swift', before: t('Text("Home")'), after: 'Text("Atelier")'},
    voiceDraft: {duration: '00:06', draft: t('Open the Atelier project.'),
      levels: [4,7,19,12,26,14,22,6,12,21,14,26,9,5,6,16,11,17,7]},
    sourceAnswer: {answer: t('The Mac app includes the Hub client.'),
      sources: t(['Connection guide','Release notes'])},
    threadFamily: {project: 'Atelier', threads: t(['Review the interface','Check the menu'])},
    executionTarget: {hosts: t(['This Mac','Test server','Cloud']), glyphs: ['laptop','terminal','cloud']},
    spendPolicy: {amount: 12, budget: 20, currency: 'USD', local: true},
    agentSteps: {steps: t(['Read files','Run tests','Prepare release'])},
    commandPicker: {items: t(['Projects','Tools','Models','Settings'])},
    projectPicker: {projects: ['Atelier','Catalog',t('Garden')]},
    attachmentTray: {files: [t('Sketch.png'),'Layout.swift','README.md']},
    reasoningPicker: {levels: t(['Quick','Balanced','Thorough']), selected: 1},
    projectFiles: {folder: 'src', files: [['View.swift','Text("Atelier")'],['Theme.swift','let inset = 16'],
      ['Readme.md', t('Development guide')]]},
    accountMenu: {name: 'Atelier', plan: 'Local', glyphs: ['settings','clock','info'],
      entries: t(['Preferences','Usage','Help'])},
    resultShelf: {results: [[t('Report'),'report.html'],[t('Data'),'results.json'],[t('Screenshots'),'screens/']]},
    themePreview: {},
    tabLauncher: {names: t(['Chat','Files','Preview']), glyphs: ['message','folderOpen','globe']},
    changeSummary: {files: [['Header.swift',12,2],['Theme.swift',4,1]]},
  }
  return labels[language] ? { ...data[key], labels: labels[language] } : data[key]
}

export const agentDemos = Object.fromEntries(Object.keys(ui).map(key =>
  [key, (language = 'en') => ui[key](sample(key, language))]))

export function agentSnippet(key, language) {
  const options = JSON.stringify(sample(key, language), null, 2)
  return "import '@remixxx/ui/ui.css'\nimport { " + key + " } from '@remixxx/ui/components'\n\n" +
    "const root = document.querySelector('main')\nroot.classList.add('rx2')\nroot.append(" + key + "(" + options + "))"
}

export function exampleTitle(item, language) {
  return titles[language]?.[item.key] ?? item.title
}
