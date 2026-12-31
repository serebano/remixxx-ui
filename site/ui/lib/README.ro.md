# @remixxx/ui · documentație în română

`@remixxx/ui` este o bibliotecă pentru browser, cu funcții care creează elemente DOM și componente React, cu temă deschisă și temă întunecată. README-ul în engleză este documentația de referință. Numele de funcții, componente, opțiuni, fișiere CSS și tokenuri rămân în engleză.

## Instalare și primul exemplu

Biblioteca folosește elemente DOM native, module ES, declarații TypeScript și fonturile sistemului. Intrările DOM nu au dependențe la rulare, telemetrie, conturi sau clienți de rețea. Numai intrările React cer React 19.

Rulează `npm pack ./site/ui/lib` în rădăcina depozitului sau descarcă arhiva corespunzătoare din exploratorul de componente. Instalează în proiectul tău fișierul rezultat.

```sh
npm install ./remixxx-ui-2.92.0.tgz
```

Importă foaia de stil o singură dată. Pune fiecare ecran într-un element cu clasa `rx2`. Apoi importă după nume ceea ce folosești.

```js
import '@remixxx/ui/ui.css'
import { button } from '@remixxx/ui'
```

Fără un bundler, extrage folderul pachetului ca `lib` lângă pagina ta și servește-l prin HTTP. Leagă `./lib/ui.css` și importă din `./lib/index.js` sau din fișierul altei intrări, de exemplu `./lib/dialog.js`.

### Cea mai mică pagină

În forma DOM, fără pas de build:

```html
<!doctype html>
<link rel="stylesheet" href="./lib/ui.css">
<main class="rx2"></main>
<script type="module">
  import { button } from './lib/index.js'

  document.querySelector('main').append(
    button('Continue', { tone: 'primary', onPress: () => console.log('Continue') }))
</script>
```

În React 19:

```tsx
import '@remixxx/ui/ui.css'
import { Button } from '@remixxx/ui/react'

export default function App() {
  return <main className="rx2">
    <Button tone="primary" onClick={() => console.log('Continue')}>Continue</Button>
  </main>
}
```

Fiecare funcție DOM de creare întoarce un element nou. Aplicația gazdă deține starea, datele, permisiunile și stocarea. Callback-urile raportează ce a făcut utilizatorul.

## Pagini

<a id="playground"></a>
### Teren de probă (`playground`)

Pagina arată mai multe componente folosite împreună.

Componente: `Composer`, `Message`, `Panel`, `Setting`, `Switch`, `Select`

<a id="examples"></a>
### Exemple de componente (`examples`)

Pagina arată exemple de componente.

<a id="typography"></a>
### Tipografie (`typography`)

Pagina de fundamente despre tipografie.

<a id="colors"></a>
### Culori (`colors`)

Pagina de fundamente despre culori.

<a id="spacing"></a>
### Spațiere și raze (`spacing`)

Pagina de fundamente despre spațiere și razele colțurilor.

<a id="icons"></a>
### Pictograme (`icons`)

Pagina arată pictogramele bibliotecii.

Componente: `Icon`

- **Marcă de brand** (`brand-mark`, intrarea `@remixxx/ui/brand-mark`): Folosește `brandMark` pentru un logo netăiat pe un pătrat fix. Încearcă un alt fundal sau elimină imaginea ca să vezi varianta de rezervă. Din versiunea 2.77.0.
- **Semne în două culori** (`duo-icon`, intrarea `@remixxx/ui/duo-icon`): Folosește `duoIcon` pentru semnele la care a doua culoare le dă sensul: barele roșie și verde ale unui diff împărțit, punctul de pe bara laterală și punctul de pe radieră. `icon` desenează toate celelalte semne în culoarea textului. Din versiunea 2.7.0.

<a id="buttons"></a>
### Butoane (`buttons`)

Pagina arată butoanele, butoanele cu pictogramă și controalele segmentate.

Componente: `Button`, `IconButton`, `Segmented`

- **Bară segmentată** (`segment-bar`, intrarea `@remixxx/ui/segment-bar`): Folosește `segmentBar` pentru o alegere între pictograme sau între cuvinte însoțite de un semn și un număr: fiecare segment își rostește valoarea. `segmented`, de mai jos, este forma simplă, cu cuvinte. Din versiunea 2.19.0.

<a id="forms"></a>
### Controale de formular (`forms`)

Pagina arată câmpuri, liste de selecție, comutatoare, căsuțe de bifat și rânduri de setări.

Componente: `Field`, `Select`, `Switch`, `Checkbox`, `Setting`, `SettingsPage`, `SettingsSection`, `ModePicker`, `ColorWell`

Aici apare și `sort-list`, descris la pagina `collections`.

- **Câmp de formular** (`form-field`, intrarea `@remixxx/ui/form-field`): Folosește `formField` pentru un câmp de introducere cu eticheta, indicația și eroarea lui. `field`, de mai jos, este câmpul simplu. Din versiunea 2.7.0.
- **Rezultat sub un câmp** (`field-result`, intrarea `@remixxx/ui/form-field`): Folosește `result` din `formField` și din `settingsRow` pentru ce a dat o verificare a valorii: reușită, eșuată sau în lucru, în locul indicației și citit împreună cu controlul. `error` este pentru o valoare care nu este validă; `settingsOutput` arată ce a întors o comandă. Din versiunea 2.28.0.
- **Selector de nuanțe** (`shade-picker`, intrarea `@remixxx/ui/shade-picker`): Folosește `shadePicker` pentru orice culoare, dintr-o suprafață și o bară de nuanțe, de obicei într-un popover. `colorPicker` este pentru câteva culori fixe sau pentru selectorul de culori al sistemului. Din versiunea 2.71.0.
- **Selector de simboluri** (`symbol-picker`, intrarea `@remixxx/ui/symbol-picker`): Folosește `symbolPicker` pentru a alege semnul unui lucru: o pictogramă sau un emoji, cu o căutare și un rând de culori. `colorPicker` este doar pentru o culoare, `cardGrid` pentru o alegere după imagine. Din versiunea 2.29.0.
- **Pagină de setări** (`settings`, intrarea `@remixxx/ui/settings`): Folosește `settingsPage`, `settingsSection` și `settingsRow` din această intrare când o pagină are nevoie de butoane în antet, de file, de pictograme sau de avertismente. Formularele din intrarea principală primesc un titlu, o propoziție și elemente copil. Din versiunea 2.8.0.
- **Introducere în setări** (`settings-intro`, intrarea `@remixxx/ui/settings`): Folosește `settingsIntro` la începutul unei pagini despre o singură funcție: ce face și butonul care o pornește, lângă o imagine. Pentru un mesaj scurt folosește `callout`. Din versiunea 2.33.0.
- **Setări lângă o imagine** (`settings-split`, intrarea `@remixxx/ui/settings`): Folosește `settingsSplit` când o imagine arată ce fac rândurile sau tabelul simplu de lângă ea. Pentru o alegere între imagini folosește `cardGrid`. Din versiunea 2.32.0.
- **Grup de setări** (`settings-group`, intrarea `@remixxx/ui/settings`): Folosește `settingsGroup` pentru rândurile unei pagini de setări care se deschid sub un titlu, cum sunt zilele unui istoric. `disclosure` este un singur text închis, în orice loc. Din versiunea 2.18.0.
- **Rezultat în setări** (`settings-output`, intrarea `@remixxx/ui/settings`): Folosește `settingsOutput` imediat după un rând de setări, pentru ce a întors verificarea sau comanda lui. `logBlock` este pentru un jurnal care crește, `codeBlock` pentru cod într-un text. Din versiunea 2.18.0.
- **Spațiul și ce îl ocupă** (`settings-usage`, intrarea `@remixxx/ui/settings`): Folosește `settingsUsage` cu `details` pentru o cantitate și din ce este alcătuită, `small` pentru partea unei secțiuni care are rândurile ei, rândurile `apart` pentru lucruri din care se alege și `widest` pe un buton care își schimbă cuvintele. Din versiunea 2.75.0.
- **Al doilea control al unui rând de setări** (`settings-below`, intrarea `@remixxx/ui/settings`): Folosește `controlBelow` din `settingsRow` pentru încă un control care ține de primul, cum ar fi numele fișierului sub o listă derulantă de depozite de date: stă sub el și are un nume rostit. `lines` este pentru mai multe linii de același fel. Din versiunea 2.28.0.
- **Interval de date** (`date-range`, intrarea `@remixxx/ui/date-range`): Folosește `dateRange` pentru o perioadă cu o primă și o ultimă zi, presetări și limite. `datePicker` din intrarea `components` alege o singură zi. Din versiunea 2.24.0.
- **Selector de oră** (`time-picker`, intrarea `@remixxx/ui/time-picker`): Folosește `timePicker` pentru o oră din zi care se tastează sau se ia dintr-o listă. `timeField` din intrarea `components` este câmpul browserului, cu pași de cinci minute. Din versiunea 2.70.0.
- **Glisor** (`slider`, intrarea `@remixxx/ui/slider`): Folosește `slider` pentru un singur număr pe o pistă, cu valoarea lui în cuvinte. `look: 'steps'` este pista lată pentru câteva niveluri. `rangeField` este câmpul simplu mai vechi, `numberField` un număr de tastat. Din versiunea 2.69.0.
- **Glisor de interval** (`range-slider`, intrarea `@remixxx/ui/range-slider`): Folosește `rangeSlider` pentru un număr minim și unul maxim pe aceeași pistă, fiecare cursor având propriul nume. Pentru două date folosește `dateRange`. Din versiunea 2.69.0.
- **Zonă pentru fișiere** (`file-drop`, intrarea `@remixxx/ui/file-drop`): Folosește acest `fileDrop` unde aplicația gazdă decide ce se întâmplă cu un fișier și nimic din el nu are voie să apară, de exemplu la o cheie. `fileDrop` din intrarea `components` listează fișierele alese. Din versiunea 2.69.0.

<a id="navigation"></a>
### Navigare (`navigation`)

Pagina arată bara laterală, rândurile de navigare, barele de instrumente și structura ferestrei.

Componente: `Sidebar`, `NavRow`, `NavItem`, `NavList`, `NavSection`, `NavGroup`, `NavScroll`, `NavEmpty`, `NavMore`, `ProgressButton`, `ProfileHead`, `SearchField`, `Avatar`, `Dot`, `Spacer`, `Cluster`, `Stack`, `AppWindow`, `Toolbar`, `ControlBar`, `WindowBody`

- **Buton de căutare** (`search-button`, intrarea `@remixxx/ui/search-button`): Folosește `searchButton` în bara unei ferestre pentru a deschide o căutare care are propriul câmp, cum este `spotlight`. `search` și `searchPicker` sunt câmpuri în care se scrie pe loc. Din versiunea 2.86.0.
- **Selector cu căutare** (`search-picker`, intrarea `@remixxx/ui/search-picker`): Folosește `searchPicker` într-un pop-up pentru a alege între mai multe lucruri decât poate ține o listă: filtrează pe măsură ce scrii și păstrează comenzile sub rânduri. `select` și `workspacePicker` sunt pentru o listă scurtă și fixă. Din versiunea 2.15.0.

<a id="panels"></a>
### Panouri și ferestre de dialog (`panels`)

Pagina arată panouri, ferestre de dialog și secțiuni care se deschid.

Componente: `Panel`, `Dialog`, `Disclosure`, `Setting`

Aici apare și `card-grid`, descris la pagina `collections`.

- **Dialog cu subsol** (`dialog`, intrarea `@remixxx/ui/dialog`): Folosește acest dialog pentru un subsol, o stare de ocupat sau un sertar. `dialog(title, ...children)`, de mai jos, rămâne pentru un titlu cu conținut. Din versiunea 2.7.0.
- **Confirmare** (`confirm`, intrarea `@remixxx/ui/confirm`): Folosește `confirm` pentru a întreba într-un dialog înaintea unei acțiuni. `typedConfirmation` este un formular în interiorul paginii și nu ține cont de literele mari sau mici. Din versiunea 2.7.0.
- **Vizualizator** (`viewer`, intrarea `@remixxx/ui/viewer`): Folosește `viewer` pentru o imagine sau un tabel lat deasupra paginii, cu zoom dacă aplicația gazdă îl dorește. Un dialog este pentru text și câmpuri. Din versiunea 2.7.0.

<a id="menus"></a>
### Meniuri (`menus`)

Pagina arată meniurile.

Componente: `Menu`

- **Meniu** (`menu`, intrarea `@remixxx/ui/menu`): Folosește acest meniu pentru grupuri, bife, scurtături, submeniuri, un câmp de căutare și un meniu la poziția cursorului. `menu(trigger, items)`, de mai jos, rămâne pentru o listă scurtă pe propriul buton. Din versiunea 2.15.0.

<a id="feedback"></a>
### Feedback (`feedback`)

Pagina arată etichete de stare și notificări.

Componente: `Badge`, `Notice`

- **Notificări toast** (`toast`, intrarea `@remixxx/ui/toast`): Folosește `toast` pentru mesaje care se actualizează, se stivuiesc și rămân deasupra dialogurilor. `notice`, de mai jos, este o linie în interiorul paginii. Din versiunea 2.7.0.
- **Indiciu (tooltip)** (`tooltip`, intrarea `@remixxx/ui/tooltip`): Folosește acest tooltip pentru a descrie un control fără să îl învelești. `tooltip(trigger, text)` din intrarea `components` își învelește declanșatorul. Din versiunea 2.7.0.
- **Bloc de stare** (`status-block`, intrarea `@remixxx/ui/status-block`): Folosește `statusBlock` pentru a spune ce s-a întâmplat, ce este încă în regulă și ce urmează. `notice`, de mai jos, este o singură linie. Din versiunea 2.7.0.
- **Indicator de așteptare** (`spinner`, intrarea `@remixxx/ui/spinner`): Folosește `spinner` unde așteptarea este scurtă și durata ei nu se cunoaște. Are întotdeauna un nume rostit. Din versiunea 2.7.0.
- **Cod de verificare** (`code-check`, intrarea `@remixxx/ui/code-check`): Folosește `codeCheck` pentru cele câteva caractere pe care o persoană le compară pe două dispozitive înainte de a permite o cerere: mari, selectate ca un singur cuvânt și rostite unul câte unul. `oneTimeCode` este câmpul în care se tastează un cod. Din versiunea 2.28.0.
- **Linie de comandă** (`command-line`, intrarea `@remixxx/ui/command-line`): Folosește `commandLine` pentru o singură comandă sau valoare scurtă pe care o persoană o copiază, într-un rând de formular. `logBlock` este pentru o ieșire de multe linii, `codeBlock` pentru cod de citit. Din versiunea 2.83.0.
- **Card cu o constatare** (`insight-card`, intrarea `@remixxx/ui/insight-card`): Folosește `insightCard` pentru singura constatare a unei pagini care merită o imagine și un singur buton. `callout` și `notice` sunt pentru un mesaj în fluxul unei pagini. Din versiunea 2.89.0.

<a id="chat"></a>
### Mesaje (`chat`)

Pagina arată mesaje de conversație.

Componente: `Message`

Aici apare și `avatar`, descris la pagina `collections`.

- **Fir de conversație** (`thread`, intrarea `@remixxx/ui/thread`): Folosește `thread` pentru o conversație care sosește în flux (streaming): desenează doar ce s-a schimbat și își păstrează poziția. `message`, de mai jos, este o singură bulă. Din versiunea 2.7.0.
- **Conversație între oameni** (`profile-head`, intrarea `@remixxx/ui/profile-head`): Folosește `thread` cu `look: 'messages'` pentru o conversație între oameni: bule de ambele părți, ora între ele, butoane lângă o bulă. `profileHead` este imaginea și numele de deasupra ei, iar un meniu cu `layout: 'bar'` sunt reacțiile. `avatar` este un disc mic cu inițiale. Din versiunea 2.29.0.
- **Card de resursă** (`resource-card`, intrarea `@remixxx/ui/resource-card`): Folosește `resourceCard` pentru un singur rezultat de deschis: un fișier, un site, o pagină a browserului. Pentru mai multe lucruri din care se alege folosește `cardGrid`. Din versiunea 2.16.0.

<a id="composer"></a>
### Câmpul de compunere (`composer`)

Pagina arată câmpul în care se scrie un mesaj și elementele din jurul lui.

Componente: `Composer`, `Greeting`, `Callout`, `ComposerDock`

- **Etichete ale câmpului de mesaj** (`prompt-chips`, intrarea `@remixxx/ui/prompt-chips`): Folosește `promptChips` pentru ce însoțește următorul mesaj, cum ar fi o notă pe o pagină sau o eroare: o etichetă de apăsat, cu propriul ei buton de închidere, înaintea textului din `composer` sau `promptBox`. `tokenInput` este un câmp cu etichete tastate. Din versiunea 2.25.0.

<a id="code"></a>
### Cod și diferențe (`code`)

Pagina arată blocuri de cod.

Componente: `CodeBlock`

<a id="workspace-kit"></a>
### Controale pentru spațiul de lucru (`workspace-kit`)

Pagina arată controale pentru un spațiu de lucru: caseta de cereri, preferințele, căutarea de comenzi și separatorul de panouri.

Componente: `PromptBox`, `Preferences`, `Spotlight`, `Splitter`

- **Grup de panouri** (`pane-group`, intrarea `@remixxx/ui/pane-group`): Folosește `paneGroup` pentru o aranjare de mai multe panouri pe care aplicația gazdă o salvează. `splitter`, de mai jos, este un singur mâner pentru o singură dimensiune. Din versiunea 2.7.0.
- **Patru panouri** (`four-panes`, intrarea `@remixxx/ui/pane-group`): Redimensionează cele patru panouri sau încearcă o lățime presetată. Sub 700 px un singur panou ține toate cele patru file. Trage o filă sau apasă Option și o tastă săgeată ca să o reordonezi. Auto folosește lățimea disponibilă. Din versiunea 2.77.0.
- **Arbore de fișiere** (`tree`, intrarea `@remixxx/ui/tree`): Folosește `tree` pentru fișiere în foldere: încarcă un folder când este deschis, marchează fișierele modificate și ține folderele deschise la vedere. `treeView` este un arbore mic, care este acolo de la început. Din versiunea 2.12.0.
- **Diferențe între fișiere** (`diff`, intrarea `@remixxx/ui/diff`): Folosește `diff` pentru fișierele modificate ale unui proiect, pe o coloană sau unul lângă altul. Poate încărca liniile neschimbate dintre modificări, poate ține un fișier pliat împreună cu un motiv și poate trece de la o modificare la alta. Un diff din interiorul unei conversații face parte din fir. Din versiunea 2.12.0.
- **Editor de cod** (`code-editor`, intrarea `@remixxx/ui/code-editor`): Folosește `codeEditor` pentru a modifica un fișier text. Pentru a citi unul folosește `codeView`, care împarte liniile lungi pe mai multe rânduri. Un câmp cu zonă de text este pentru o notă sau un mesaj. Din versiunea 2.21.0.
- **Vizualizare de cod** (`code-view`, intrarea `@remixxx/ui/code-view`): Citește un fișier cu numere de linie. Folosește `revealLine` pentru a arăta o linie și `onManualScroll` pentru a opri urmărirea când cititorul derulează. Din versiunea 2.12.0.
- **Terminal** (`terminal`, intrarea `@remixxx/ui/terminal`): Folosește `terminal` pentru un proces pe care îl rulează aplicația gazdă: desenează ieșirea cu culorile ei și programele pe tot ecranul și raportează tastele. `logList` este pentru linii pe care un program le-a scris anterior. Din versiunea 2.20.0.
- **Vizualizare Markdown** (`markdown-view`, intrarea `@remixxx/ui/markdown-view`): Folosește `markdownView` pentru a citi un fișier Markdown ca pe o pagină. Într-o conversație, firul desenează singur Markdown. Din versiunea 2.13.0.
- **Bară de file** (`tab-strip`, intrarea `@remixxx/ui/tab-strip`): Trage o filă necitită ca să o reordonezi fără să o deschizi. Escape anulează mutarea și păstrează ciorna curentă. Folosește `tabStrip` din intrarea `components` pentru un set fix. Din versiunea 2.7.0.
- **Cadru de previzualizare, repere și card ancorat** (`preview`, intrarea `@remixxx/ui/preview`): Folosește `previewFrame` pentru o pagină care rulează, la una dintre lățimile ei, scalată la spațiul disponibil, cu repere numerotate și un card deasupra ei. `viewer` arată o imagine deasupra paginii. Din versiunea 2.19.0.
- **Pagina unei file noi** (`tab-launcher`, intrarea `@remixxx/ui/components`): Folosește `tabLauncher` cu `page` pentru întreaga pagină a unei file noi: un câmp de căutare, o dală pentru fiecare tip și rezultatele în locul lor. Fără `page` este o listă scurtă de rânduri. Din versiunea 2.17.0.

<a id="monitoring"></a>
### Monitorizare (`monitoring`)

Pagina arată stări, cifre, grafice mici și bare de progres.

Componente: `StatusPill`, `StatTile`, `Sparkline`, `MeterBar`, `StackedMeter`, `ProgressBar`, `ProgressRow`

Aici apar și `settings-usage` și `date-range`, descrise la pagina `forms`.

- **Progres cu Stop** (`progress`, intrarea `@remixxx/ui/progress`): Folosește `progress` pentru o sarcină cu cantități, timp rămas și Stop. `progressBar`, de mai jos, este bara simplă. Din versiunea 2.7.0.
- **Bandă de stare** (`status-strip`, intrarea `@remixxx/ui/status-strip`): Folosește `statusStrip` pentru linia de la marginea de jos a unei ferestre care spune în ce stare sunt părțile ei. `statusPill` este o singură stare în interiorul unei pagini, `statTile` o cifră. Din versiunea 2.84.0.
- **Subsol de calculator** (`machine-footer`, intrarea `@remixxx/ui/machine-footer`): Folosește `machineFooter` la baza unei bare laterale pentru Mac-ul pe care rulează aplicația: starea lui, indicatoarele lui și cât din el este partajat. `meterBar` și `slider` sunt părțile simple. Din versiunea 2.87.0.
- **Dale de indicatori** (`metric-tiles`, intrarea `@remixxx/ui/metric-tiles`): Folosește `metricTiles` pentru cele câteva cifre ale unei pagini când una dintre ele este aleasă și un grafic de sub ele o arată. `statTile` este o cifră care doar se citește. Din versiunea 2.88.0.
- **Flux de rute** (`route-flow`, intrarea `@remixxx/ui/route-flow`): Folosește `routeFlow` pentru a arăta unde ajunge munca unei surse, cu un rând care deschide fiecare rută. `funnel` compară pași în ordine, `barList` compară ponderi. Din versiunea 2.90.0.
- **Aranjare pentru statistici** (`stat-layout`, intrarea `@remixxx/ui`): Grupează patru sau opt valori `StatTile` într-o grilă care se adaptează la lățime. Compară citiri demonstrative, lipsa activității și lipsa datelor în rezumatele Model → Engine → Macs. Din versiunea 2.81.0.
- **Cronologie** (`timeline`, intrarea `@remixxx/ui/timeline`): Folosește `Timeline` pentru a compara intervale independente și evenimente punctuale pe aceeași scară. Încearcă datele demonstrative suprapuse la diferite lățimi sau treci la o listă goală. Din versiunea 2.79.0.
- **Listă cu bare și hartă de intensitate** (`bar-list`, intrarea `@remixxx/ui/components`): Folosește `BarList` pentru cantități ale unor lucruri cu nume, cea mai mare prima, și `Heatmap` pentru două direcții deodată, de exemplu zile și ore. `chart()` le desenează pe amândouă cu un titlu. `meterBar` este o singură cantitate dintr-un întreg. Din versiunea 2.60.0.
- **Pâlnie și histogramă** (`funnel`, intrarea `@remixxx/ui/components`): Folosește `Funnel` pentru pași care se succed și pierd câte ceva pe parcurs și `Histogram` pentru câte valori cad în fiecare interval al unui număr. `BarList` este pentru cantități care nu se succed. Din versiunea 2.60.0.

<a id="collections"></a>
### Tabele și navigare (`collections`)

Pagina arată tabele de date, file, firimituri de navigare și selectorul de spațiu de lucru.

Componente: `DataTable`, `PageTabs`, `TabStrip`, `Breadcrumbs`, `WorkspacePicker`, `AvatarButton`, `Keycap`

Aici apar și `symbol-picker`, descris la pagina `forms`, și `resource-card`, descris la pagina `chat`.

- **Listă virtuală** (`virtual-list`, intrarea `@remixxx/ui/virtual-list`): Folosește `virtualList` pentru liste lungi sau care cresc: există doar rândurile vizibile. `dataTable`, de mai jos, construiește fiecare rând, ceea ce se potrivește tabelelor scurte. Din versiunea 2.7.0.
- **Listă de ordonat** (`sort-list`, intrarea `@remixxx/ui/sort-list`): Folosește `sortList` acolo unde utilizatorul alege ce rânduri apar și în ce ordine, cum sunt rândurile unei bare laterale. `taskList` este o listă de lucruri de făcut. Din versiunea 2.11.0.
- **Grilă de carduri** (`card-grid`, intrarea `@remixxx/ui/card-grid`): Folosește `cardGrid` acolo unde utilizatorul alege după o imagine: șabloane, modele, teme. Pentru nume fără imagine folosește o listă sau un `select`. Din versiunea 2.11.0.
- **Pagină și listă de elemente** (`page`, intrarea `@remixxx/ui/page`): Folosește `page` pentru o pagină a unei aplicații, cu titlul, instrumentele și filele ei, și `itemList` pentru lucrurile de pe ea. `settingsPage` este o coloană îngustă de setări, `dataTable`, de mai jos, un tabel simplu. Din versiunea 2.16.0.
- **Subsol de listă** (`list-foot`, intrarea `@remixxx/ui/list-foot`): Folosește `listFoot` sub o listă care arată o parte din ce există: numărul, apoi „Show more”. `pagination` desenează în schimb numere de pagină. Din versiunea 2.16.0.
- **Listă pe coloane** (`column-list`, intrarea `@remixxx/ui/column-list`): Folosește `columnList` pentru lucruri cu mai multe valori fiecare, ale căror rânduri se deschid, se pliază, conțin butoane sau pot fi alese, și `virtualColumnList` pentru mii de astfel de lucruri. `dataTable`, de mai jos, arată și sortează valori simple. Din versiunea 2.16.0.
- **Director** (`directory`, intrarea `@remixxx/ui/directory`): Folosește `directoryPage`, `directorySection` și `directoryList` pentru lucruri de răsfoit și deschis după nume: pluginuri, abilități, șabloane. `cardGrid` este pentru o alegere după imagine. Din versiunea 2.15.0.
- **Birou de revizuire** (`review`, intrarea `@remixxx/ui/review`): Folosește `reviewDesk` acolo unde elemente în așteptare sunt aprobate sau respinse unul câte unul sau mai multe deodată, cu motive și cu Undo. `itemList`, de mai sus, doar listează lucruri, `columnList` le dă coloane. Din versiunea 2.67.0.
- **Avatar** (`avatar`, intrarea `@remixxx/ui/avatar`): Folosește acest avatar pentru o persoană sau un lucru, în orice dimensiune: o imagine sau inițiale pe o culoare care rămâne asociată cheii sale. `avatar(initials, size, fill)` din intrarea principală este același disc, cu literele tale. Din versiunea 2.69.0.

<a id="runs"></a>
### Activitate și revizuire (`runs`)

Pagina arată liste de activitate, sarcini, elemente de revizuit, jurnale și stări goale.

Componente: `ActivityList`, `JobCard`, `ReviewCard`, `ReviewList`, `ReviewPicture`, `ReviewThumb`, `ReviewChecks`, `LogBox`, `LogViewport`, `EmptyState`, `Skeleton`

Aici apare și `settings-output`, descris la pagina `forms`.

- **Jurnal** (`log-block`, intrarea `@remixxx/ui/log-block`): Folosește `logBlock` pentru un jurnal care se deschide la cerere și poate fi lung. `logBox`, de mai jos, desenează fiecare linie. Din versiunea 2.7.0.
- **Listă de jurnal** (`log-list`, intrarea `@remixxx/ui/log-list`): Folosește `logList` pentru o pagină de linii de jurnal cu oră, nivel și parte, în direct sau în pauză. `logBlock`, de mai sus, este un jurnal care se deschide în interiorul altei părți. Din versiunea 2.16.0.
- **Erori în fața unei liste de jurnal** (`log-errors`, intrarea `@remixxx/ui/log-list`): Folosește `errors` din `logList` pentru cele câteva erori pe care un cititor trebuie să le vadă întâi: un bloc deasupra liniilor, care rămâne pe loc în timp ce ele se derulează sau sunt filtrate, cu câte un buton pentru fiecare eroare. O linie cu nivelul `error` rămâne la locul ei între linii. Din versiunea 2.28.0.
- **Pagină goală** (`empty-page`, intrarea `@remixxx/ui`): Folosește `emptyState` cu `size: 'page'` unde întregul corp al unei ferestre nu are nimic de arătat. `EmptyState`, de mai jos, este forma mică din interiorul unei liste sau al unui card. Din versiunea 2.17.0.
- **Listă de pași** (`step-list`, intrarea `@remixxx/ui/step-list`): Folosește `stepList` pentru pașii unei sarcini. Fiecare stare are un semn, o culoare și un cuvânt rostit. Din versiunea 2.7.0.
- **Listă de date** (`fact-list`, intrarea `@remixxx/ui/fact-list`): Folosește `factList` pentru rânduri formate dintr-o etichetă, o valoare și o acțiune mică. `dataTable` este pentru mai multe valori pe un rând. Din versiunea 2.7.0.

<a id="controls"></a>
### Setări și siguranță (`controls`)

Pagina arată carduri de setări, câmpuri numerice și mascate, un editor de text și confirmarea prin tastare.

Componente: `SettingsCard`, `NumberField`, `Stepper`, `RangeField`, `MaskedField`, `TextEditor`, `TypedConfirmation`

Aici apar și `confirm`, descris la pagina `panels`, și `segment-bar`, descris la pagina `buttons`.

- **Bară de acțiuni** (`action-bar`, intrarea `@remixxx/ui/action-bar`): Folosește `actionBar` pentru butoanele de la marginea de jos a unei pagini. Spune de ce este blocat butonul principal. Din versiunea 2.7.0.

<a id="wizard"></a>
### Asistent pe pași (`wizard`)

Pagina arată un proces împărțit în pași.

- **Asistent pe pași** (`wizard`, intrarea `@remixxx/ui/wizard`): Pași cu operații pe care le rulează aplicația gazdă: progres, o eroare cu „Try again” și un pas care poate fi lăsat nefăcut. Din versiunea 2.7.0.

<a id="changelog"></a>
### Istoricul modificărilor (`changelog`)

Pagina arată modificările din fiecare versiune a bibliotecii.

<a id="reference"></a>
### Măsurători (`reference`)

Pagina deosebește valorile statice pentru desktop de alegerile de design ale exploratorului de componente.

<a id="guide"></a>
### Primii pași (`guide`)

Pagina arată cum începi să folosești biblioteca.

- **Cuvinte și limbă** (`labels`, intrarea `@remixxx/ui/labels`): Cuvintele încorporate ale dialogurilor, confirmărilor și notificărilor toast. Setează-le o singură dată, înainte de crearea primei componente. Din versiunea 2.7.0.

## Teme, densitate și culori

- Setează `data-theme` la `light`, `dark` sau `system` pe elementul `rx2`. Fără acest atribut, tema urmează sistemul.
- Setează `data-density` la `compact` pentru rânduri și controale mai joase. Dispozitivele cu indicator imprecis (`coarse`), cum sunt ecranele tactile, primesc controale mai mari.
- Toate valorile sunt proprietăți personalizate definite în `tokens.css`. Le suprascrii pe elementul `rx2`, după foaia de stil:

```css
.rx2 {
  --ui-radius: 8px;
  --ui-control: 32px;
  --ui-dialog-radius: 12px;
  --ui-blue: light-dark(#0b6bcb, #6cb4ff);
}
```

- `--ui-ring` este culoarea inelului de focus: culoarea linkurilor în tema deschisă și un albastru mai plin în cea întunecată; cu contrast mărit este întotdeauna culoarea linkurilor.
- Culorile graficelor, `--rc-blue`, `--rc-green`, `--rc-amber` și `--rc-purple`, există pe fiecare container `rx2`.
- Culorile folosesc `light-dark()`, disponibil în Safari de la 17.5, și nu există un al doilea set de culori: un motor mai vechi renunță la aceste culori. Sunt acceptate Safari și WKWebView 17.5 sau mai nou și Chrome actual.

## Accesibilitate

- O confirmare se deschide cu focusul pe Cancel, astfel încât un al doilea Enter nu confirmă. Un element cu `autofocus` din `content` și câmpul pentru frază păstrează focusul pe care îl cer. Pentru o întrebare fără riscuri, `focus: 'action'` dă focusul acțiunii.
- Tooltipul dă descrierea unui control care are deja un nume propriu. Elimină atributul `title` de pe țintă, deoarece `iconButton` îl setează.
- Enter și Space acționează doar asupra elementului pe care au fost apăsate prima dată, deci o tastă ținută apăsată înseamnă o singură apăsare. `focusOnOpen(trigger, panel, find)` deschide un popover din butonul lui cu focusul deja în interior.
- În `tabStrip`, Option și o săgeată mută cu o poziție fila care are focusul, iar Enter sau Space o activează.
- În file, Left, Right, Home și End selectează filele.
- Un `DataTable` cu acțiune pe rând sau cu selecție este o grilă: rândurile au împreună o singură oprire de Tab, iar săgețile trec de la o celulă la alta. Enter sau F2 intră într-o celulă cu controale, Escape revine. Un tabel care doar afișează date rămâne tabel, pe care cititoarele de ecran îl citesc cu propriile comenzi.
- Graficele de tip ranked, heatmap, funnel și histogram au o singură oprire de Tab, taste săgeată și un tooltip.
- `timeline` și `Timeline` afișează o figură cu nume, a cărei listă ordonată expune ca text începutul, eticheta, categoria și durata. Figura nu adaugă opriri de Tab sau scurtături de tastatură.
- `spinner` are un nume care este întotdeauna rostit. În `stepList` fiecare stare are și un cuvânt rostit, iar în `segmentBar` fiecare segment își rostește valoarea.
- În React, asociază un `StatusDot` cu text vizibil sau cu o etichetă accesibilă. `SkeletonText` este pentru o zonă de încărcare cu etichetă.
- Cu „Reduce transparency” activat în setările sistemului, meniurile, dialogurile, paleta de căutare, notificările și barele primesc un fundal opac. Unde motorul nu cunoaște setarea, cum este cazul WebKit, folosește atributul `data-transparency="reduced"` pe elementul `html` sau pe elementul `rx2`.
