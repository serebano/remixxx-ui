import { combobox, radioGroup, tokenInput, oneTimeCode, colorPicker, monthCalendar, datePicker, timeField, fileDrop } from './lib/components.js'

export const inputDemos = {
  combobox: () => combobox({ label: 'Project', placeholder: 'Find a project…',
    items: ['Design system', 'Desktop app', 'Documentation', 'Release notes', 'Website'] }),
  radio: () => radioGroup({ label: 'Notifications', value: 'important', items: [
    { value: 'all', label: 'All activity' },
    { value: 'important', label: 'Important updates', detail: 'Mentions and requests for review' },
    { value: 'off', label: 'Off' }
  ] }),
  tokens: () => tokenInput({ label: 'Labels', value: ['Design', 'In review'] }),
  otp: () => oneTimeCode({ label: 'Verification code', autofill: false }),
  color: () => colorPicker({ label: 'Accent color', swatches: ['#2C68C7', '#7658C9', '#B94778', '#C26326', '#24855C'] }),
  calendar: () => monthCalendar(),
  date: () => datePicker({ label: 'Due date' }),
  time: () => timeField({ label: 'Reminder' }),
  upload: () => fileDrop({ label: 'Attachments' })
}
