// A form of more than three inputs keeps its values in a form library, not
// in component state per input: TanStack Form (`usePravahaForm`,
// `@pravahaone/ui/components/form/form`) on a page, Payload's `Form` and
// `useField` in a panel. A submit's pending state is the library's or
// `useMutation`'s, never a flag kept by hand.
// Three findings:
//
// - A `<form>` whose controls on `useState` number more than three. A
//   control is an element whose change handler (`onChange`,
//   `onValueChange`, `onCheckedChange`, `onInput`) reaches a `useState`
//   setter, called or passed, directly or through a function of the file
//   that does (a curried `setField('name')`, a helper), or a toggle button
//   (`aria-pressed`) whose click does. Controls are counted, not setters:
//   one setter for an object of fields is still a field per control, and a
//   setter that is not an input's (a flag the submit sets) is no input. A
//   composite holding several inputs as one value counts once, as does a
//   control a list renders from one element.
// - A component (a PascalCase function) with more than three such controls
//   outside any `<form>` and a button that does something else: inputs and
//   a submit are a form with or without the tag.
// - A setter raised before a function's first `await` and lowered (`false`,
//   `null`, `''`) after it, or given one string before it and another after
//   (`'working'`, then `'done'`): a pending flag or a status kept by hand,
//   which is `useMutation`'s `isPending` and `status`, or the form's
//   `isSubmitting`. Not in a module's panel (`src/client`, its headless
//   `src/client/react` aside), which keeps it in component state as
//   Payload's own panels do, so a plugin's admin asks no query client of
//   a site.
//
// What a file does through a hook of another file is not followed: the
// setters are the file's own `useState`s.
//
// A lint rule was weighed: it would be a local lint plugin of its own for
// one rule, where the repository's other bespoke checks of JSX shape are
// scripts like this one.
//
// Generated code is not checked: the shadcn registry under
// `packages/ui/src/components/ui/` and better-auth-ui's copies under
// `packages/next/src/profile/better-auth-ui/` are regenerated, never edited.
//
// Usage: node tools/scripts/check-form-state.mjs   (exit 1 on findings)

import { readdirSync, readFileSync, statSync } from 'node:fs'
import { dirname, join, relative, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import ts from 'typescript'

import { guardedWorkspaces } from './lib/guarded.mjs'

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '../..')
const GENERATED = [
  'packages/ui/src/components/ui/',
  'packages/next/src/profile/better-auth-ui/',
]
const HANDLERS = new Set([
  'onChange',
  'onCheckedChange',
  'onInput',
  'onValueChange',
])
const MOST = 3

const sources = (dir, out = []) => {
  for (const entry of readdirSync(dir)) {
    if (entry === 'node_modules' || entry === 'dist' || entry === '.next')
      continue
    const path = join(dir, entry)
    if (statSync(path).isDirectory()) sources(path, out)
    else if (path.endsWith('.tsx')) out.push(path)
  }
  return out
}

const roots = guardedWorkspaces(ROOT, 'form-state')
  .map((dir) => join(dir, 'src'))
  .filter((dir) => {
    try {
      return statSync(dir).isDirectory()
    } catch {
      return false
    }
  })

/** The setters of `const [value, setValue] = useState(...)` in a file. */
const settersOf = (tree) => {
  const setters = new Set()
  const visit = (node) => {
    if (
      ts.isVariableDeclaration(node) &&
      ts.isArrayBindingPattern(node.name) &&
      node.initializer &&
      ts.isCallExpression(node.initializer) &&
      node.initializer.expression.getText().replace(/^React\./, '') ===
        'useState'
    ) {
      const setter = node.name.elements[1]
      if (setter && ts.isBindingElement(setter)) {
        setters.add(setter.name.getText())
      }
    }
    ts.forEachChild(node, visit)
  }
  visit(tree)
  return setters
}

/** The setters a subtree calls. */
const calledIn = (node, setters, found = new Set()) => {
  if (
    ts.isCallExpression(node) &&
    ts.isIdentifier(node.expression) &&
    setters.has(node.expression.text)
  ) {
    found.add(node.expression.text)
  }
  // `forEachChild` stops at the first callback that returns a value.
  ts.forEachChild(node, (child) => {
    calledIn(child, setters, found)
  })
  return found
}

/** The functions a file declares, by name. */
const functionsOf = (tree) => {
  const functions = []
  const visit = (node) => {
    if (
      ts.isVariableDeclaration(node) &&
      ts.isIdentifier(node.name) &&
      node.initializer &&
      (ts.isArrowFunction(node.initializer) ||
        ts.isFunctionExpression(node.initializer))
    ) {
      functions.push([node.name.text, node.initializer])
    } else if (ts.isFunctionDeclaration(node) && node.name) {
      functions.push([node.name.text, node])
    }
    ts.forEachChild(node, visit)
  }
  visit(tree)
  return functions
}

/** The setters, and the functions of the file that call one, however deep. */
const reachingOf = (tree, setters) => {
  const reaching = new Set(setters)
  const functions = functionsOf(tree)
  for (let grew = true; grew;) {
    grew = false
    for (const [name, body] of functions) {
      if (!reaching.has(name) && calledIn(body, reaching).size > 0) {
        reaching.add(name)
        grew = true
      }
    }
  }
  return reaching
}

/** Whether a handler names a setter or a function that reaches one. */
const reaches = (node, reaching) => {
  if (
    ts.isIdentifier(node) &&
    reaching.has(node.text) &&
    !(ts.isPropertyAccessExpression(node.parent) && node.parent.name === node)
  ) {
    return true
  }
  return ts.forEachChild(node, (child) => reaches(child, reaching) || undefined)
    ? true
    : false
}

/** A component: a function named in PascalCase, declared or assigned. */
const componentNameOf = (node) => {
  const name =
    ts.isFunctionDeclaration(node) && node.name
      ? node.name.text
      : (ts.isArrowFunction(node) || ts.isFunctionExpression(node)) &&
          ts.isVariableDeclaration(node.parent) &&
          ts.isIdentifier(node.parent.name)
        ? node.parent.name.text
        : undefined
  return name && /^[A-Z]/.test(name) ? name : undefined
}

const isFunctionLike = (node) =>
  ts.isArrowFunction(node) ||
  ts.isFunctionExpression(node) ||
  ts.isFunctionDeclaration(node) ||
  ts.isMethodDeclaration(node)

/** The JSX attribute of an element by name. */
const attributeOf = (element, name) =>
  element.attributes.properties.find(
    (attribute) =>
      ts.isJsxAttribute(attribute) && attribute.name.getText() === name,
  )

const isElement = (node) =>
  ts.isJsxOpeningElement(node) || ts.isJsxSelfClosingElement(node)

/**
 * Whether an element is an input on component state: its change handler
 * reaches a setter, or it is a toggle button whose click does.
 */
const isControl = (element, reaching) => {
  const reached = (name) => {
    const attribute = attributeOf(element, name)
    return Boolean(
      attribute?.initializer && reaches(attribute.initializer, reaching),
    )
  }
  return (
    [...HANDLERS].some(reached) ||
    Boolean(attributeOf(element, 'aria-pressed') && reached('onClick'))
  )
}

/** A literal that empties a flag: `false`, `null`, `undefined`, `''`. */
const isEmptying = (node) =>
  node.kind === ts.SyntaxKind.FalseKeyword ||
  node.kind === ts.SyntaxKind.NullKeyword ||
  (ts.isIdentifier(node) && node.text === 'undefined') ||
  (ts.isStringLiteral(node) && node.text === '')

/**
 * The setters a function raises before its first `await` and lowers after
 * it: a pending flag kept by hand, which `useMutation`'s `isPending` (or a
 * form's `isSubmitting`) is.
 */
const pendingFlagsOf = (fn, setters) => {
  let firstAwait
  const findAwait = (node) => {
    if (firstAwait !== undefined) return
    if (node !== fn && isFunctionLike(node)) return
    if (ts.isAwaitExpression(node)) firstAwait = node.getStart()
    ts.forEachChild(node, findAwait)
  }
  findAwait(fn)
  if (firstAwait === undefined) return []
  const raised = new Set()
  const lowered = new Set()
  const before = new Map()
  const after = new Map()
  const visit = (node) => {
    if (node !== fn && isFunctionLike(node)) return
    if (
      ts.isCallExpression(node) &&
      ts.isIdentifier(node.expression) &&
      setters.has(node.expression.text) &&
      node.arguments.length === 1
    ) {
      const [argument] = node.arguments
      const name = node.expression.text
      if (ts.isStringLiteral(argument) && argument.text !== '') {
        if (node.getStart() < firstAwait) before.set(name, argument.text)
        else after.set(name, [...(after.get(name) ?? []), argument.text])
      }
      if (isEmptying(argument)) {
        if (node.getStart() > firstAwait) lowered.add(name)
      } else if (
        node.getStart() < firstAwait &&
        !isFunctionLike(argument) &&
        !ts.isStringLiteral(argument) &&
        !ts.isTemplateExpression(argument) &&
        !ts.isCallExpression(argument)
      ) {
        raised.add(name)
      }
    }
    ts.forEachChild(node, visit)
  }
  visit(fn)
  const statuses = [...before]
    .filter(([name, first]) =>
      (after.get(name) ?? []).some((later) => later !== first),
    )
    .map(([name]) => name)
  const flags = [...raised].filter((name) => lowered.has(name))
  return [...new Set([...flags, ...statuses])]
}

const findings = []

for (const file of roots.flatMap((dir) => sources(dir))) {
  const path = relative(ROOT, file)
  if (GENERATED.some((prefix) => path.startsWith(prefix))) continue
  const text = readFileSync(file, 'utf8')
  if (!text.includes('useState')) continue
  const tree = ts.createSourceFile(
    file,
    text,
    ts.ScriptTarget.Latest,
    true,
    ts.ScriptKind.TSX,
  )
  const setters = settersOf(tree)
  if (setters.size === 0) continue
  const reaching = reachingOf(tree, setters)

  const visit = (node) => {
    if (
      ts.isJsxElement(node) &&
      node.openingElement.tagName.getText() === 'form'
    ) {
      const controls = new Set()
      const walk = (inner) => {
        if (isElement(inner) && isControl(inner, reaching)) controls.add(inner)
        ts.forEachChild(inner, walk)
      }
      walk(node)
      if (controls.size > MOST) {
        const line =
          tree.getLineAndCharacterOfPosition(node.getStart()).line + 1
        findings.push(
          `${path}:${line}: a form of ${controls.size} inputs on useState; make it a usePravahaForm`,
        )
      }
    }
    ts.forEachChild(node, visit)
  }
  visit(tree)

  // A component's controls outside any `<form>`: inputs and a submit with
  // no form tag round them are a form all the same.
  const controlsOf = new Map()
  const submits = new Set()
  const countIn = (node, component, inForm) => {
    const named = isFunctionLike(node) ? componentNameOf(node) : undefined
    const owner = named ? node : component
    const insideForm =
      inForm ||
      (ts.isJsxElement(node) &&
        node.openingElement.tagName.getText() === 'form')
    if (owner && !insideForm && isElement(node)) {
      if (isControl(node, reaching)) {
        if (!controlsOf.has(owner)) controlsOf.set(owner, new Set())
        controlsOf.get(owner).add(node)
      } else if (attributeOf(node, 'onClick')?.initializer) {
        submits.add(owner)
      }
    }
    ts.forEachChild(node, (child) => countIn(child, owner, insideForm))
  }
  countIn(tree, undefined, false)
  for (const [component, controls] of controlsOf) {
    if (controls.size > MOST && submits.has(component)) {
      const line =
        tree.getLineAndCharacterOfPosition(component.getStart()).line + 1
      findings.push(
        `${path}:${line}: ${componentNameOf(component)} is a form of ${controls.size} inputs on useState with no <form>; make it a usePravahaForm`,
      )
    }
  }

  // A pending flag raised before an await and lowered after it.
  const pending = (node) => {
    if (isFunctionLike(node)) {
      for (const name of pendingFlagsOf(node, setters)) {
        const line =
          tree.getLineAndCharacterOfPosition(node.getStart()).line + 1
        findings.push(
          `${path}:${line}: ${name} keeps a pending flag round an await by hand; use useMutation's isPending, or the form's isSubmitting`,
        )
      }
    }
    ts.forEachChild(node, pending)
  }
  if (!/\/src\/client\/(?!react\/)/.test(path)) pending(tree)
}

for (const finding of findings) console.error(finding)
console.log(`check-form-state: ${findings.length} finding(s)`)
process.exit(findings.length > 0 ? 1 : 0)
