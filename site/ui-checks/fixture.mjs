// Load the control in the gallery's own document and module registry.
import { agentComposer } from '/ui/lib/agent-field.js'
import { sampleSources } from '/ui/agent-field-example.js'
window.fieldModules = { agentComposer, sampleSources }
