// An endpoint answers with what its caller may see, never with a document
// it read or wrote past access (the core module page, "What an endpoint
// answers with"). Read past access at depth 1, every relationship to
// `users` in such a document is the whole account with field access
// skipped, bearer tokens and all, and at any depth a field closed to the
// caller is open.
//
// So every `Response.json(…)` and `NextResponse.json(…)` in the packages'
// and the app's source answers with one of:
//   - `readAsCaller(…)` or a Local API read with `overrideAccess: false`,
//     the document as the caller may read it, or
//     `checkInAnswer(…)` and `checkInAnswerForCode(…)`, the reservation desk's
//     view of a registration, or `houseDay(…)` and `houseStay(…)`, the
//     house desk's view of a day and of a stay, or a
//     `??` between such answers and a literal;
//   - an object or array literal, whose spreads are themselves such
//     answers and none of whose values is awaited as is: a Local API
//     result, or a helper's, may be a document, where a value computed
//     there and then from fields (`formatAmount(…)`, `docs.map(…)`) is a
//     projection;
//   - anything else, with `// answer: <why it names no account>` on the
//     line above its statement or on its line: a count, a projection, a
//     result built for the caller.
//
// The check reads syntax, not types: it cannot prove a marked answer
// safe, and the marker is the author's word that it is. What it refuses
// is the shape of the leak: a document read or written past access, handed
// back whole or spread into the answer. It tests its own rules on the
// cases below before it reads the source.
//
// Usage: node tools/scripts/check-endpoint-answers.mjs   (exit 1 on findings)

import { readdirSync, readFileSync, statSync } from 'node:fs'
import { dirname, join, relative, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import ts from 'typescript'

import { packageDirs } from './lib/guarded.mjs'

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '../..')
const GENERATED = [
  'packages/ui/src/components/ui/',
  'packages/next/src/profile/better-auth-ui/',
]

/** The answers made for a caller: Pravaha's, in `@pravahaone/core/db` and the reservation module. */
const ANSWERS = new Set([
  'readAsCaller',
  'checkInAnswer',
  'checkInAnswerForCode',
  'houseDay',
  'houseStay',
])

/** Payload's Local API operations, each of which hands back documents. */
const LOCAL_API = new Set([
  'create',
  'delete',
  'duplicate',
  'find',
  'findByID',
  'findGlobal',
  'findGlobalVersionByID',
  'findGlobalVersions',
  'findVersionByID',
  'findVersions',
  'restoreGlobalVersion',
  'restoreVersion',
  'update',
  'updateGlobal',
])

const MARKER = /\/\/\s*answer:\s*\S/

const unwrap = (node) => {
  let current = node
  while (
    ts.isAwaitExpression(current) ||
    ts.isParenthesizedExpression(current) ||
    ts.isAsExpression(current) ||
    ts.isNonNullExpression(current) ||
    ts.isTypeAssertionExpression(current) ||
    (ts.isSatisfiesExpression && ts.isSatisfiesExpression(current))
  ) {
    current = current.expression
  }
  return current
}

const calleeName = (call) => {
  const callee = unwrap(call.expression)
  if (ts.isIdentifier(callee)) return callee.text
  if (ts.isPropertyAccessExpression(callee)) return callee.name.text
  return null
}

/** `payload.find(…)`, `req.payload.update(…)`: a Local API call on a Payload instance, `.catch(…)` or not. */
const isLocalApiCall = (node) => {
  const call = unwrap(node)
  if (!ts.isCallExpression(call)) return false
  const callee = unwrap(call.expression)
  if (!ts.isPropertyAccessExpression(callee)) return false
  if (['catch', 'finally'].includes(callee.name.text)) {
    return isLocalApiCall(callee.expression)
  }
  if (!LOCAL_API.has(callee.name.text)) return false
  const target = unwrap(callee.expression)
  return (
    (ts.isIdentifier(target) && target.text === 'payload') ||
    (ts.isPropertyAccessExpression(target) && target.name.text === 'payload')
  )
}

/** Whether a declaration's name, or a name it destructures, is `name`. */
const binds = (binding, name) =>
  ts.isIdentifier(binding)
    ? binding.text === name
    : binding.elements.some(
        (element) =>
          !ts.isOmittedExpression(element) && binds(element.name, name),
      )

/**
 * What the `const` an identifier names was initialized with, the last one
 * declared before `at` in its function; a destructured name, with what it
 * was destructured from.
 */
const declarationOf = (identifier, at) => {
  let scope = at.parent
  while (scope && !ts.isFunctionLike(scope) && !ts.isSourceFile(scope)) {
    scope = scope.parent
  }
  let found = null
  const visit = (node) => {
    if (
      ts.isVariableDeclaration(node) &&
      node.initializer &&
      node.end <= at.pos &&
      binds(node.name, identifier.text)
    ) {
      found = node.initializer
    }
    ts.forEachChild(node, visit)
  }
  if (scope) visit(scope)
  return found
}

/** `req.payload.findByID({ …, overrideAccess: false })`: a Local API call that applies the caller's access. */
const readsAsCaller = (call) =>
  isLocalApiCall(call) &&
  call.arguments.some(
    (argument) =>
      ts.isObjectLiteralExpression(argument) &&
      argument.properties.some(
        (property) =>
          ts.isPropertyAssignment(property) &&
          property.name.getText() === 'overrideAccess' &&
          property.initializer.kind === ts.SyntaxKind.FalseKeyword,
      ),
  )

/**
 * Whether a value in an answer is held as it was awaited, or is a Local API
 * result: either may be a document. An answer made for the caller is not.
 */
const holdsDocument = (node, at, depth = 0) => {
  if (depth > 4) return false
  let value = node
  let awaited = false
  while (value !== unwrap(value)) {
    if (ts.isAwaitExpression(value)) awaited = true
    value = value.expression
  }
  if (ts.isCallExpression(value)) {
    if (ANSWERS.has(calleeName(value) ?? '') || readsAsCaller(value)) {
      return false
    }
    return awaited || isLocalApiCall(value)
  }
  if (ts.isIdentifier(value)) {
    const initializer = declarationOf(value, at)
    return initializer ? holdsDocument(initializer, at, depth + 1) : false
  }
  return false
}

/** Whether an answer is one made for its caller, or a literal built of safe parts. */
const isSafeAnswer = (node, at, depth = 0) => {
  if (depth > 4) return false
  const value = unwrap(node)
  if (
    ts.isStringLiteralLike(value) ||
    ts.isNumericLiteral(value) ||
    value.kind === ts.SyntaxKind.NullKeyword ||
    value.kind === ts.SyntaxKind.TrueKeyword ||
    value.kind === ts.SyntaxKind.FalseKeyword
  ) {
    return true
  }
  if (ts.isCallExpression(value)) {
    return ANSWERS.has(calleeName(value) ?? '') || readsAsCaller(value)
  }
  if (
    ts.isBinaryExpression(value) &&
    (value.operatorToken.kind === ts.SyntaxKind.QuestionQuestionToken ||
      value.operatorToken.kind === ts.SyntaxKind.BarBarToken)
  ) {
    return (
      isSafeAnswer(value.left, at, depth + 1) &&
      isSafeAnswer(value.right, at, depth + 1)
    )
  }
  if (ts.isObjectLiteralExpression(value)) {
    return value.properties.every((property) => {
      if (ts.isSpreadAssignment(property)) {
        return isSafeAnswer(property.expression, at, depth + 1)
      }
      if (ts.isPropertyAssignment(property)) {
        return !holdsDocument(property.initializer, at)
      }
      if (ts.isShorthandPropertyAssignment(property)) {
        return !holdsDocument(property.name, at)
      }
      return true
    })
  }
  if (ts.isArrayLiteralExpression(value)) {
    return value.elements.every((element) =>
      ts.isSpreadElement(element)
        ? isSafeAnswer(element.expression, at, depth + 1)
        : !holdsDocument(element, at),
    )
  }
  if (ts.isIdentifier(value)) {
    const initializer = declarationOf(value, at)
    return initializer ? isSafeAnswer(initializer, at, depth + 1) : false
  }
  return false
}

/** True when `// answer:` stands on the call's line, or the line above its statement. */
const marked = (call, sf, lines) => {
  let statement = call
  while (statement.parent && !ts.isStatement(statement)) {
    statement = statement.parent
  }
  const from = sf.getLineAndCharacterOfPosition(statement.getStart(sf)).line
  const to = sf.getLineAndCharacterOfPosition(call.getStart(sf)).line
  for (let line = Math.max(0, from - 1); line <= to; line += 1) {
    if (MARKER.test(lines[line] ?? '')) return true
  }
  return false
}

/** The answers in one file that are neither made for the caller nor marked. */
const findingsIn = (text, file) => {
  if (!text.includes('.json(')) return []
  const sf = ts.createSourceFile(
    file,
    text,
    ts.ScriptTarget.Latest,
    true,
    file.endsWith('.tsx') ? ts.ScriptKind.TSX : ts.ScriptKind.TS,
  )
  const lines = text.split('\n')
  const findings = []
  const visit = (node) => {
    if (
      ts.isCallExpression(node) &&
      ts.isPropertyAccessExpression(node.expression) &&
      node.expression.name.text === 'json' &&
      ts.isIdentifier(node.expression.expression) &&
      ['NextResponse', 'Response'].includes(node.expression.expression.text)
    ) {
      const [answer] = node.arguments
      if (answer && !isSafeAnswer(answer, node) && !marked(node, sf, lines)) {
        const { line } = sf.getLineAndCharacterOfPosition(node.getStart(sf))
        findings.push(
          `${file}:${line + 1}: answers with ${answer.getText(sf).replace(/\s+/g, ' ').slice(0, 60)}: answer with readAsCaller or a projection, or say why it names no account (// answer: …)`,
        )
      }
    }
    ts.forEachChild(node, visit)
  }
  visit(sf)
  return findings
}

// The check's own rules, on the shapes it was written for.
const CASES = [
  [
    'a document written past access, returned whole',
    `const h = async (req) => { const registration = await req.payload.update({ collection: 'registrations', id: 1, data: {}, overrideAccess: true }); return Response.json(registration) }`,
    1,
  ],
  [
    'a document spread into the answer',
    `const h = async (req) => { const registration = await placeRegistration(req); return Response.json({ ...registration, checkoutUrl: null }) }`,
    1,
  ],
  [
    "a helper's result, returned whole",
    `const h = async (req) => Response.json(await allocateIncomingPayment({ req }))`,
    1,
  ],
  [
    'a Local API result held as a value',
    `const h = async (payload) => { const found = await payload.findByID({ collection: 'users', id: 1 }); return Response.json({ ok: true, user: found }) }`,
    1,
  ],
  [
    "a helper's awaited result, held as a value",
    `const h = async (req) => Response.json({ ok: true, registration: await placeRegistration(req) })`,
    1,
  ],
  [
    'a Local API result, destructured and held',
    `const h = async (req) => { const { docs } = await req.payload.find({ collection: 'registrations', overrideAccess: true }); return Response.json({ docs }) }`,
    1,
  ],
  [
    'a Local API result read with a fallback, held',
    `const h = async (req) => { const registration = await req.payload.findByID({ collection: 'registrations', id: 1 }).catch(() => null); return Response.json({ registration }) }`,
    1,
  ],
  [
    'a projection computed from fields',
    `const h = async (req) => { const { docs } = await req.payload.find({ collection: 'donations' }); return Response.json({ amounts: docs.map((d) => formatAmount(d.amount)), ok: Boolean(docs.length) }) }`,
    0,
  ],
  [
    'the document as the caller may read it',
    `const h = async (req) => Response.json(await readAsCaller(req, 'registrations', 1))`,
    0,
  ],
  [
    'a Local API read with the caller’s access',
    `const h = async (req) => Response.json(await req.payload.findByID({ collection: 'registrations', id: 1, overrideAccess: false, req, disableErrors: true }))`,
    0,
  ],
  [
    'a Local API read past access, returned whole',
    `const h = async (req) => Response.json(await req.payload.findByID({ collection: 'registrations', id: 1, overrideAccess: true }))`,
    1,
  ],
  [
    'a spread of the caller’s read, with a fallback',
    `const h = async (req, registration) => { const answer = (await readAsCaller(req, 'registrations', registration.id)) ?? (await checkInAnswer(req, registration.id)); return Response.json({ ...answer, checkoutUrl: null }) }`,
    0,
  ],
  [
    'a literal of plain values',
    `const h = async () => Response.json({ count: 2, ok: true }, { status: 201 })`,
    0,
  ],
  [
    'an answer its author vouches for',
    `const h = async (req) => {\n  // answer: the counts of what was imported, no document\n  return Response.json(await importRows(req))\n}`,
    0,
  ],
]
const failed = CASES.filter(
  ([, source, expected]) => findingsIn(source, 'case.ts').length !== expected,
).map(([name]) => name)
if (failed.length > 0) {
  console.error(
    `check-endpoint-answers: its own rules failed on: ${failed.join('; ')}`,
  )
  process.exit(2)
}

const sources = (dir, out = []) => {
  for (const entry of readdirSync(dir)) {
    if (['node_modules', 'dist', '.next', 'test', 'tests'].includes(entry))
      continue
    const path = join(dir, entry)
    if (statSync(path).isDirectory()) sources(path, out)
    else if (/\.tsx?$/.test(path) && !/\.(test|spec)\.tsx?$/.test(path))
      out.push(path)
  }
  return out
}

const roots = [
  ...packageDirs(ROOT).map((dir) => join(dir, 'src')),
  ...readdirSync(join(ROOT, 'apps')).map((app) =>
    join(ROOT, 'apps', app, 'src'),
  ),
].filter((dir) => {
  try {
    return statSync(dir).isDirectory()
  } catch {
    return false
  }
})

const findings = []
let answers = 0
for (const file of roots.flatMap((dir) => sources(dir))) {
  const rel = relative(ROOT, file)
  if (GENERATED.some((prefix) => rel.startsWith(prefix))) continue
  const text = readFileSync(file, 'utf8')
  answers += (text.match(/\b(?:Next)?Response\.json\(/g) ?? []).length
  findings.push(...findingsIn(text, rel))
}

console.log(
  `check-endpoint-answers: ${answers} answer(s), ${findings.length} finding(s)`,
)
for (const finding of findings) console.log(`  ${finding}`)
process.exit(findings.length > 0 ? 1 : 0)
