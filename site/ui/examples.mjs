// IDs are internal. A case may use a variant of an existing control.
export const sections = [
  ['dashboard','Dashboard controls','layout'], ['panes','Resizable panels','panelRight'], ['variants','Buttons & fields','sliders'],
  ['popovers','Popover patterns','layers'], ['drafts','Composer menus','edit'],
  ['work','Workspace views','layout'], ['agentkit','Agent components','sparkles'],
  ['foundations','Foundations','type'], ['controls','Controls','sliders'],
  ['input','Inputs & selection','edit'], ['navigate','Navigation','panelLeft'],
  ['overlay','Overlays','layers'], ['feedback','Feedback','bell'],
  ['data','Data views','table'], ['agents','Agents & chat','sparkles'],
  ['blocks','Workspace blocks','layout'], ['answers','Answer cards','message'],
  ['charts','Charts','chart'], ['pages','Page recipes','file']
]
export const status = {new:'New',since24:'Since 2.4',since23:'Since 2.3',next:'Since 2.2',base:'Existing',recipe:'Recipe'}
export const labels = {new:'New examples',since24:'Since 2.4',since23:'Since 2.3',next:'Since 2.2',base:'Existing',recipe:'Page recipes'}
const rows = `
6 foundations base palette Colors
7 foundations base type Typography
10 answers since23 places Place results
11 answers since23 markets Market snapshot
12 answers since23 weather Weather forecast
13 navigate since23 accordion Accordion
14 feedback since23 announcement Announcement
15 controls next avatar Avatar
16 navigate next crumbs Breadcrumbs
17 controls base button Button
18 controls since23 group Button group
19 navigate since23 carousel Carousel
20 input base checkbox Checkbox
21 controls since23 chip Filter chip
22 controls base close Close button
23 input since23 color Color picker
24 input since23 combobox Combobox
25 overlay base command Command palette · Spotlight
26 overlay since23 context Context menu
27 controls next counter Counter
28 input since23 calendar Month calendar
29 input since23 date Date picker
30 controls since23 divider Divider
31 overlay since23 drawer Drawer
32 overlay base dropdown Dropdown menu
33 input since23 upload File drop zone
34 input base input Text input
35 input since23 otp Verification code
36 controls since23 link Link button
37 feedback next meter Usage meter
38 overlay base modal Modal dialog
39 feedback base notice Notification
40 input next number Number field
41 navigate since23 pagination Pagination
42 overlay since23 popover Popover
43 feedback next progress Progress bar
44 input since23 radio Radio group
45 input base search Search field
46 controls base segmented Segmented control
47 input base select Select
48 feedback next skeleton Skeleton
49 input next slider Slider
50 controls since23 provider Provider button
51 feedback since23 spinner Spinner
52 controls base toggle Switch
53 data next table Table
54 navigate next tabs Tabs
55 controls since23 tags Tag group
56 input next text Text area
57 input since23 time Time field
58 feedback since23 toast Toast
59 input since23 tokens Token input
60 overlay since23 tooltip Tooltip
61 navigate since23 tree File tree
62 agents since23 builder Agent setup
63 agents since23 limits Agent limits
64 agents next job Agent progress
65 agents since23 activity Agent activity
66 blocks since23 account Account chooser
67 blocks since23 agenda Calendar agenda
68 agents base composer Composer
69 agents base attachments Attachments
70 agents since23 loading Composer loading state
71 agents base prompt Composer panel
72 data since23 grid Editable data grid
73 data next sortable Sortable table
74 blocks since23 inbox Notification center
75 blocks since23 questions Questionnaire
76 blocks since23 settings Settings dialog
77 navigate base sidebar Sidebar
78 data next stats Stat cards
79 blocks since23 tasks Task list
80 blocks since23 results Web results
81 charts since23 chart_rings.0 Activity rings
82 charts since23 chart_trend.1 Area chart
83 charts since23 chart_ranked.0 Ranked bars
84 charts since23 chart_columns.0 Combined series
85 charts since23 chart_calendar.0 Contribution calendar
86 charts since23 chart_trend.2 Earnings
87 charts since23 chart_funnel.0 Funnel
88 charts since23 chart_calendar.1 Heatmap
89 charts since23 chart_trend.0 Line chart
90 charts since23 chart_ranked.1 Weekday activity
91 charts since23 chart_columns.1 Orders
92 charts since23 chart_radar.0 Radar
93 charts since23 chart_rings.1 Radial progress
94 charts since23 chart_columns.2 Revenue
95 charts since23 chart_sankey.0 Flow diagram
96 charts since23 chart_scatter.0 Scatter plot
97 charts since23 chart_rings.2 Sleep score
98 charts since23 chart_stages.0 Stage bars
99 charts since23 chart_columns.3 Steps
100 pages recipe 66+34+52 Account preferences
101 pages recipe 65+71 Assistant chat
102 pages recipe 19+69 Image workspace
103 pages recipe 15+62 Assistant profile
104 pages recipe 37+94 Billing summary
105 pages recipe 25+68 Conversation starter
106 pages recipe 34+23+44 Organization settings
107 pages recipe 78+86 Finance overview
108 pages recipe 74+79 Home dashboard
109 pages recipe 50+52 Service connections
110 pages recipe 87+90 Campaign dashboard
111 pages recipe 15+67+75 Care profile
112 pages recipe 64+65+71 Team of agents
113 pages recipe 52+57+74 Notification preferences
114 pages recipe 10+68 Place search chat
115 pages recipe 79+72 Project board
116 pages recipe 11+68 Market chat
117 pages recipe 45+13+68 Support workspace
118 pages recipe 15+73 People directory
119 pages recipe 59+44+52 Team preferences
120 pages recipe 12+68 Weather chat
121 panes since23 sideBySide Side by side
122 panes since23 stacked Stacked panels
123 panes since23 threeColumns Three columns
124 panes since23 threeRows Three rows
125 panes since23 editorTerminal Editor & terminal
126 panes since23 workspaceGrid Four-panel grid
127 panes since23 fullWorkspace Multi-panel workspace
128 panes since23 dualChat Parallel chats
129 variants since23 buttonTones Button styles
130 variants since23 buttonSizes Button sizes
131 variants since23 buttonStates Button states
132 variants since23 buttonIcons Icon buttons
133 variants since23 inputStates Input states
134 variants since23 inputTypes Input types
135 variants since23 inputActions Input actions
136 variants since23 textVariants Multiline fields
137 popovers since23 menuPopovers Action menus
138 popovers since23 formPopover Inline form
139 popovers since23 nestedMenu Nested menu
140 popovers since23 confirmPopover Confirmation
141 drafts since23 addMenu Add tools
142 drafts since23 accessMenu Approval modes
143 drafts since23 modelMenu Model picker
144 drafts since23 effortMenu Effort slider
145 drafts since23 compactPrompt Compact composer
146 drafts since23 draft Draft with files
147 drafts since23 question Question & reply
148 work since23 summary Summary popover
149 work since23 profile Account popover
150 work since23 launch New tab launcher
151 work since23 files Files & code
152 work since23 changes Review changes
153 work since23 terminal Terminal
154 work since23 page Page editor
155 work since23 sideChat Side chat
156 work since23 slides Slides
157 work since23 conversation Running conversation
158 agentkit since24 modelComposer Composer with model and file
159 agentkit since24 toolConsent Tool permission
160 agentkit since24 changeReview File change review
161 agentkit since24 voiceDraft Dictation draft
162 agentkit since24 sourceAnswer Answer with sources
163 agentkit since24 threadFamily Conversation tree
164 agentkit since24 executionTarget Execution target
165 agentkit since24 spendPolicy Project budget
166 agentkit since24 agentSteps Agent steps
167 agentkit since24 commandPicker Command search
168 agentkit since24 projectPicker Project selector
169 agentkit since24 attachmentTray Attachment tray
170 agentkit since24 reasoningPicker Reasoning effort
171 agentkit since24 projectFiles Project files
172 agentkit since24 accountMenu Account menu
173 agentkit since24 resultShelf Result shelf
174 agentkit since24 themePreview Appearance and fonts
175 agentkit since24 tabLauncher Open a tab
176 agentkit since24 changeSummary File change summary
177 dashboard new pageTabs Adaptive section picker
178 dashboard new staticTable Server-ordered table
179 dashboard new logViewport Live log viewport
180 dashboard new textArea Multiline instructions
181 dashboard new stackedMeter Disk allocation
182 dashboard new sparseLines Training metrics
183 dashboard new swatchesOnly Named color presets
184 dashboard new toolDetails Tool description
185 drafts new agentField Message field and source usage
`
export const cases = rows.trim().split('\n').map(line=>{
  const [id,section,stage,key,...words]=line.split(' ')
  const n=Number(id)
  return {id:n,section,stage,key,title:words.join(' '),source:section==='dashboard'?'Dashboard controls':section==='agentkit'?'Agent components':n>120?'Workspace examples':n<10?'Foundations':n<13?'Generative UI':n<62?'Base':n<81?'Blocks':n<100?'Charts':'Templates',inGrid:n<=120&&![27,68,91].includes(n)}
})
export const getCase = id => cases.find(c => c.id===Number(id))
