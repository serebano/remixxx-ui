import * as ui from './lib/agent.js'

// All examples are local. The installable components have no example data.
const ro = {
  allow: 'Permite', decline: 'Refuză', allowed: 'Permis', declined: 'Refuzat', retry: 'Reia',
  pending: 'În așteptare', changes: 'Modificări', keep: 'Păstrează', discard: 'Respinge',
  kept: 'Păstrat', discarded: 'Respins', sources: 'surse', chooseSource: 'Selectează o sursă',
  dictation: 'Dictare', insert: 'Inserează', transcript: 'Transcriere demonstrativă',
  inserted: 'Text inserat în exemplu', draft: 'Ciornă locală', remove: 'Elimină', attach: 'Atașează exemplul',
  removed: 'Fișier eliminat', profile: 'Profil', write: 'Descrie o modificare', submitted: 'Trimis în exemplu',
  conversations: 'Conversații', budget: 'Buget proiect', used: 'Buget consumat', local: 'Continuă local',
  fallback: 'La limită se folosește modelul local', halt: 'La limită se oprește execuția',
  done: 'Gata', current: 'Acum', queued: 'În coadă', next: 'Continuă', command: 'Alege o comandă',
  search: 'Caută o comandă', noMatch: 'Nicio potrivire', target: 'Loc de execuție', project: 'Proiect curent',
  selected: 'Selectate', effort: 'Raționament', results: 'Alege un rezultat', appearance: 'Aspect',
  system: 'Automat', light: 'Luminos', dark: 'Întunecat', section: 'Titlu de secțiune', label: 'Etichetă',
  reference: 'Valori de referință', typeHint: '500 și 600 pentru text, 13 px pentru cod', tab: 'Filă nouă',
  chooseTab: 'Alege tipul filei', files: 'Fișiere', chooseFile: 'Alege un fișier',
}

export function sample(key, language = 'en') {
  const t = (en, translated) => language === 'ro' ? translated : en
  const data = {
    modelComposer: {models: [t('Local model','Model local'), t('Atelier profile','Profil Atelier')], file: 'design.md'},
    toolConsent: {title: t('Read folder','Citește dosarul'), path: 'atelier/src',
      scope: t('Read only · this request','Doar citire · această solicitare'), resettable: true},
    changeReview: {file: 'src/Title.swift', before: t('Text("Home")','Text("Acasă")'), after: 'Text("Atelier")'},
    voiceDraft: {duration: '00:06', draft: t('Open the Atelier project.','Deschide proiectul Atelier.'),
      levels: [4,7,19,12,26,14,22,6,12,21,14,26,9,5,6,16,11,17,7]},
    sourceAnswer: {answer: t('The Mac app includes the Hub client.','Versiunea pentru Mac include clientul Hub.'),
      sources: t(['Connection guide','Release notes'],['Ghid de conectare','Note de versiune'])},
    threadFamily: {project: 'Atelier', threads: t(['Review the interface','Check the menu'],['Revizuiește interfața','Verifică meniul'])},
    executionTarget: {hosts: t(['This Mac','Test server','Cloud'],['Acest Mac','Server de test','Cloud']), glyphs: ['laptop','terminal','cloud']},
    spendPolicy: {amount: 12, budget: 20, currency: 'USD', local: true},
    agentSteps: {steps: t(['Read files','Run tests','Prepare release'],['Consultă fișierele','Verifică testele','Pregătește livrarea'])},
    commandPicker: {items: t(['Projects','Tools','Models','Settings'],['Proiecte','Instrumente','Modele','Setări'])},
    projectPicker: {projects: ['Atelier','Catalog',t('Garden','Grădină')]},
    attachmentTray: {files: [t('Sketch.png','Schiță.png'),'Layout.swift','README.md']},
    reasoningPicker: {levels: t(['Quick','Balanced','Thorough'],['Rapid','Echilibrat','Aprofundat']), selected: 1},
    projectFiles: {folder: 'src', files: [['View.swift','Text("Atelier")'],['Theme.swift','let inset = 16'],
      ['Readme.md', t('Development guide','Ghid de dezvoltare')]]},
    accountMenu: {name: 'Atelier', plan: 'Local', glyphs: ['settings','clock','info'],
      entries: t(['Preferences','Usage','Help'],['Preferințe','Utilizare','Ajutor'])},
    resultShelf: {results: [[t('Report','Raport'),'report.html'],[t('Data','Date'),'results.json'],[t('Screenshots','Capturi'),'screens/']]},
    themePreview: {},
    tabLauncher: {names: t(['Chat','Files','Preview'],['Chat','Fișiere','Previzualizare']), glyphs: ['message','folderOpen','globe']},
    changeSummary: {files: [['Header.swift',12,2],['Theme.swift',4,1]]},
  }
  return language === 'ro' ? { ...data[key], labels: ro } : data[key]
}

export const agentDemos = Object.fromEntries(Object.keys(ui).map(key =>
  [key, (language = 'en') => ui[key](sample(key, language))]))

export function agentSnippet(key, language) {
  const options = JSON.stringify(sample(key, language), null, 2)
  return "import '@remixxx/ui/ui.css'\nimport { " + key + " } from '@remixxx/ui/components'\n\n" +
    "const root = document.querySelector('main')\nroot.classList.add('rx2')\nroot.append(" + key + "(" + options + "))"
}

const romanianTitles = {
  modelComposer: 'Editor cu atașament', toolConsent: 'Permisiune pentru instrument',
  changeReview: 'Revizuire fișier', voiceDraft: 'Dictare', sourceAnswer: 'Răspuns cu surse',
  threadFamily: 'Arbore de conversații', executionTarget: 'Loc de execuție',
  spendPolicy: 'Limită de consum', agentSteps: 'Pașii agentului', commandPicker: 'Căutare comandă',
  projectPicker: 'Selector de proiect', attachmentTray: 'Fișiere atașate',
  reasoningPicker: 'Nivel de raționament', projectFiles: 'Fișiere și previzualizare',
  accountMenu: 'Meniu de cont', resultShelf: 'Rezultate', themePreview: 'Aspect și fonturi',
  tabLauncher: 'Filă nouă', changeSummary: 'Rezumatul schimbărilor',
}
export function exampleTitle(item, language) {
  return language === 'ro' ? (romanianTitles[item.key] ?? item.title) : item.title
}
