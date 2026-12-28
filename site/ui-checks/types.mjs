// The declarations against the code and against a host: node site/ui-checks/types.mjs, after npm ci in this folder.
// 1. Each .d.ts beside a .js names what the .js exports, and the options that the code reads.
//    Names are compared, value types are not: only the few parts of consumer.tsx guard those. Options are followed into
//    functions of the same file that get them whole, not through a spread copy or into another file.
// 2. The package is packed as npm packs it, installed in an empty folder, and every entry is imported, type checked and bundled.
import { execFileSync } from 'node:child_process'
import { cpSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, symlinkSync, writeFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import { tmpdir } from 'node:os'
import { basename, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const ts = createRequire(import.meta.url)('typescript')
const here = fileURLToPath(new URL('.', import.meta.url)), lib = join(here, '../ui/lib'), modules = join(here, 'node_modules')

// Shared between the files of the library and not for hosts. A new name is declared in the .d.ts, or listed here.
const parts = /^(definition|\w+Definition|make|view|defaults)$/
const internal = {
  'held-key': 'dragged', icons: 'addIcons',
  'action-bar': 'actionButton held typedOf', 'chart-plots': 'ceiling check format list samples share sum table', labels: 'addLabels labelsFor', 'log-block': 'PLAIN', menu: 'SIGN', page: 'itemRow', preview: 'cardView pinMark placeCard', slider: 'engine range readout root say share snap stops',
  spinner: 'actionData cls rootRef spin typedOf', terminal: 'keyText pasteText', thread: 'fitBlocks fitWidth', toast: 'store', tree: 'cut',
}
// Names a part reads that are no option of a host: given by another part or by React, read by a shared helper that
// takes them from others, or a field of the target element (tooltip).
const hooks = {
  executionTarget: 'choose', projectPicker: 'change', numberField: 'readout', stepper: 'readout', spinner: 'ref', duoIcon: 'ref', tooltip: 'labels',
  columnList: 'sideways rowHeightNarrow', dialog: 'alert', listFoot: 'quiet', virtualList: 'lead',
}

/** Names a .js exports, each with the options its code reads: [{ name, parameter, reads }]. */
function exportsOf(file) {
  const source = ts.createSourceFile(file, readFileSync(file, 'utf8'), ts.ScriptTarget.ES2022, true)
  const text = node => node.getText(source), values = new Map(), exported = new Map()
  for (const statement of source.statements) {
    const isExported = statement.modifiers?.some(m => m.kind === ts.SyntaxKind.ExportKeyword)
    if (ts.isExportAssignment(statement)) exported.set('default', statement.expression)
    else if (isExported && statement.modifiers.some(m => m.kind === ts.SyntaxKind.DefaultKeyword)) exported.set('default', statement)
    else if (ts.isFunctionDeclaration(statement) || ts.isClassDeclaration(statement)) {
      values.set(statement.name.text, statement)
      if (isExported) exported.set(statement.name.text, statement)
    } else if (ts.isVariableStatement(statement)) for (const { name, initializer } of statement.declarationList.declarations) {
      for (const id of ts.isIdentifier(name) ? [name] : name.elements.map(e => e.name)) {
        values.set(id.text, initializer)
        if (isExported) exported.set(id.text, ts.isIdentifier(name) ? initializer : undefined)
      }
    } else if (ts.isExportDeclaration(statement)) {
      if (!statement.exportClause) exported.set('*', undefined)
      else for (const e of statement.exportClause.elements ?? []) exported.set(e.name.text, undefined)
    }
  }
  const named = name => (name.elements ?? []).filter(e => !e.dotDotDotToken).map(e => (e.propertyName ?? e.name).text)
  const isFunction = node => node && (ts.isFunctionDeclaration(node) || ts.isArrowFunction(node) || ts.isFunctionExpression(node))
  // What a body reads of the options that go by the name `of`, also in the functions of this file that it hands them to whole.
  function scan(body, of, reads, seen = new Set()) {
    ;(function walk(node) {
      if (ts.isPropertyAccessExpression(node) && text(node.expression) === of) reads.add(node.name.text)
      if (ts.isVariableDeclaration(node) && node.initializer && text(node.initializer) === of) for (const key of named(node.name)) reads.add(key)
      if (ts.isCallExpression(node) && text(node.expression) === 'cls' && node.arguments[1] && text(node.arguments[1]) === of) reads.add('className')
      if (ts.isCallExpression(node) && ts.isIdentifier(node.expression)) node.arguments.forEach((argument, at) => {
        const helper = values.get(node.expression.text), parameter = isFunction(helper) && helper.parameters[at], to = parameter && !parameter.dotDotDotToken && parameter.name, key = node.expression.text + ' ' + at
        if (!to || !helper.body || text(argument) !== of || seen.has(key)) return
        seen.add(key)
        if (ts.isIdentifier(to)) scan(helper.body, to.text, reads, seen)
        else for (const name of named(to)) reads.add(name)
      })
      ts.forEachChild(node, walk)
    })(body)
    return reads
  }
  return [...exported].map(([name, node]) => {
    const options = []
    if (isFunction(node)) node.parameters.forEach((p, at) => {
      const reads = ts.isIdentifier(p.name) ? (node.body ? scan(node.body, p.name.text, new Set()) : new Set()) : new Set(ts.isObjectBindingPattern(p.name) ? named(p.name) : [])
      options.push({ at, reads })
    })
    // A part on one definition: export const x = dom(definition).
    else if (node && ts.isCallExpression(node) && text(node.expression) === 'dom') {
      let definition = node.arguments[0]
      if (ts.isIdentifier(definition)) definition = values.get(definition.text)
      const reads = new Set()
      for (const property of definition?.properties ?? []) {
        const key = text(property.name), value = ts.isShorthandPropertyAssignment(property) ? values.get(key)
          : ts.isPropertyAssignment(property) ? (ts.isIdentifier(property.initializer) ? values.get(property.initializer.text) : property.initializer) : property
        const first = value?.parameters?.[0]?.name
        if (first && value.body && (key === 'view' || key === 'make')) scan(value.body, key === 'view' ? text(first) : text(first) + '.props', reads)
      }
      options.push({ at: 0, reads })
    }
    return { name, options }
  })
}

function compare() {
  const config = ts.parseJsonConfigFileContent(ts.readConfigFile(join(here, 'tsconfig.json'), ts.sys.readFile).config, ts.sys, here)
  const files = config.fileNames.filter(file => ts.sys.fileExists(file.replace(/js$/, 'd.ts')))
  const program = ts.createProgram(files.map(file => file.replace(/js$/, 'd.ts')), { ...config.options, strict: true })
  const checker = program.getTypeChecker(), found = []
  for (const file of files) {
    const short = basename(file, '.js'), dts = program.getSourceFile(file.replace(/js$/, 'd.ts'))
    const module = checker.getSymbolAtLocation(dts)
    const declared = new Map(module ? checker.getExportsOfModule(module).map(symbol => [symbol.name, symbol]) : [])
    const exported = exportsOf(file), names = new Set(exported.map(e => e.name))
    if (!names.has('*')) for (const [name, symbol] of declared) {
      const real = symbol.flags & ts.SymbolFlags.Alias ? checker.getAliasedSymbol(symbol) : symbol
      if (real.flags & ts.SymbolFlags.Value && !names.has(name)) found.push(`${short}.d.ts declares ${name}, which ${short}.js does not export`)
    }
    for (const { name, options } of exported) {
      if (name === '*') continue
      if (!declared.has(name)) {
        if (!parts.test(name) && !internal[short]?.split(' ').includes(name)) found.push(`${short}.js exports ${name}, which ${short}.d.ts does not declare`)
        continue
      }
      const signatures = checker.getTypeOfSymbolAtLocation(declared.get(name), dts).getCallSignatures()
      for (const { at, reads } of options) {
        if (!signatures.length || !reads.size) continue
        const known = new Set(hooks[name]?.split(' '))
        let open = false
        const add = type => {
          type = checker.getNonNullableType(type)
          if (type.isUnion()) return type.types.forEach(add)
          if (type.flags & (ts.TypeFlags.Any | ts.TypeFlags.Unknown | ts.TypeFlags.NonPrimitive) || checker.getIndexInfosOfType(type).length) open = true
          for (const property of checker.getPropertiesOfType(type)) known.add(property.name)
        }
        for (const signature of signatures) {
          const parameter = signature.getParameters()[at]
          if (parameter) add(checker.getTypeOfSymbolAtLocation(parameter, dts))
        }
        const missing = open ? [] : [...reads].filter(key => !known.has(key))
        if (missing.length) found.push(`${short}.js: ${name} reads ${missing.join(', ')}, which ${short}.d.ts does not declare`)
      }
    }
  }
  if (found.length) throw new Error(found.join('\n'))
  console.log(`${files.length} files: the declarations name every export, and the options read in the file of the part`)
}

function consume() {
  const temp = mkdtempSync(join(tmpdir(), 'remixxx-host-'))
  try {
    const packed = JSON.parse(execFileSync('npm', ['pack', '--json', '--pack-destination', temp], { cwd: lib, encoding: 'utf8' }))
    // npm 12 gives an object by name, earlier versions a list.
    const [{ filename, files }] = Array.isArray(packed) ? packed : Object.values(packed)
    const left = readdirSync(lib).filter(name => !files.some(file => file.path === name))
    if (left.length) throw new Error('The "files" field of package.json leaves out ' + left.join(', '))
    const root = join(temp, 'node_modules/@remixxx/ui')
    mkdirSync(root, { recursive: true })
    execFileSync('tar', ['-xzf', join(temp, filename), '-C', root, '--strip-components=1'])
    for (const name of ['react', '@types', 'csstype']) symlinkSync(join(modules, name), join(temp, 'node_modules', name))
    for (const name of ['react-dom', 'scheduler']) symlinkSync(join(modules, name), join(temp, 'node_modules', name))
    const pkg = JSON.parse(readFileSync(join(root, 'package.json'), 'utf8')), resolve = createRequire(join(temp, 'host.js')).resolve
    let types = '', code = ''
    Object.entries(pkg.exports).forEach(([key, target], i) => {
      const entry = '@remixxx/ui' + key.slice(1)
      if (typeof target === 'string' || target.default) resolve(entry) // every entry points at a file that was packed
      if (typeof target === 'string') { if (key.endsWith('.css')) code += `import '${entry}'\n`; return }
      types += `import type * as e${i} from '${entry}'\nexport type E${i} = typeof e${i}\n`
      if (target.default) code += `export * as e${i} from '${entry}'\n`
    })
    writeFileSync(join(temp, 'entries.ts'), types)
    writeFileSync(join(temp, 'entries.js'), code)
    writeFileSync(join(temp, 'package.json'), '{ "type": "module" }')
    cpSync(join(here, 'consumer.tsx'), join(temp, 'consumer.tsx'))
    writeFileSync(join(temp, 'tsconfig.json'), JSON.stringify({ compilerOptions: { strict: true, noUncheckedIndexedAccess: true, exactOptionalPropertyTypes: true, noEmit: true, target: 'ES2022', module: 'ESNext', moduleResolution: 'bundler', resolveJsonModule: true, jsx: 'react-jsx', lib: ['ES2022', 'DOM', 'DOM.Iterable'], types: ['react'] }, files: ['entries.ts', 'consumer.tsx'] }))
    try {
      execFileSync(process.execPath, [join(modules, 'typescript/bin/tsc'), '-p', temp], { cwd: temp, encoding: 'utf8', stdio: 'pipe' })
    } catch (error) { throw new Error('A host does not compile against the packed package:\n' + error.stdout) }
    execFileSync(join(modules, '.bin/esbuild'), ['entries.js', '--bundle', '--format=esm', '--outdir=out', '--external:react', '--external:react-dom', '--external:react/*', '--loader:.woff2=dataurl', '--log-level=error'], { cwd: temp, stdio: ['ignore', 'ignore', 'inherit'] })
    console.log(`${filename}: ${files.length} files, ${Object.keys(pkg.exports).length} entries resolve, type check and bundle in a host`)
  } finally { rmSync(temp, { recursive: true, force: true }) }
}

try { compare(); consume() } catch (error) { console.error(error.message); process.exitCode = 1 }
