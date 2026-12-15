// A server names what it refused and the page words it. A request
// to `/api/*` carries no page language, so a sentence written on the server
// is English whoever reads it. This check holds both halves of the rule.
//
// The server's half, in every module's `src` outside its pages, admin
// components, mail and PDF templates: an `APIError`, a `PricingError`, or a
// `Response.json({ error | message })` whose text is a sentence is a
// finding. The sentence belongs in `createRefusalError(status, key, sentence, values)`
// or `createRefusalResponse(...)` from `@pravahaone/shared/payload` (core's
// `./refusals` re-exports them), which send the message key beside it. The status makes no difference: a member reads a
// 500 too. Two things are not findings:
//
//   - a file only staff reach, which says so near its top:
//       // server-strings: staff — <why only staff reach this>
//     Its sentences reach the panel as they stand, in English, though the
//     panel is in each user's language; one it should word is `req.t` of
//     a key in the plugin's `translations/`, as a field's validator's is.
//     `unread` is a file whose answers no page shows, with the reason.
//   - a sentence no page shows, marked where it stands, on its line or the
//     line above the statement:
//       // server-string: <reason>
//
// Every key given to `createRefusalError` or `createRefusalResponse`, and to the sign-in
// refusals built on them (`requireUser`, `createSignInRequiredResponse`), must be a
// message in the module's `messages/en.json` (`check-locales` holds the other locales to
// English), and the values given must be the arguments that message takes.
//
// The page's half, in every `.tsx` and `.ts` of `@pravahaone/next`, the
// sections, and under an opted-in app's `src` outside the admin:
// reading a sentence out of a response is a finding: `body.message`,
// `data.error`, `errors[0].message`. `formatRefusalMessage` from
// `@pravahaone/shared` (through a module's `useRefusalMessage`) takes the
// parsed body and the caller's own failure sentence, and never shows the
// server's. This half is a tripwire by name (`body`, `data`, `json`,
// `parsed`, `payload`, anything through `errors`), not a proof.
//
// Code older than the check is listed with its count in
// `server-strings-allowance.json`, by package. A count only falls, as in
// `check-ui-strings`: over it fails, under it fails until `--lower` records
// the fall, and a package not listed is allowed none.
//
// `--list <part of a path>` prints every finding in the files it matches,
// allowance or no, and changes nothing.
//
// Usage: node tools/scripts/check-server-strings.mjs [--lower | --list <path>]   (exit 1 on findings)

import { existsSync, readFileSync, writeFileSync } from 'node:fs'
import { basename, dirname, join, relative, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
// TypeScript 6.0's compiler API, which 7.1 does not export as `typescript`;
// move to 7.1's `typescript/ast` once that API is final.
import ts from 'typescript-6'

import {
  guardedApps,
  guardedPackages,
  packageDirs,
  sourceFiles,
} from './lib/guarded.mjs'

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '../..')
const ALLOWANCE_PATH = join(ROOT, 'tools/scripts/server-strings-allowance.json')

const SKIP_DIRS = new Set([
  '.next',
  '.turbo',
  'dev',
  'dist',
  'node_modules',
  'test',
  'tests',
  '__tests__',
])

/** Parts of a module that are neither an endpoint's answer nor a page. */
const NOT_SERVER = /\/src\/(ui|client|admin|email|emails|pdf|sms)\//
const ADMIN_APP = /\/\(payload\)\/|\/admin\//

const walk = (dir) =>
  sourceFiles(dir, '**/*.{ts,tsx}', { skip: [...SKIP_DIRS] }).filter(
    (file) => !/\.(test|spec|stories)\./.test(file) && !file.endsWith('.d.ts'),
  )

const packages = guardedPackages(ROOT).filter((dir) =>
  existsSync(join(dir, 'src')),
)
const apps = guardedApps(ROOT, 'server-strings')

const isSentence = (node) => {
  if (ts.isStringLiteralLike(node)) return /\s/.test(node.text.trim())
  if (ts.isTemplateExpression(node)) return true
  // A variable, a call, a concatenation: text the check cannot read, so it
  // is held to the rule too.
  return !ts.isNumericLiteral(node) && node.kind !== ts.SyntaxKind.NullKeyword
}

const getLine = (sf, pos) => sf.getLineAndCharacterOfPosition(pos).line

/** True when `// server-string:` stands on the node's line, or the line above its statement. */
const isMarked = (sf, lines, node) => {
  let statement = node
  while (statement.parent && !ts.isStatement(statement))
    statement = statement.parent
  const first = getLine(sf, statement.getStart())
  const last = getLine(sf, node.getEnd())
  for (let line = Math.max(0, first - 1); line <= last; line += 1) {
    if (/(\/\/|\/\*)\s*server-string:\s*\S/.test(lines[line] ?? '')) return true
  }
  return false
}

const getPragma = (text) => {
  const head = text.split('\n').slice(0, 60).join('\n')
  const match = head.match(
    /\/\/\s*server-strings:\s*(staff|unread)\b\s*[—-]\s*\S/,
  )
  return match ? match[1] : null
}

const findings = []
const report = (file, sf, node, what) => {
  const { line, character } = sf.getLineAndCharacterOfPosition(node.getStart())
  findings.push({
    file: relative(ROOT, file),
    line: line + 1,
    column: character + 1,
    what,
  })
}

// ---------------------------------------------------------------- messages

const getMessagesFor = new Map()
const messageFor = (key) => {
  const [module] = key.split('.')
  if (!getMessagesFor.has(module)) {
    const dir = packageDirs(ROOT).find((dir) => basename(dir) === module)
    const path = dir && join(dir, 'messages/en.json')
    getMessagesFor.set(
      module,
      path && existsSync(path) ? JSON.parse(readFileSync(path, 'utf8')) : null,
    )
  }
  let value = getMessagesFor.get(module)
  for (const part of key.split('.')) {
    if (value === null || typeof value !== 'object') return undefined
    value = value[part]
  }
  return typeof value === 'string' ? value : undefined
}

/** The argument names of an ICU message, nested `plural`/`select` branches included. */
const getArguments = (message) => {
  const names = new Set()
  for (const match of message.matchAll(/\{\s*([A-Za-z_]\w*)\s*(?=[,}])/g))
    names.add(match[1])
  return names
}

// ------------------------------------------------------------ server half

/** The module that defines the refusal constructors and passes keys through them. */
const CONSTRUCTORS = /packages[\\/]shared[\\/]src[\\/]payload[\\/]refusals\.ts$/

const checkServerFile = (file) => {
  const text = readFileSync(file, 'utf8')
  if (
    !/APIError|PricingError|Response\.json|createRefusalError\(|createRefusalResponse\(|requireUser\(|createSignInRequiredResponse\(/.test(
      text,
    )
  )
    return
  const sf = ts.createSourceFile(file, text, ts.ScriptTarget.Latest, true)
  const lines = text.split('\n')
  const excused = getPragma(text) !== null

  const visit = (node) => {
    if (ts.isNewExpression(node) && ts.isIdentifier(node.expression)) {
      const name = node.expression.text
      const [first] = node.arguments ?? []
      if (
        (name === 'APIError' || name === 'PricingError') &&
        first &&
        isSentence(first)
      ) {
        if (!excused && !isMarked(sf, lines, node)) {
          report(
            file,
            sf,
            node,
            `new ${name}(…) with a sentence and no message key`,
          )
        }
      }
    }

    if (ts.isCallExpression(node)) {
      const callee = node.expression.getText(sf)

      if (callee === 'Response.json') {
        const [body] = node.arguments
        if (body && ts.isObjectLiteralExpression(body)) {
          const property = body.properties.find(
            (candidate) =>
              ts.isPropertyAssignment(candidate) &&
              /^(error|message)$/.test(candidate.name.getText(sf)),
          )
          if (
            property &&
            isSentence(property.initializer) &&
            !excused &&
            !isMarked(sf, lines, node)
          ) {
            report(
              file,
              sf,
              node,
              `Response.json({ ${property.name.getText(sf)} }) with a sentence and no message key`,
            )
          }
        }
      }

      if (
        callee === 'requireUser' ||
        callee === 'createSignInRequiredResponse'
      ) {
        const keyNode = node.arguments[callee === 'requireUser' ? 1 : 0]
        if (!keyNode || !ts.isStringLiteralLike(keyNode)) {
          if (!CONSTRUCTORS.test(file))
            report(
              file,
              sf,
              node,
              `${callee}(…) whose key is not a literal, so it cannot be checked`,
            )
        } else if (messageFor(keyNode.text) === undefined) {
          report(
            file,
            sf,
            keyNode,
            `no message "${keyNode.text}" in its module's messages/en.json`,
          )
        }
      }

      if (
        callee === 'createRefusalError' ||
        callee === 'createRefusalResponse'
      ) {
        const [, keyNode, , last] = node.arguments
        if (!keyNode || !ts.isStringLiteralLike(keyNode)) {
          // The constructors' own module passes its callers' keys through.
          if (CONSTRUCTORS.test(file)) return ts.forEachChild(node, visit)
          report(
            file,
            sf,
            node,
            `${callee}(…) whose key is not a literal, so it cannot be checked`,
          )
        } else {
          const message = messageFor(keyNode.text)
          if (message === undefined) {
            report(
              file,
              sf,
              keyNode,
              `no message "${keyNode.text}" in its module's messages/en.json`,
            )
          } else {
            let valuesNode = callee === 'createRefusalError' ? last : undefined
            if (
              callee === 'createRefusalResponse' &&
              last &&
              ts.isObjectLiteralExpression(last)
            ) {
              const values = last.properties.find(
                (candidate) =>
                  ts.isPropertyAssignment(candidate) &&
                  candidate.name.getText(sf) === 'values',
              )
              valuesNode = values?.initializer
            }
            const wanted = getArguments(message)
            if (valuesNode && !ts.isObjectLiteralExpression(valuesNode)) {
              report(
                file,
                sf,
                valuesNode,
                `${callee}(…) whose values are not written out, so they cannot be checked`,
              )
            } else {
              const given = new Set(
                (valuesNode?.properties ?? []).map((property) =>
                  property.name?.getText(sf),
                ),
              )
              for (const name of wanted) {
                if (!given.has(name))
                  report(
                    file,
                    sf,
                    keyNode,
                    `"${keyNode.text}" takes {${name}}, which is not given`,
                  )
              }
              for (const name of given) {
                if (!wanted.has(name))
                  report(
                    file,
                    sf,
                    keyNode,
                    `"${keyNode.text}" is given ${name}, which it does not take`,
                  )
              }
            }
          }
        }
      }
    }

    ts.forEachChild(node, visit)
  }
  visit(sf)
}

// -------------------------------------------------------------- page half

const BODY_NAMES = /^(body|data|json|parsed|payload)$/

const rootIdentifier = (node) => {
  let current = node
  while (
    ts.isPropertyAccessExpression(current) ||
    ts.isElementAccessExpression(current) ||
    ts.isNonNullExpression(current) ||
    ts.isParenthesizedExpression(current)
  ) {
    current = current.expression
  }
  return ts.isIdentifier(current) ? current.text : null
}

const checkPageFile = (file) => {
  const text = readFileSync(file, 'utf8')
  if (!/\.message|\.error/.test(text)) return
  const sf = ts.createSourceFile(file, text, ts.ScriptTarget.Latest, true)
  const lines = text.split('\n')

  const visit = (node) => {
    if (
      ts.isPropertyAccessExpression(node) &&
      /^(message|error)$/.test(node.name.text)
    ) {
      // `x.error.message` is reported once, at the outer access.
      const inner =
        ts.isPropertyAccessExpression(node.parent) &&
        node.parent.expression === node &&
        /^(message|error)$/.test(node.parent.name.text)
      const source = node.expression.getText(sf)
      const root = rootIdentifier(node.expression)
      const fromBody =
        (root !== null && BODY_NAMES.test(root)) || /\berrors\b/.test(source)
      // `payload.logger.error(…)` calls a method; it reads nothing.
      const called =
        ts.isCallExpression(node.parent) && node.parent.expression === node
      if (fromBody && !inner && !called && !isMarked(sf, lines, node)) {
        report(
          file,
          sf,
          node,
          `${node.getText(sf).replace(/\s+/g, ' ')} reads a sentence out of a response; use formatRefusalMessage`,
        )
      }
    }

    ts.forEachChild(node, visit)
  }
  visit(sf)
}

// ------------------------------------------------------------------- run

for (const dir of packages) {
  for (const file of walk(join(dir, 'src'))) {
    const path = file.replaceAll('\\', '/')
    if (/\/packages\/next\/src\//.test(path)) checkPageFile(file)
    else if (!NOT_SERVER.test(path)) checkServerFile(file)
  }
}
for (const dir of apps) {
  for (const file of walk(join(dir, 'src'))) {
    const path = file.replaceAll('\\', '/')
    if (!ADMIN_APP.test(path)) checkPageFile(file)
  }
}

const getGroup = (file) => file.split('/').slice(0, 2).join('/')
const counts = {}
for (const finding of findings)
  counts[getGroup(finding.file)] = (counts[getGroup(finding.file)] ?? 0) + 1

const args = process.argv.slice(2)

if (args[0] === '--list') {
  const part = args[1] ?? ''
  const listed = findings.filter((finding) => finding.file.includes(part))
  for (const finding of listed)
    console.log(
      `${finding.file}:${finding.line}:${finding.column}  ${finding.what}`,
    )
  console.log(
    `check-server-strings --list: ${listed.length} finding(s) matching "${part}"`,
  )
  process.exit(0)
}

const allowance = existsSync(ALLOWANCE_PATH)
  ? JSON.parse(readFileSync(ALLOWANCE_PATH, 'utf8'))
  : {}

if (args[0] === '--lower') {
  const lowered = {}
  for (const [group, allowed] of Object.entries(allowance)) {
    const now = counts[group] ?? 0
    if (now > allowed) {
      console.error(
        `${group}: ${now} finding(s), over its allowance of ${allowed}; --lower only lowers`,
      )
      process.exit(1)
    }
    if (now > 0) lowered[group] = now
  }
  writeFileSync(ALLOWANCE_PATH, `${JSON.stringify(lowered, null, 2)}\n`)
  console.log('check-server-strings: allowance lowered')
  process.exit(0)
}

let failed = false
const groups = new Set([...Object.keys(counts), ...Object.keys(allowance)])
for (const group of [...groups].sort()) {
  const now = counts[group] ?? 0
  const allowed = allowance[group] ?? 0
  if (now > allowed) {
    failed = true
    for (const finding of findings.filter(
      (candidate) => getGroup(candidate.file) === group,
    )) {
      console.error(
        `${finding.file}:${finding.line}:${finding.column}  ${finding.what}`,
      )
    }
    console.error(`${group}: ${now} finding(s), allowed ${allowed}`)
  } else if (now < allowed) {
    failed = true
    console.error(
      `${group}: ${now} finding(s), under its allowance of ${allowed}; run with --lower to keep the ground won`,
    )
  }
}

const under = Object.entries(allowance).reduce(
  (sum, [, allowed]) => sum + allowed,
  0,
)
console.log(
  `check-server-strings: ${failed ? 'FAILED' : '0 findings'}; ${under} sentence(s) in ${Object.keys(allowance).length} package(s) still under allowance`,
)
process.exit(failed ? 1 : 0)
