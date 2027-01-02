import { releases } from './lib/releases.js'

// The previous release remains in the changelog but never pins a badge.
export function releaseKind(page, changes = releases[0].changes) {
  const matching = changes.filter(item => item.page === page)
  return matching.some(item => item.kind === 'new') ? 'new' : matching[0]?.kind
}
export const config = Object.freeze({
  version: releases[0].version, build: releases[0].build, schema: 1,
  theme: 'system', density: 'default', icons: true,
  themes: [
    { label: 'Light', value: 'light', glyph: 'sun' },
    { label: 'Dark', value: 'dark', glyph: 'moon' },
    { label: 'System', value: 'system', glyph: 'monitor' }
  ],
  densities: [{ label: 'Default', value: 'default' }, { label: 'Compact', value: 'compact' }],
  scenes: [
    { label: 'Appearance', value: 'appearance', glyph: 'sliders' },
    { label: 'Code review', value: 'review', glyph: 'diff' },
    { label: 'New thread', value: 'new', glyph: 'edit' }
  ]
})

// Each row names the exported parts rendered by the corresponding preview.
export const pages = [
  ['playground', 'Playground', 'layout', '', 'Composer Message Panel Setting Switch Select'],
  ['examples', 'Component examples', 'components', ''],
  ['typography', 'Typography', 'type', 'Foundations'],
  ['colors', 'Colors', 'palette', 'Foundations'],
  ['spacing', 'Spacing & radii', 'ruler', 'Foundations'],
  ['icons', 'Icons', 'grid', 'Foundations', 'Icon'],
  ['buttons', 'Buttons', 'pointer', 'Components', 'Button IconButton Segmented FilterPills'],
  ['forms', 'Form controls', 'sliders', 'Components', 'Field Select Switch Checkbox Setting SettingsPage SettingsSection ModePicker ColorWell'],
  ['navigation', 'Navigation', 'panelLeft', 'Components', 'Sidebar NavRow NavItem NavList NavSection NavGroup NavScroll NavEmpty NavMore ProgressButton ProfileHead SearchField Avatar Dot Spacer Cluster Stack AppWindow Toolbar ControlBar WindowBody'],
  ['panels', 'Panels & dialogs', 'layers', 'Components', 'Panel Dialog Disclosure Setting'],
  ['menus', 'Menus', 'list', 'Components', 'Menu'],
  ['feedback', 'Feedback', 'bell', 'Components', 'Badge Notice'],
  ['chat', 'Messages', 'message', 'Components', 'Message'],
  ['composer', 'Composer', 'edit', 'Components', 'Composer Greeting Callout ComposerDock'],
  ['code', 'Code & diff', 'fileCode', 'Components', 'CodeBlock'],
  ['workspace-kit', 'Workspace controls', 'layout', 'Components', 'PromptBox Preferences Spotlight Splitter'],
  ['monitoring', 'Monitoring', 'activity', 'Components', 'StatusPill ColorMark StatTile Sparkline MeterBar StackedMeter ProgressBar ProgressRow'],
  ['collections', 'Tables & navigation', 'table', 'Components', 'DataTable PageTabs TabStrip Breadcrumbs WorkspacePicker AvatarButton Keycap'],
  ['runs', 'Activity & review', 'inbox', 'Components', 'ActivityList JobCard ReviewCard ReviewList ReviewPicture ReviewThumb ReviewChecks LogBox LogViewport EmptyState Skeleton'],
  ['controls', 'Settings & safety', 'shield', 'Components', 'SettingsCard NumberField Stepper RangeField MaskedField TextEditor TypedConfirmation'],
  ['wizard', 'Wizard', 'doubleCheck', 'Components'],
  ['changelog', 'Changelog', 'history', 'Library'],
  ['reference', 'Measurements', 'ruler', 'Library'],
  ['guide', 'Get started', 'box', 'Library']
].map(([id, title, glyph, group, parts = '']) => ({ id, title, glyph, group, parts: parts.split(' ').filter(Boolean) }))

// The entries added since 2.7.0: ID, title, the pages that show the example, and one line on when to
// use the new part where an older one is shown below it, the version that added it if it is a later one, and the entry it is in if that is not its ID. The examples are in parts-examples.js, which
// a page loads when it opens.
export const parts = [
  ['virtual-list', 'Virtual list', 'collections', 'Use virtualList for long or growing lists: only the rows in view exist. dataTable below builds every row, which suits short tables.'],
  ['wizard', 'Wizard', 'wizard', 'Steps with work that the host runs: progress, an error with Try again, and a step that can be left undone.'],
  ['pane-group', 'Pane group', 'workspace-kit', 'Use paneGroup for a layout of several panes that the host saves. splitter below is one handle for one size.'],
  ['four-panes', 'Four panels', 'workspace-kit', 'Resize the four panels or try a width preset. Below 700 px one pane holds all four tabs. Drag a tab or press Option and an arrow key to reorder it. Auto uses the available width.', '2.77.0', 'pane-group'],
  ['dialog', 'Dialog with a footer', 'panels', 'Use this dialog for a footer, a busy state or a drawer. dialog(title, ...children) below stays for a title with content.'],
  ['confirm', 'Confirmation', 'panels controls', 'Use confirm to ask in a dialog before an action. typedConfirmation is a form inside the page and ignores upper and lower case.'],
  ['viewer', 'Viewer', 'panels', 'Use viewer for one picture or a wide table over the page, with zoom if the host wants it. A dialog is for text and fields.'],
  ['sort-list', 'Sort list', 'collections forms', 'Use sortList where the user chooses which rows show and in which order, such as the rows of a sidebar. taskList is a list of things to do.', '2.11.0'],
  ['card-grid', 'Card grid', 'collections panels', 'Use cardGrid where the user chooses by a picture: templates, models, themes. For names without a picture use a list or a select.', '2.11.0'],
  ['page', 'Page and item list', 'collections', 'Use page for one page of an app with its title, tools and tabs, and itemList for the things on it. settingsPage is a narrow column of settings, dataTable below a plain table.', '2.16.0'],
  ['form-field', 'Form field', 'forms', 'Use formField for an input with its label, hint and error. field below is the bare input.'],
  ['field-result', 'Result under a field', 'forms', 'Use result of formField and of settingsRow for what a check of the value gave: passed, failed or working, in the place of the hint and read with the control. error is for a value that is not valid; settingsOutput shows what a command returned.', '2.28.0', 'form-field'],
  ['toast', 'Toasts', 'feedback', 'Use toast for messages that update, stack and stay above dialogs. notice below is a line inside the page.'],
  ['tooltip', 'Tooltip', 'feedback', 'Use this tooltip to describe a control without wrapping it. tooltip(trigger, text) from the components entry wraps its trigger.'],
  ['menu', 'Menu', 'menus', 'Use this menu for groups, check marks, shortcuts, submenus, a search field and a menu at the pointer. menu(trigger, items) below stays for a short list on its own button.', '2.15.0'],
  ['thread', 'Conversation thread', 'chat', 'Use thread for a conversation that streams: it draws only what changed and keeps its place. message below is one bubble.'],
  ['profile-head', 'Conversation between people', 'chat', "Use thread with look: 'messages' for a conversation between people: bubbles on both sides, the time between them, buttons beside a bubble. profileHead is the picture and the name over it, and a menu with layout: 'bar' the reactions. avatar is a small disc with initials.", '2.29.0'],
  ['tree', 'File tree', 'workspace-kit', 'Use tree for files in folders: it loads a folder when it is opened, marks changed files and keeps the open folders in view. treeView is a small tree that is there from the start.', '2.12.0'],
  ['diff', 'Diff of files', 'workspace-kit', 'Use diff for the changed files of a project, in one column or side by side. It can load the unchanged lines between the changes, keep a file folded with a reason and go from change to change. A diff inside a conversation is a part of the thread.', '2.12.0'],
  ['code-editor', 'Code editor', 'workspace-kit', 'Use codeEditor to change a text file. To read one use codeView, which wraps long lines. A field with a text area is for a note or a message.', '2.21.0'],
  ['code-view', 'Code view', 'workspace-kit', 'Read a file with line numbers. Use revealLine to show a line and onManualScroll to pause following when the reader scrolls.', '2.12.0'],
  ['terminal', 'Terminal', 'workspace-kit', 'Use terminal for a process the host runs: it draws the output with its colors and full-screen programs and reports the keys. logList is for lines a program wrote before.', '2.20.0'],
  ['resource-card', 'Resource card', 'chat collections', 'Use resourceCard for one result to open: a file, a site, a page of the browser. For many things to choose from use cardGrid.', '2.16.0'],
  ['markdown-view', 'Markdown view', 'workspace-kit', 'Use markdownView to read a Markdown file as a page. In a conversation the thread draws Markdown by itself.', '2.13.0'],
  ['tab-strip', 'Tab strip', 'workspace-kit', 'Drag an unread tab to reorder it without opening it. Escape cancels the move and keeps the current draft. Use tabStrip from the components entry for a fixed set.'],
  ['status-block', 'Status block', 'feedback', 'Use statusBlock to say what happened, what is still fine and what comes next. notice below is one line.'],
  ['progress', 'Progress with Stop', 'monitoring', 'Use progress for a job with amounts, time left and Stop. progressBar below is the bare bar.'],
  ['log-block', 'Log', 'runs', 'Use logBlock for a log that opens on demand and can be long. logBox below draws every line.'],
  ['log-list', 'Log list', 'runs', 'Use logList for a page of log lines with time, level and part, live or paused. logBlock above is a log that opens inside another part.', '2.16.0'],
  ['log-errors', 'Errors in front of a log list', 'runs', 'Use errors of logList for the few errors a reader must see first: a block above the lines that stays while they scroll or are filtered, with one button per error. A line with level error stays in its place among the lines.', '2.28.0', 'log-list'],
  ['preview', 'Preview frame, pins and anchored card', 'workspace-kit', 'Use previewFrame for a running page at one of its widths, scaled to the room it has, with numbered pins and a card over it. viewer shows one picture over the page.', '2.19.0'],
  ['segment-bar', 'Segment bar', 'buttons controls', 'Use segmentBar for a choice among icons, or among words with a sign and a count: each segment speaks its value. segmented below is the plain form with words.', '2.19.0'],
  ['shade-picker', 'Shade picker', 'forms', 'Use shadePicker for any colour, from an area and a hue bar, usually in a popover. colorPicker is for a few fixed colours, or for the colour picker of the system.', '2.71.0'],
  ['symbol-picker', 'Symbol picker', 'forms collections', 'Use symbolPicker to choose the mark of a thing: an icon or an emoji, with a search and a row of colours. colorPicker is for a colour alone, cardGrid for a choice by picture.', '2.29.0'],
  ['prompt-chips', 'Chips of the message field', 'composer', 'Use promptChips for what goes with the next message, as a note on a page or an error: a chip to press with its own cross, before the text of composer or promptBox. tokenInput is a field of typed labels.', '2.25.0'],
  ['list-foot', 'List foot', 'collections', 'Use listFoot under a list that shows a part of what there is: the count, then Show more. pagination draws page numbers instead.', '2.16.0'],
  ['tab-launcher', 'Page of a new tab', 'workspace-kit', 'Use tabLauncher with page for the whole page of a new tab: a search field, a tile for each kind and results in their place. Without page it is a short list of rows.', '2.17.0', 'components'],
  ['empty-page', 'Empty page', 'runs', "Use emptyState with size: 'page' where a whole window body has nothing to show. EmptyState below is the small form inside a list or a card.", '2.17.0', ''],
  ['step-list', 'Step list', 'runs', 'Use stepList for the steps of one job. Each state has a mark, a color and a spoken word.'],
  ['action-bar', 'Action bar', 'controls', 'Use actionBar for the buttons at the lower edge of a page. It says why the main button is locked.'],
  ['spinner', 'Spinner', 'feedback', 'Use spinner where a wait is short and its length is unknown. It always has a spoken name.'],
  ['code-check', 'Code check', 'feedback', 'Use codeCheck for the few characters a person compares on two devices before allowing a request: large, selected as one word and spoken one by one. oneTimeCode is the field a code is typed into.', '2.28.0'],
  ['command-line', 'Command line', 'feedback', 'Use commandLine for one short command or value a person copies, in a row of a form. logBlock is for output of many lines, codeBlock for code to read.', '2.83.0'],
  ['status-strip', 'Status strip', 'monitoring', 'Use statusStrip for the one line at the lower edge of a window that says how its parts are. statusPill is one state inside a page, statTile a figure.', '2.84.0'],
  ['search-button', 'Search button', 'navigation', 'Use searchButton in the bar of a window to open a search that has its own field, such as spotlight. search and searchPicker are fields a person types into in place.', '2.86.0'],
  ['machine-footer', 'Machine footer', 'monitoring', 'Use machineFooter at the foot of a sidebar for the Mac the app runs on: its state, its meters and how much of it is shared. meterBar and slider are the bare parts.', '2.87.0'],
  ['metric-tiles', 'Metric tiles', 'monitoring', 'Use metricTiles for the few figures of a page when one of them is chosen and a graph under them shows it. statTile is a figure that is only read.', '2.88.0'],
  ['insight-card', 'Insight card', 'feedback', 'Use insightCard for the one finding of a page that deserves a picture and a single button. callout and notice are for a message inside the flow of a page.', '2.89.0'],
  ['route-flow', 'Route flow', 'monitoring', 'Use routeFlow to show where the work of one source goes, with a row that opens each route. funnel compares steps in order, barList compares shares.', '2.90.0'],
  ['notice-strip', 'Notice strip', 'feedback', 'Use noticeStrip under the bar of a window for the few things that need a look, and give it no parts while all is well. statusStrip is the line at the lower edge that is always shown, notice a message inside a page.', '2.96.0'],
  ['welcome', 'Welcome', 'wizard', 'Use welcomeLayout for the first screen of an app: a brand panel with numbered steps and a narrow column for the step, with checkList, choiceCards and welcomeActions in it. wizard below is for steps of work inside a window.', '2.98.0'],
  ['action-card', 'Action card', 'menus', 'Use actionCard for the few things one can do with what a button stands for, with a message above them, or for the steps of the one that runs. menu is a list of commands alone, dialog asks before something happens.', '2.100.0'],
  ['share-slider', 'Share slider', 'controls', 'Use shareSlider for the one level that says how much of a Mac other Macs may use, with its zones and the recommended level. slider is a plain value on a scale, machineFooter holds the small form at the foot of the sidebar.', '2.104.0'],
  ['resource-cards', 'Resource cards', 'monitoring', 'Use resourceCards to show what a Mac has, what is in use and what it leaves to other Macs, with the jobs that fit. metricTiles shows single figures, barList compares shares.', '2.104.0'],
  ['annotation', 'Annotation', 'workspace-kit', 'Use the annotation parts for marking a page that is shown beside them: annotationBar for the session, annotationEditor for the note of one element with annotationInspector for its style, annotationGrip to move a floating control, annotationButton for a round sign and annotationReview for the question before anything is written, sent or removed. promptBox writes a message, preferences holds settings.', '2.105.0'],
  ['pick-list', 'Pick list', 'collections', 'Use pickList for rows to tick before something is taken along, each with small lines, rows of what goes with it and a small picture that is asked for when it comes into view. columnList is a table with columns, checkList shows steps that are done.', '2.111.0'],
  ['capacity-cards', 'Capacity cards', 'monitoring', 'Use capacityCards for what each of several things holds and how much of it is in use: one bar with the share of each in the whole, then a card for each with its reading, its own bar and a few facts. A card can open the thing. For one value against a limit use meterBar; for the parts of one whole without cards use stackedMeter.'],
  ['link-lines', 'Link lines', 'monitoring', 'Use linkLines for columns of things with lines between the ones that belong together, as from who asks over a hub to the machine that answers. The lines stand still. For the ways of one source with their amounts use routeFlow.'],
  ['machine-panel', 'Machine panel', 'monitoring', 'Use machinePanel for the panel under the icon of the menu bar and for a small monitor: a card for what needs a look with one button, the meters of this Mac with the part of the app solid and other apps lighter, and lines of plain words. At the foot of a sidebar use machineFooter.'],
  ['size-steps', 'Size steps', 'controls', 'Use sizeSteps for a few sizes of one thing, drawn as bars that grow, as in the head of a small monitor window. For a choice among words or icons use segmentBar.'],
  ['zoom', 'Zoom', 'controls', 'Use zoomState for the size of the whole interface, in steps from 80% to 150%, with Command and +, - and 0. zoomControl shows the size with a button at each side. In an app the host applies the size and the menu has the keys.', '2.133.0'],
  ['fact-list', 'Fact list', 'runs', 'Use factList for rows of a label, a value and a small action. dataTable is for several values in a row.'],
  ['column-list', 'Column list', 'collections', 'Use columnList for things with several values each whose rows open, fold, hold buttons or can be chosen, and virtualColumnList for thousands of them. dataTable below shows and sorts plain values.', '2.16.0'],
  ['table-looks', 'Table looks', 'collections', 'Use the look of columnList to choose how a table is drawn: plain on a page and in an answer, framed among other framed blocks, framed-strong and framed-header for lists that are read row by row. A look is a set of settings, and each setting can be given by itself.', '2.132.0', 'column-list'],
  ['search-picker', 'Search picker', 'navigation', 'Use searchPicker inside a pop-up to choose among more things than a list can hold: it filters as you type and keeps commands under the rows. select and workspacePicker are for a short, fixed list.', '2.15.0'],
  ['settings', 'Settings page', 'forms', 'Use settingsPage, settingsSection and settingsRow of this entry when a page needs buttons in its header, tabs, icons or warnings. The forms of the main entry take a title, a sentence and children.', '2.8.0'],
  ['settings-intro', 'Settings intro', 'forms', 'Use settingsIntro at the start of a page about one feature: what it does and the button that turns it on, beside a picture. For a short message use callout.', '2.33.0', 'settings'],
  ['settings-split', 'Settings beside a picture', 'forms', 'Use settingsSplit when a picture shows what the rows or the plain table beside it do. For a choice of pictures use cardGrid.', '2.32.0', 'settings'],
  ['settings-group', 'Settings group', 'forms', 'Use settingsGroup for rows of a settings page that open under a heading, such as the days of a history. disclosure is one closed text in any place.', '2.18.0', 'settings'],
  ['settings-output', 'Settings output', 'forms runs', 'Use settingsOutput right after a settings row for what its check or command returned. logBlock is for a log that grows, codeBlock for code in a text.', '2.18.0', 'settings'],
  ['settings-usage', 'Space and what takes it', 'forms monitoring', 'Use settingsUsage with details for one amount and what it is made of, small for the part of a section with its own rows, rows apart for things to choose from, and widest on a button that changes its words.', '2.75.0', 'settings'],
  ['settings-below', 'Second control of a settings row', 'forms', 'Use controlBelow of settingsRow for one more control that belongs to the first, such as the file name under a dropdown of stores: it stands under it and has a spoken name. lines is for several lines of the same kind.', '2.28.0', 'settings'],
  ['directory', 'Directory', 'collections', 'Use directoryPage, directorySection and directoryList for things to browse and open by name: plugins, skills, templates. cardGrid is for a choice by picture.', '2.15.0'],
  ['date-range', 'Date range', 'forms monitoring', 'Use dateRange for a period with a first and a last day, presets and limits. datePicker of the components entry chooses one day.', '2.24.0'],
  ['time-picker', 'Time picker', 'forms', 'Use timePicker for a time of day that is typed or taken from a list. timeField of the components entry is the field of the browser with steps of five minutes.', '2.70.0'],
  ['review', 'Review desk', 'collections', 'Use reviewDesk where waiting items are approved or rejected one by one or several at once, with reasons and Undo. itemList above only lists things, columnList gives them columns.', '2.67.0'],
  ['stat-layout', 'Statistics layout', 'monitoring', 'Group four or eight StatTile values in a responsive grid. Compare sample readings, no work and missing data in the Model → Engine → Macs summaries.', '2.81.0', ''],
  ['timeline', 'Timeline', 'monitoring', 'Use Timeline to compare independent intervals and point events on one scale. Try the overlapping sample data at different widths or switch to an empty list.', '2.79.0'],
  ['bar-list', 'Bar list and heatmap', 'monitoring', 'Use BarList for amounts of named things, longest first, and Heatmap for two directions at once, such as days and hours. chart() draws both with a headline. meterBar is one amount of a whole.', '2.60.0', 'components'],
  ['funnel', 'Funnel and histogram', 'monitoring', 'Use Funnel for steps that follow each other and lose some on the way, and Histogram for how many fall into each range of a number. BarList is for amounts that do not follow each other.', '2.60.0', 'components'],
  ['slider', 'Slider', 'forms', "Use slider for one number on a track, with its value in words. look: 'steps' is the wide track for a few levels. rangeField is the older bare input, numberField a number to type.", '2.69.0'],
  ['range-slider', 'Range slider', 'forms', 'Use rangeSlider for a lowest and a highest number on one track, each thumb with its own name. For two dates use dateRange.', '2.69.0'],
  ['avatar', 'Avatar', 'collections chat', 'Use this avatar for a person or a thing in any size: a picture, or initials on a colour that stays with its key. avatar(initials, size, fill) of the main entry is the same disc with your own letters.', '2.69.0'],
  ['mark', 'Mark', 'icons', 'Use mark for the Remixxx symbol. Try Working, then Done to see the three layers join and the dot land.', '2.142.0'],
  ['brand-mark', 'Brand mark', 'icons', 'Use brandMark for an uncropped logo on a fixed square. Try a different background or remove the image to see the fallback.', '2.77.0'],
  ['file-drop', 'File drop', 'forms', 'Use this fileDrop where the host decides what happens with a file and nothing of it may show, such as a key. fileDrop of the components entry lists the chosen files.', '2.69.0'],
  ['duo-icon', 'Two-colour signs', 'icons', 'Use duoIcon for the signs whose second colour is their meaning: the red and green bars of a split diff, the dot on the sidebar and the dot on the eraser. icon draws every other sign in the colour of the text.'],
  ['agent-field', 'Agent field', 'chat', 'Use agentComposer to choose a source, model, effort and available context size. The bar shows conversation context and the ring shows account usage. Use composer for a plain message.', '2.134.0'],
  ['list-detail', 'List and detail', 'navigation', 'Use listDetail for a list whose chosen row opens beside it. The list narrows to 320 and nothing overlaps; in a narrow place the detail takes the whole of it, with Back.', '2.140.0'],
  ['provider-row', 'Provider row', 'monitoring', 'Use providerRow for an agent or a provider: icon, name with its plan, one more line, state, one action and a menu. Work under way stands where the state was, with one percentage.', '2.140.0'],
  ['tile-canvas', 'Tile canvas', 'monitoring', 'Use tileCanvas to find and select many tiles in a large collection. Use clusterCanvas for nodes with links.', '2.140.0'],
  ['cluster-canvas', 'Cluster canvas', 'monitoring', 'Use clusterCanvas to explore machines and sites on a movable map. Use linkLines for fixed columns.', '2.134.0'],
  ['routing-canvas', 'Routing canvas', 'chat', 'Use routingCanvas to configure Auto and trace a host trial. The example echoes change requests. Open routing-canvas.html for all sample states.', 'Unreleased'],
  ['labels', 'Words and language', 'guide', 'The built-in words of dialogs, confirmations and toasts. Set them once, before the first component is made.']
].map(([id, title, pages, note, since = '2.7.0', entry = id]) => ({ id, title, pages: pages.split(' '), note, since, entry: '@remixxx/ui' + (entry && '/' + entry) }))

export const examples = {
  MaskedField: "ui.maskedField('Private note')",
  Stepper: "ui.stepper('Copies', { min: 1, max: 10, value: 2, onChange: console.log })",
  ReviewList: "ui.reviewList('Review', [{ label: 'Draft', value: 'draft', detail: 'One change' }], console.log)",
  StatusPill: "ui.statusPill('Online', 'success')",
  ColorMark: "ui.colorMark('#a78bfa', 'Violet')",
  StatTile: "ui.statTile('Memory', '12 GB', 'Available')",
  PageTabs: "ui.pageTabs('Section', [{ label: 'Overview', value: 'overview' }, { label: 'Usage', value: 'usage' }], 'overview', console.log)",
  StackedMeter: "ui.stackedMeter('Countries', [{ value: 38, color: 'var(--rx-action)', description: 'Norway · 38%' }, { value: 62, color: 'var(--rx-muted)', description: 'Other countries · 62%' }], { tone: 'neutral' })",
  LogViewport: "ui.logViewport('Session events')",
  ProgressBar: "ui.progressBar('Completed', 62)",
  MeterBar: "ui.meterBar('Storage', 48, 128)",
  Sparkline: "ui.sparkline('Load', [4, 2, null, 5, 9, 7], 'line', { smooth: false, partialIndex: 5 })",
  ProgressRow: "ui.progressRow('Indexing', 62, '31 of 50 files')",
  DataTable: "ui.dataTable('Models', ['Name', { label: 'Size', tooltip: 'Storage in GB' }], [['Small', 3], ['Large', 12]], console.log)",
  TabStrip: "ui.tabStrip('Views', [{ label: 'Files', value: 'files', content: 'README.md' }, { label: 'Logs', value: 'logs', content: 'Ready' }], 'files', console.log)",
  Breadcrumbs: "ui.breadcrumbs('Path', [{ label: 'Projects', value: 'root' }, { label: 'Studio', value: 'studio' }], console.log)",
  WorkspacePicker: "ui.workspacePicker('Workspace', [{ label: 'Studio', value: 'studio' }, { label: 'Model', value: 'model' }], 'studio', console.log)",
  Keycap: "ui.keycap('⌘ K')",
  AvatarButton: "ui.avatarButton('Profile', 'RS', () => console.log('Profile'))",
  ActivityList: "ui.activityList('Events', [{ title: 'Build finished', time: '11:20', glyph: 'circleCheck' }, { title: 'Studio enrolled', detail: 'Sample Mac', glyph: 'monitor', actions: [{ label: 'Retire…', danger: true, onPress: () => console.log('Retire') }] }])",
  JobCard: "ui.jobCard('Build', { status: 'Running', progress: 42, tone: 'active' })",
  ReviewPicture: "ui.reviewPicture('Brand mark', () => Object.assign(new Image(), { src: './mark.svg' }))",
  ReviewThumb: "ui.reviewThumb('Brand thumbnail', () => Object.assign(new Image(), { src: './mark.svg' }))",
  ReviewChecks: "ui.reviewChecks('Checks', [{ name: 'Layout', state: 'passed' }])",
  ReviewCard: "ui.reviewCard('Preview', 'One change', [{ label: 'Inspect', value: 'inspect' }], console.log)",
  LogBox: "ui.logBox('Filter events', ['Ready', 'Index started', 'Index complete'])",
  EmptyState: "ui.emptyState('No files', 'Add your first file.')",
  Skeleton: "ui.skeleton('Loading people', 3, { picture: true })",
  SettingsCard: "ui.settingsCard('General', ui.setting('Notifications', ui.toggle('Notifications', true)))",
  NumberField: "ui.numberField('Retries', { min: 0, max: 5, value: 2, onChange: console.log })",
  RangeField: "ui.rangeField('Zoom', { min: 50, max: 200, value: 100, step: 10, onChange: console.log })",
  TextEditor: "ui.textEditor('Notes', 'Sample text', console.log)",
  TypedConfirmation: "ui.typedConfirmation({ title: 'Reset example', description: 'Only the preview changes.', phrase: 'reset', action: 'Reset', onConfirm: () => console.log('Confirmed') })",
  PromptBox: "ui.promptBox({ home: true, models: [{ label: 'Large' }, { label: 'Small' }], levels: [{ label: 'Quick' }, { label: 'Thorough' }], approvals: [{ label: 'Ask every time' }, { label: 'Never ask', tone: 'warning' }], onSend: console.log })",
  Preferences: "ui.preferences({ value: { theme: 'system' }, pages: [{ label: 'App', pages: ['General', 'Appearance', 'Advanced'] }], onBack: () => history.back() })",
  Spotlight: "ui.spotlight({ items: [{ label: 'Open notes', value: 'notes' }], tabs: ['Chats', { label: 'Actions', groups: ['Quick actions', 'Settings'] }], onSelect: console.log })",
  Splitter: "ui.splitter({ label: 'Width', min: 80, max: 240, reset: 160, get: () => pane.offsetWidth, set: n => pane.style.width = n + 'px' })",
  Button: "ui.button('Continue', { tone: 'primary', onPress: () => console.log('Continue') })",
  IconButton: "ui.iconButton('Add', 'plus', () => console.log('Add'))",
  FilterPills: "ui.filterPills('Kind', [{ label: 'All', value: 'all' }, { label: 'Chat', value: 'chat' }, { label: 'Voice', value: 'voice' }], 'all', console.log)",
  Segmented: "ui.segmented('View', [{ label: 'List', value: 'list' }, { label: 'Grid', value: 'grid' }], 'list', console.log)",
  Icon: "ui.icon('layers', 18)",
  Field: "ui.field('Project', { placeholder: 'Project name', onInput: console.log })",
  Select: "ui.select('Density', [{ label: 'Default', value: 'default' }, { label: 'Compact', value: 'compact' }], 'default', console.log)",
  Switch: "ui.toggle('Show icons', true, console.log)",
  Checkbox: "ui.checkbox('Wrap lines', true, console.log)",
  Menu: "ui.menu(ui.button('Open'), [{ label: 'New file', glyph: 'plus', value: 'new' }], console.log)",
  Badge: "ui.badge('Ready', 'success')",
  Notice: "ui.notice('All changes saved', 'success')",
  ControlBar: "ui.controlBar('Filters', [ui.searchField('Search posts'), ui.select('Site', [{ label: 'All sites', value: 'all' }, { label: 'One site', value: 'one' }], 'all', console.log), ui.button('Status', { tone: 'outline', after: 'chevronDown' }), ui.iconButton('Refresh', 'refresh', console.log, { tone: 'outline' }), ui.button('Export', { tone: 'outline', glyph: 'copy' }), ui.button('New post', { tone: 'primary', glyph: 'plus' })])",
  Toolbar: "ui.toolbar(ui.iconButton('Back', 'chevronLeft', history.back.bind(history)), 'Settings')",
  NavRow: "ui.navRow('Report.pdf', 'file', true, () => console.log('Report'), { detail: 'Documents · Sample project', end: '2.4 MB' })",
  WindowBody: "ui.windowBody(ui.toolbar('Overview'), ui.panel('Workspace'))",
  NavItem: "ui.navItem(ui.navRow('Sample chat'), { status: ui.dot('Unread'), actions: [ui.iconButton('Archive chat', 'archive')] })",
  NavGroup: "ui.navGroup('Account', ui.navRow('Profile', 'user'), ui.navRow('Usage', 'activity'))",
  Avatar: "ui.avatar('RS', 20)",
  SearchField: "ui.searchField('Search settings', { onInput: console.log })",
  Cluster: "ui.cluster(ui.iconButton('Copy', 'copy'), ui.button('Change'))",
  Stack: "ui.stack({ gap: 8 }, ui.field('Name', { placeholder: 'Name' }), ui.field('Address', { placeholder: 'Address' }))",
  SettingsPage: "ui.settingsPage('General', 'Set your preferences', ui.settingsSection('Interface', ui.setting('Show icons', ui.toggle('Show icons', true))))",
  SettingsSection: "ui.settingsSection('Interface', ui.setting('Show icons', ui.toggle('Show icons', true)))",
  ModePicker: "ui.modePicker('system', console.log)",
  ColorWell: "ui.colorWell('Background', '#181818', console.log)",
  NavList: "ui.navList({ rows: 'tall', place: 'page' }, ui.navRow('About page', 'fileCode', true, null, { detail: 'A page', end: '14:31', more: 'end' }), ui.navRow('Herb calendar', 'table', false, null, { detail: 'A table', end: '09:20', more: 'end' }))",
  NavSection: "ui.navSection('Pinned', ui.navRow('Notes', 'message'), ui.navRow('Projects', 'folder'))",
  NavScroll: "ui.navScroll(ui.navSection('Recent', ui.navRow('Sample chat')))",
  NavEmpty: "ui.navEmpty('No chats')",
  NavMore: "ui.navMore('Show more', console.log)",
  ProgressButton: "ui.progressButton('Downloading update, 80%', { value: .8, onPress: console.log })",
  ProfileHead: "ui.profileHead('Mira', { label: 'Open the profile of Mira', expanded: false, onPress: console.log })",
  Dot: "ui.dot('Unread')",
  Spacer: "ui.spacer()",
  AppWindow: "ui.appWindow(ui.sidebar(ui.navRow('New chat', 'edit')), ui.windowBody(ui.toolbar('Overview')))",
  Greeting: "ui.greeting(ui.icon('terminal', 52), 'What should we work on?')",
  Callout: "ui.callout({ glyph: 'info', title: 'Usage resets tomorrow', text: ['Start a new chat to continue, or read ', Object.assign(document.createElement('a'), { href: '#limits', textContent: 'about limits' }), '.'], actions: [ui.button('New chat', { tone: 'outline', size: 'large' })] })",
  ComposerDock: "ui.composerDock(ui.promptBox({ model: 'Large', onSend: console.log }))",
  Sidebar: "ui.sidebar(ui.navRow('Projects', 'folder', true), ui.navRow('Settings', 'settings', false))",
  Setting: "ui.setting('Show icons', ui.toggle('Show icons', true, console.log))",
  Panel: "ui.panel(ui.setting('Show icons', ui.toggle('Show icons', true, console.log)))",
  Dialog: "ui.dialog('Project', ui.field('Name', { placeholder: 'Name' }))",
  Disclosure: "ui.disclosure('Changes', 'Two files updated')",
  Message: "ui.message('Review this change.', 'user')",
  Composer: "ui.composer({ placeholder: 'Ask for a change', onSend: console.log })",
  CodeBlock: "ui.codeBlock('+  return true', 'Review', console.log)"
}

export function snippet(name) {
  return "import '@remixxx/ui/ui.css'\nimport * as ui from '@remixxx/ui'\n\n" +
    (name === 'Splitter' ? "const pane = document.createElement('div')\npane.style.cssText = 'position:relative;width:160px;height:120px;background:var(--rx-panel)'\ndocument.querySelector('.rx2').append(pane)\n" : '') +
    "const view = " + examples[name] +
    (name === 'Splitter' ? "\npane.append(view)\nview.style.right = '-4px'" : "\ndocument.querySelector('.rx2').append(view)") +
    (['Dialog', 'Spotlight'].includes(name) ? '\nview.showModal()' : '')
}

export const routes = ['workspace', 'settings']
export const prompts = ['Use dark mode', 'Switch to compact', 'Show buttons', 'Open code review', 'Reset appearance']
/**
 * @typedef {{type:'theme', value:'system'|'light'|'dark'} |
 * {type:'density', value:'default'|'compact'} | {type:'icons', value:boolean} |
 * {type:'page'|'scene', value:string} | {type:'reset'|'help'}} Action
 */
// Only allow the local preview actions. Dictation transcripts use this resolver too.
export function resolve(text) {
  const q = text.toLowerCase().trim().replace(/[.!?]+$/, '')
  const name = q.replace(/^(?:please )?(?:use|open|show|go to|switch to|set|change to) /, '')
  if (routes.includes(name)) return { type: 'page', value: name }
  const page = pages.find(p => [p.id, p.title.toLowerCase()].includes(name))
  if (page) return { type: 'page', value: page.id }
  const scene = config.scenes.find(s => s.label.toLowerCase() === name)
  if (scene) return { type: 'scene', value: scene.value }
  for (const type of ['theme', 'density']) {
    const value = name.replace(/ (mode|theme|density)$/, '')
    if (config[type === 'theme' ? 'themes' : 'densities'].some(item => item.value === value)) return { type, value }
  }
  if (/^(show|hide) sidebar icons$/.test(q)) return { type: 'icons', value: q.startsWith('show') }
  if (['reset', 'reset appearance'].includes(q)) return { type: 'reset' }
  return { type: 'help' }
}
export function transition(state, action) {
  const { type, value } = action
  if (type === 'page' && (routes.includes(value) || pages.some(p => p.id === value))) return { ...state, page: value }
  if (type === 'scene' && config.scenes.some(s => s.value === value)) return { ...state, page: 'playground', scene: value }
  if (type === 'theme' && config.themes.some(t => t.value === value)) return { ...state, theme: value }
  if (type === 'density' && config.densities.some(t => t.value === value)) return { ...state, density: value }
  if (type === 'icons' && typeof value === 'boolean') return { ...state, icons: value }
  if (type === 'reset') return { ...state, theme: config.theme, density: config.density, icons: config.icons }
  if (type === 'help') return state
  throw new TypeError('Unknown preview action')
}
