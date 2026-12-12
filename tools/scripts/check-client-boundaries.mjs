// Walks the runtime import graph of every `'use client'` module in the
// workspace and fails when it reaches server-only code: Payload itself, a
// database or email adapter, Node built-ins, or a package entry that is
// server-side by rule (`@pravahaone/core/plugin`, `@pravahaone/payload-profile/account`,
// ...). tsc accepts such imports; Turbopack rejects them while compiling the
// client bundle, and Next reports that only as a missing route manifest, so
// this check runs before any dev server is involved.
//
// A client-safe package entry contains nothing on the list below, directly or
// transitively. To share a module between the server and client tiers, move
// it into the package's client-safe entry rather than widening this list.
// A package's `./client/react` entry, its headless tier, is walked as a
// root of its own, so it is proven client-safe before any view imports it,
// and so is its `./api` entry, its requests, which also reaches no React.
//
// The reverse boundary is checked too: a module that imports client-only
// React hooks must carry `'use client'` itself. A package barrel is imported
// from server components as well, and a hook module reached that way fails
// the production build even when every caller is a client component.
//
// Two checks guard the boundary's props. A `'use client'` directive that
// nothing in the module justifies (no hook, no event handler, no browser
// API, no client-only package) is reported, because every directive is a
// serialization boundary and an unneeded one turns a component map or a
// callback into a runtime error. And a server module that passes a
// function-typed prop (a component, a render callback) to a client
// component is reported, because React refuses the value at render time,
// and only on prerendered routes does the build see it first.
//
// `eslint-plugin-react-server-components` was weighed for the reverse
// boundary and does not replace it: its last release is from 2024, before
// ESLint 10, and a single file's `'use client'` is all it reads; nothing
// maintained walks the import graph from a client module.
//
// Usage: node tools/scripts/check-client-boundaries.mjs   (exit 1 on findings)

import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs'
import { dirname, join, relative, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import ts from 'typescript'

import { packageDirs } from './lib/guarded.mjs'

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '../..')

const SERVER_ONLY = [
  /^payload$/,
  /^@payloadcms\/(db-|email-|richtext-lexical$|plugin-[a-z-]+$)/,
  /^node:/,
  /^(fs|path|crypto|os|child_process)$/,
  /^server-only$/,
  /^next\/headers$/,
  /^@pravahaone\/core\/(plugin|tokens|editor|hooks|cache|captcha)/,
  /^@pravahaone\/shared\/payload$/,
  /^@pravahaone\/payload-messaging(\/(server|email))?$/,
  /^@pravahaone\/payload-content(\/(search|server|email))?$/,
  /^@pravahaone\/payload-profile(\/(account|auth))?$/,
  /^@pravahaone\/payload-subscription(\/(lib|server))?$/,
  /^@pravahaone\/payload-publication(\/server)?$/,
  /^@pravahaone\/payload-donation(\/server)?$/,
  /^@pravahaone\/payload-location(\/server)?$/,
  /^@pravahaone\/payload-reservation(\/server)?$/,
  /^@pravahaone\/payload-store(\/server)?$/,
  /^@pravahaone\/payload-translate$/,
  /^better-auth$/,
  /^@better-auth\/passkey$/,
  /^@delmaredigital\//,
  /^@elghaied\//,
  /^twilio$/,
  /^resend$/,
  /^@google-cloud\//,
]

const SOURCE_ROOTS = [
  ...readdirSync(join(ROOT, 'apps')).map((name) => join(ROOT, 'apps', name)),
  ...packageDirs(ROOT),
].filter((pkg) => existsSync(join(pkg, 'src')))

const packages = new Map(
  SOURCE_ROOTS.filter((pkg) => existsSync(join(pkg, 'package.json'))).map(
    (pkg) => {
      const manifest = JSON.parse(
        readFileSync(join(pkg, 'package.json'), 'utf8'),
      )
      return [manifest.name, { dir: pkg, exports: manifest.exports ?? {} }]
    },
  ),
)

const walkFiles = (dir, out = []) => {
  for (const entry of readdirSync(dir)) {
    const path = join(dir, entry)
    if (statSync(path).isDirectory()) {
      if (entry !== 'node_modules') walkFiles(path, out)
    } else if (/\.(ts|tsx)$/.test(entry)) out.push(path)
  }
  return out
}

const isClientModule = (source) =>
  /^\s*(?:\/\/[^\n]*\n|\/\*[\s\S]*?\*\/\s*)*['"]use client['"]/.test(source)

// Runtime imports only: `import type` statements and specifier lists where
// every name is `type`-prefixed are erased before bundling.
const runtimeImports = (source) => {
  const specs = []
  const statement =
    /^\s*(?:import|export)\s+(?!type\s)([^'";]*?)\s*from\s*['"]([^'"]+)['"]/gm
  for (const match of source.matchAll(statement)) {
    const [, clause, spec] = match
    const braces = clause.match(/\{([^}]*)\}/)
    if (braces && !/[\w*]/.test(clause.replace(braces[0], ''))) {
      const names = braces[1]
        .split(',')
        .map((n) => n.trim())
        .filter(Boolean)
      if (names.length && names.every((n) => n.startsWith('type '))) continue
    }
    specs.push(spec)
  }
  for (const match of source.matchAll(/^\s*import\s*['"]([^'"]+)['"]/gm))
    specs.push(match[1])
  return specs
}

const packageEntry = (spec) => {
  const [scope, name, ...rest] = spec.split('/')
  const pkg = packages.get(`${scope}/${name}`)
  if (!pkg) return null
  const sub = rest.length ? `./${rest.join('/')}` : '.'
  let target = pkg.exports[sub]
  if (target === undefined) {
    const pattern = Object.keys(pkg.exports).find(
      (key) => key.endsWith('/*') && sub.startsWith(key.slice(0, -1)),
    )
    if (pattern)
      target = pkg.exports[pattern].replace('*', sub.slice(pattern.length - 1))
  }
  if (target && typeof target === 'object')
    target = target.import ?? target.default
  return target ? join(pkg.dir, target) : { missing: true }
}

const resolveImport = (spec, from, appSrc) => {
  let base
  if (spec.startsWith('@/')) base = join(appSrc, spec.slice(2))
  else if (spec.startsWith('.')) base = resolve(dirname(from), spec)
  else if (spec.startsWith('@pravahaone/')) {
    const entry = packageEntry(spec)
    if (!entry || entry.missing) return entry
    base = entry
  } else return null
  return [
    base,
    `${base}.ts`,
    `${base}.tsx`,
    join(base, 'index.ts'),
    join(base, 'index.tsx'),
  ].find((candidate) => existsSync(candidate) && statSync(candidate).isFile())
}

const appSrcOf = (file) => {
  const root = SOURCE_ROOTS.find((pkg) => file.startsWith(`${pkg}/`))
  return root ? join(root, 'src') : null
}

const findings = new Map()
const visited = new Set()

const walk = (file, origin) => {
  if (visited.has(file)) return
  visited.add(file)
  const appSrc = appSrcOf(file)
  for (const spec of runtimeImports(readFileSync(file, 'utf8'))) {
    if (SERVER_ONLY.some((rule) => rule.test(spec))) {
      findings.set(`${file}\0${spec}`, { file, spec, origin })
      continue
    }
    const target = resolveImport(spec, file, appSrc)
    if (target?.missing) {
      findings.set(`${file}\0${spec}`, {
        file,
        spec: `${spec} (not in package exports)`,
        origin,
      })
    } else if (
      typeof target === 'string' &&
      !target.includes('/node_modules/')
    ) {
      walk(target, origin)
    }
  }
}

const CLIENT_HOOKS =
  /^\s*import\s+\{[^}]*\buse(?:State|Effect|Ref|Callback|Memo|Reducer|Context|LayoutEffect|Transition|SyncExternalStore|Optimistic|ActionState|DeferredValue|Id|ImperativeHandle|SearchParams|Router|Pathname|Params)\b[^}]*\}\s*from\s*['"](?:react|next\/navigation)['"]/m

const sources = new Map(
  SOURCE_ROOTS.flatMap((pkg) => walkFiles(join(pkg, 'src'))).map((file) => [
    file,
    readFileSync(file, 'utf8'),
  ]),
)
const clientModules = [...sources]
  .filter(([, source]) => isClientModule(source))
  .map(([file]) => file)
for (const file of clientModules) walk(file, file)
// A package's headless tier (`./client/react`) is
// client-safe by rule, whether or not a view imports it yet: its entry is
// walked as a root of its own.
for (const [name] of packages) {
  const entry = resolveImport(`${name}/client/react`, ROOT, null)
  if (typeof entry === 'string') walk(entry, entry)
}

// A package's requests (`./api`) are plain functions
// any site calls, React or not: the entry is client-safe, and nothing it
// reaches imports React, a React library or a tier built on React.
const REACT = [
  /^react(-dom)?(\/|$)/,
  /^lucide-react$/,
  /^@tanstack\/react-/,
  /^better-auth\/react$/,
  /^@base-ui\/react/,
  /^@payloadcms\/ui(\/|$)/,
  /^next(-intl)?(\/|$)/,
  /^@pravahaone\/ui(\/|$)/,
  /^@pravahaone\/[a-z-]+\/(client|react|ui)(\/|$)/,
]
/**
 * A walk from a root that records each runtime import a rule forbids, and
 * follows the rest within the repository.
 */
const walkFree = (forbids, reaches, seen) => {
  const visit = (file, origin) => {
    if (seen.has(file)) return
    seen.add(file)
    const appSrc = appSrcOf(file)
    for (const spec of runtimeImports(readFileSync(file, 'utf8'))) {
      if (forbids.some((rule) => rule.test(spec))) {
        reaches.set(`${file}\0${spec}`, { file, spec, origin })
        continue
      }
      const target = resolveImport(spec, file, appSrc)
      if (typeof target === 'string' && !target.includes('/node_modules/'))
        visit(target, origin)
    }
  }
  return visit
}
const reactReaches = new Map()
const walkReactFree = walkFree(REACT, reactReaches, new Set())
const apiEntries = [...packages.keys()]
  .map((name) => resolveImport(`${name}/api`, ROOT, null))
  .filter((entry) => typeof entry === 'string')
for (const entry of apiEntries) {
  walk(entry, entry)
  walkReactFree(entry, entry)
}

// `@pravahaone/shared`'s main entry is what a browser, a headless client and
// a server import alike: walked as a root, it reaches
// nothing server-only and no React, and nothing of `payload` (its
// `payload/shared` included) or `@date-fns/tz`, which the package's other
// two entries carry as optional peers.
const SHARED_MAIN_FORBIDS = [/^payload(\/|$)/, /^@date-fns\/tz$/, ...REACT]
const sharedReaches = new Map()
const walkShared = walkFree(SHARED_MAIN_FORBIDS, sharedReaches, new Set())
const sharedMain = resolveImport('@pravahaone/shared', ROOT, null)
if (typeof sharedMain === 'string') {
  walk(sharedMain, sharedMain)
  walkShared(sharedMain, sharedMain)
}

// better-auth-ui's registry items, copied into the binding and locked by hash,
// keep the directives upstream ships, as the generated primitives do. They
// are safe without the reverse rule only while nothing but a client module
// imports them from outside the folder, which is checked in its place.
const COPIED = /\/better-auth-ui\//
const COPIED_IMPORT =
  /(?:from|import)\s*['"][^'"]*\/better-auth-ui\/(?:components|lib)\//
const copiedImporters = [...sources]
  .filter(
    ([file, source]) =>
      !COPIED.test(file) &&
      COPIED_IMPORT.test(source) &&
      !isClientModule(source),
  )
  .map(([file]) => file)

const undeclared = [...sources]
  .filter(
    ([file, source]) =>
      !COPIED.test(file) &&
      CLIENT_HOOKS.test(source) &&
      !isClientModule(source),
  )
  .map(([file]) => file)

// --- Directives nothing justifies -------------------------------------------

// What makes a module need the client: a hook call, a JSX event handler, a
// browser global, `createContext`, or a package that only runs in the
// browser. Imports of other client modules do not count: a server component
// may render a client component freely.
const CLIENT_NEEDS = [
  /\buse[A-Z]\w*\s*(?:<[^>]*>)?\s*\(/,
  /\buse\s*\(/,
  /\bcreateContext\s*\(/,
  /\son[A-Z]\w*=\{/,
  // A function literal as a prop: a handler or a render callback for a
  // client component, which only a client module may hand over.
  /=\{\s*(?:async\s*)?(?:\([^)]*\)|\w+)\s*=>/,
  /\b(?:window|document|navigator|localStorage|sessionStorage|matchMedia|requestAnimationFrame|IntersectionObserver|ResizeObserver|MutationObserver)\b/,
  /\bforwardRef\s*\(/,
  /from\s*['"](?:@base-ui\/react|@payloadcms\/ui|@payloadcms\/live-preview-react|@payloadcms\/plugin-ecommerce\/client|next-themes|react-hook-form|jsbarcode|prism-react-renderer|react-day-picker|cmdk|sonner|@tanstack\/react-query|better-auth\/react|better-auth\/client|@better-auth\/[\w-]+\/client)\b/,
]
const stripComments = (source) =>
  source.replace(/\/\*[\s\S]*?\*\//g, '').replace(/^\s*\/\/.*$/gm, '')
// Generated shadcn primitives keep whatever directive upstream ships, so the
// regeneration check stays a no-op.
const GENERATED = /\/components\/ui\/[^/]+\.tsx$/
// Next refuses an error boundary's file without the directive, whatever it holds.
const ERROR_BOUNDARY = /\/app\/(?:.*\/)?(?:global-)?error\.tsx$/
const unjustified = clientModules.filter((file) => {
  if (GENERATED.test(file) || COPIED.test(file) || ERROR_BOUNDARY.test(file))
    return false
  const body = stripComments(sources.get(file))
  return !CLIENT_NEEDS.some((rule) => rule.test(body))
})

// --- Function-typed props crossing into a client component ----------------

const parse = (file) =>
  ts.createSourceFile(
    file,
    sources.get(file),
    ts.ScriptTarget.Latest,
    true,
    file.endsWith('.tsx') ? ts.ScriptKind.TSX : ts.ScriptKind.TS,
  )
const asts = new Map()
const astOf = (file) => {
  if (!asts.has(file)) asts.set(file, parse(file))
  return asts.get(file)
}

const FUNCTION_TYPE_NAMES =
  /^(?:React\.)?(?:ComponentType|FC|FunctionComponent|ComponentClass|ElementType|JSXElementConstructor|ForwardRefExoticComponent)$/

// Type aliases and interfaces declared at the top level of a file, by name.
const localTypes = (file) => {
  const map = new Map()
  for (const node of astOf(file).statements) {
    if (ts.isTypeAliasDeclaration(node)) map.set(node.name.text, node.type)
    else if (ts.isInterfaceDeclaration(node)) map.set(node.name.text, node)
  }
  return map
}

// The file that declares `name` as exported from `file`, following
// `export { x } from` and `export * from` through barrels.
const declaringFile = (file, name, depth = 0) => {
  if (depth > 6 || !sources.has(file)) return null
  const ast = astOf(file)
  for (const node of ast.statements) {
    if (
      (ts.isFunctionDeclaration(node) ||
        ts.isTypeAliasDeclaration(node) ||
        ts.isInterfaceDeclaration(node)) &&
      node.name?.text === name
    )
      return file
    if (ts.isVariableStatement(node))
      for (const d of node.declarationList.declarations)
        if (ts.isIdentifier(d.name) && d.name.text === name) return file
  }
  const appSrc = appSrcOf(file)
  for (const node of ast.statements) {
    if (!ts.isExportDeclaration(node) || !node.moduleSpecifier) continue
    const target = resolveImport(node.moduleSpecifier.text, file, appSrc)
    if (typeof target !== 'string') continue
    if (!node.exportClause) {
      const found = declaringFile(target, name, depth + 1)
      if (found) return found
    } else if (ts.isNamedExports(node.exportClause)) {
      for (const el of node.exportClause.elements) {
        if (el.name.text !== name) continue
        return declaringFile(
          target,
          el.propertyName?.text ?? el.name.text,
          depth + 1,
        )
      }
    }
  }
  return null
}

// Where an imported name in `file` comes from: the declaring file, and the
// name it has there.
const importOrigin = (file, localName) => {
  const appSrc = appSrcOf(file)
  for (const node of astOf(file).statements) {
    if (!ts.isImportDeclaration(node) || !node.importClause) continue
    const { importClause } = node
    let exported = null
    if (importClause.name?.text === localName) exported = 'default'
    else if (
      importClause.namedBindings &&
      ts.isNamedImports(importClause.namedBindings)
    )
      for (const el of importClause.namedBindings.elements)
        if (el.name.text === localName)
          exported = el.propertyName?.text ?? el.name.text
    if (!exported) continue
    const target = resolveImport(node.moduleSpecifier.text, file, appSrc)
    if (typeof target !== 'string') return null
    const declared = declaringFile(target, exported)
    return declared ? { file: declared, name: exported } : null
  }
  return null
}

// Whether a type node is a function or a component, looking through
// unions, arrays, records and same-file aliases, and one import away.
const isFunctionTyped = (type, file, seen = new Set()) => {
  if (!type) return false
  if (ts.isFunctionTypeNode(type) || ts.isConstructorTypeNode(type)) return true
  if (ts.isParenthesizedTypeNode(type))
    return isFunctionTyped(type.type, file, seen)
  if (ts.isUnionTypeNode(type) || ts.isIntersectionTypeNode(type))
    return type.types.some((t) => isFunctionTyped(t, file, seen))
  if (ts.isArrayTypeNode(type))
    return isFunctionTyped(type.elementType, file, seen)
  if (ts.isTypeLiteralNode(type))
    return type.members.some(
      (m) =>
        ts.isCallSignatureDeclaration(m) ||
        (ts.isPropertySignature(m) && isFunctionTyped(m.type, file, seen)),
    )
  if (ts.isTypeReferenceNode(type)) {
    const name = type.typeName.getText()
    if (FUNCTION_TYPE_NAMES.test(name)) return true
    if (
      /^(?:Record|Array|ReadonlyArray|Partial|Required|Readonly|NonNullable)$/.test(
        name,
      )
    )
      return (type.typeArguments ?? []).some((t) =>
        isFunctionTyped(t, file, seen),
      )
    const key = `${file}\0${name}`
    if (seen.has(key)) return false
    seen.add(key)
    const local = localTypes(file).get(name)
    if (local) return isFunctionTyped(local, file, seen)
    const origin = importOrigin(file, name)
    if (origin)
      return isFunctionTyped(
        localTypes(origin.file).get(origin.name),
        origin.file,
        seen,
      )
  }
  if (ts.isInterfaceDeclaration(type))
    return type.members.some(
      (m) => ts.isPropertySignature(m) && isFunctionTyped(m.type, file, seen),
    )
  return false
}

// The props of a component declared in `file`, as `{ name: typeNode }`.
const propsOf = (file, name) => {
  const ast = astOf(file)
  let param = null
  for (const node of ast.statements) {
    if (ts.isFunctionDeclaration(node) && node.name?.text === name)
      param = node.parameters[0]
    else if (ts.isVariableStatement(node))
      for (const d of node.declarationList.declarations)
        if (
          ts.isIdentifier(d.name) &&
          d.name.text === name &&
          d.initializer &&
          (ts.isArrowFunction(d.initializer) ||
            ts.isFunctionExpression(d.initializer))
        )
          param = d.initializer.parameters[0]
  }
  if (!param?.type) return null
  const members = (type, seen = new Set()) => {
    if (!type) return []
    if (ts.isTypeLiteralNode(type) || ts.isInterfaceDeclaration(type))
      return type.members
        .filter((m) => ts.isPropertySignature(m) && m.name)
        .map((m) => [m.name.getText(), m.type])
    if (ts.isIntersectionTypeNode(type))
      return type.types.flatMap((t) => members(t, seen))
    if (ts.isTypeReferenceNode(type)) {
      const typeName = type.typeName.getText()
      if (/^(?:Pick|Omit|Partial|Required|Readonly)$/.test(typeName))
        return members(type.typeArguments?.[0], seen)
      if (seen.has(typeName)) return []
      seen.add(typeName)
      const local = localTypes(file).get(typeName)
      if (local) return members(local, seen)
    }
    return []
  }
  const functionProps = members(param.type)
    .filter(([, type]) => isFunctionTyped(type, file))
    .map(([prop]) => prop)
  return functionProps
}

const crossings = []
for (const [file, source] of sources) {
  if (!file.endsWith('.tsx') || isClientModule(source)) continue
  const ast = astOf(file)
  const cache = new Map()
  const visit = (node) => {
    if (ts.isJsxOpeningElement(node) || ts.isJsxSelfClosingElement(node)) {
      const tag = node.tagName
      if (ts.isIdentifier(tag) && /^[A-Z]/.test(tag.text)) {
        if (!cache.has(tag.text)) {
          const origin = importOrigin(file, tag.text)
          cache.set(
            tag.text,
            origin && isClientModule(sources.get(origin.file))
              ? { ...origin, props: propsOf(origin.file, origin.name) ?? [] }
              : null,
          )
        }
        const target = cache.get(tag.text)
        if (target?.props.length)
          for (const attr of node.attributes.properties)
            if (
              ts.isJsxAttribute(attr) &&
              target.props.includes(attr.name.getText())
            )
              crossings.push({
                file,
                component: tag.text,
                prop: attr.name.getText(),
                target: target.file,
              })
      }
    }
    ts.forEachChild(node, visit)
  }
  visit(ast)
}

// A module asks a site as optional peers for what only some of its tiers
// use: `next` and `next-intl` are the admin and
// headless tiers' (`src/client/`), core's and theme's React (`src/react/`)
// and the server tier's (`src/server/`), with core's cache, which loads
// `next/cache` only where the site has it; `@tanstack/react-query` is the
// admin and headless tiers' and core's React. The admin panels are among
// them, so a site that mounts Payload's panel takes React Query, which
// `pravaha()` provides. `@pravahaone/shared` asks for `payload` at its
// `./payload` entry and `@date-fns/tz` at its `./zones` entry alone, and
// the fields package `@payloadcms/plugin-seo` at its `./seo` entry, and the
// payment plugin `stripe` at its `./stripe` entry, and the translate
// plugin `@google-cloud/translate` at its `./google-cloud` entry. That
// holds only while no other tier imports one;
// a package's `./testing` entry, loaded by tests alone, may import any.
const PEER_TIERS = {
  '@date-fns/tz': ['src/zones/'],
  '@google-cloud/translate': ['src/provider/google-cloud.ts'],
  '@payloadcms/plugin-seo': ['src/seo.ts'],
  '@payloadcms/ui': ['src/client/'],
  '@tanstack/react-query': ['src/client/', 'src/react/'],
  'lib-address': [
    'src/address-maps.ts',
    'src/address-rules.ts',
    'src/react/address/format.ts',
  ],
  'libphonenumber-js': ['src/phone.ts'],
  next: ['src/cache/', 'src/client/', 'src/react/', 'src/server/'],
  'next-intl': ['src/client/', 'src/react/', 'src/server/'],
  payload: ['src/payload/'],
  react: ['src/client/', 'src/react/'],
  stripe: ['src/stripe/'],
}
// A template literal's import names its package in its static head.
const dynamicImports = (source) =>
  [...source.matchAll(/\bimport\(\s*(?:['"]([^'"]+)['"]|`([^`$]+))/g)].map(
    (match) => match[1] ?? match[2],
  )
// What draws, rather than plugs into Payload: their optional peers are their
// own tiers' (the theme's React entry, the binding's modules).
const NOT_MODULES = new Set([
  '@pravahaone/next',
  '@pravahaone/theme',
  '@pravahaone/ui',
])
const optionalPeerReaches = []
for (const { dir } of packages.values()) {
  const manifest = JSON.parse(readFileSync(join(dir, 'package.json'), 'utf8'))
  if (NOT_MODULES.has(manifest.name)) continue
  const optional = Object.entries(manifest.peerDependenciesMeta ?? {})
    .filter(([, meta]) => meta?.optional)
    .map(([name]) => name)
  for (const [file, source] of sources) {
    const path = relative(dir, file)
    if (path.startsWith('..')) continue
    if (path === 'src/testing.ts') continue
    for (const spec of [...runtimeImports(source), ...dynamicImports(source)]) {
      const peer = optional.find(
        (name) => spec === name || spec.startsWith(`${name}/`),
      )
      if (!peer) continue
      const allowed = PEER_TIERS[peer] ?? []
      if (allowed.some((tier) => path.startsWith(tier))) continue
      optionalPeerReaches.push({ file, peer })
    }
  }
}

// The binding imports the modules and never the other way: a module that imports `@pravahaone/next` would make every site
// of the plugin take the sections, and the two packages a cycle. The
// scaffold is no module: its templates are the text of an app's files,
// which import the binding.
const BINDING = join(ROOT, 'packages/next')
const SCAFFOLD = join(ROOT, 'packages/create')
const bindingReaches = []
for (const [file, source] of sources) {
  if (
    !packageDirs(ROOT).some((dir) => file.startsWith(`${dir}/`)) ||
    file.startsWith(BINDING) ||
    file.startsWith(SCAFFOLD)
  )
    continue
  for (const spec of [...runtimeImports(source), ...dynamicImports(source)])
    if (spec === '@pravahaone/next' || spec.startsWith('@pravahaone/next/'))
      bindingReaches.push({ file, spec })
}

const rel = (file) => relative(ROOT, file)
for (const { file, spec } of bindingReaches)
  console.error(
    `${rel(file)} imports ${spec}: a module never imports the binding`,
  )
for (const { file, peer } of optionalPeerReaches)
  console.error(
    `${rel(file)} imports ${peer}, an optional peer this tier may not import`,
  )
for (const { file, spec, origin } of findings.values()) {
  const via = origin === file ? '' : `  (reached from ${rel(origin)})`
  console.error(`${rel(file)} imports ${spec}${via}`)
}
for (const { file, spec, origin } of sharedReaches.values()) {
  const via = origin === file ? '' : `  (reached from ${rel(origin)})`
  console.error(
    `${rel(file)} imports ${spec}, which @pravahaone/shared's main entry may not reach${via}`,
  )
}
for (const { file, spec, origin } of reactReaches.values()) {
  const via = origin === file ? '' : `  (reached from ${rel(origin)})`
  console.error(
    `${rel(file)} imports ${spec}, which a request entry may not reach${via}`,
  )
}
for (const file of undeclared)
  console.error(`${rel(file)} uses client-only hooks without 'use client'`)
for (const file of unjustified)
  console.error(
    `${rel(file)} declares 'use client' but nothing in it needs the client`,
  )
for (const file of copiedImporters)
  console.error(
    `${rel(file)} imports better-auth-ui's copies without 'use client'`,
  )
for (const { file, component, prop, target } of crossings)
  console.error(
    `${rel(file)} passes function-typed prop \`${prop}\` to client component <${component}> (${rel(target)})`,
  )
const total =
  bindingReaches.length +
  optionalPeerReaches.length +
  reactReaches.size +
  sharedReaches.size +
  findings.size +
  undeclared.length +
  unjustified.length +
  copiedImporters.length +
  crossings.length
console.log(
  `check-client-boundaries: ${clientModules.length} client modules; ${findings.size} server-only reach${findings.size === 1 ? '' : 'es'}, ${undeclared.length} undeclared, ${unjustified.length} unjustified, ${crossings.length} function-prop crossing${crossings.length === 1 ? '' : 's'}, ${optionalPeerReaches.length} optional peer${optionalPeerReaches.length === 1 ? '' : 's'} imported outside their tiers, ${bindingReaches.length} module${bindingReaches.length === 1 ? '' : 's'} importing the binding; ${apiEntries.length} request entr${apiEntries.length === 1 ? 'y' : 'ies'}, ${reactReaches.size} reaching React; ${sharedReaches.size} beyond shared's main entry`,
)
process.exit(total ? 1 : 0)
