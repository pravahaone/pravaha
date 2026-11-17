#!/usr/bin/env node
// Holds the access rules where a test of one config cannot: in the source.
//
// 1. **No access check reads a designation.** A designation says who
//    someone is and grants nothing. A file that asks the
//    access layer anything and also reads `designations` is a finding.
//
// 2. **Every route handler says who may call it.** Payload's `baseAccess`
//    (deny-by-default access) covers collections and globals, and neither an endpoint
//    nor a Next route handler: each is as open as its own code leaves it.
//    An endpoint a config mounts, a plugin's included, is named in the
//    site's `access-endpoints.json` and held by `payload access:check`
//    against the built config. A route handler is held by no config, so
//    every `route.ts` or `route.tsx` under an app is listed in that app's
//    `access-routes.json`, in the same words:
//
//      "<file> <METHOD> <path>": "<who>"
//
//    where `<who>` is a capability (`reservation.checkInGuestsAt`) or one of:
//      public     anyone; say why after a dash
//      signed-in  any account, acting on its own records
//      owner      the account the record belongs to, or the module's staff
//      token      whoever holds an unguessable, expiring link
//      signature  a webhook whose body the sender signed
//      cron       the scheduler's bearer secret, or a superuser
//    A handler that is not listed is a finding; so is a listed one that no
//    longer exists. `--endpoints` prints what was found, with the guard
//    words seen in each file, to help fill the list in.
//
// That every collection names its four operations and is registered with
// deny-by-default access is held for the app's whole config by
// `apps/starter/test/int/access-deny-by-default.int.spec.ts`, and that each operation's
// rule declares what it is by `payload access:check` in the app's
// `pnpm check`; both read the built config and so see what a
// plugin brings. Neither is repeated here.
//
// Usage: node tools/scripts/check-access.mjs [--endpoints]   (exit 1 on findings)
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs'
import { dirname, join, relative, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import ts from 'typescript'

import { packageDirs } from './lib/guarded.mjs'

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '../..')
/** Where a route handler is listed: beside its app. */
const listFor = (key) =>
  join(ROOT, 'apps', /^apps\/([^/]+)\//.exec(key)[1], 'access-routes.json')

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

const WHO = new Set([
  'cron',
  'owner',
  'public',
  'signature',
  'signed-in',
  'token',
])
const CAPABILITY = /^[a-z][a-z0-9-]*\.[a-zA-Z][a-zA-Z0-9]*$/

const walk = (dir, out = []) => {
  if (!existsSync(dir)) return out
  for (const name of readdirSync(dir)) {
    if (SKIP_DIRS.has(name)) continue
    const path = join(dir, name)
    if (statSync(path).isDirectory()) walk(path, out)
    else if (/\.(ts|tsx)$/.test(name) && !name.endsWith('.d.ts')) out.push(path)
  }
  return out
}

const rel = (file) => relative(ROOT, file)

const files = [
  ...packageDirs(ROOT).flatMap((dir) => walk(dir)),
  ...walk(join(ROOT, 'apps')),
].filter((file) => !rel(file).includes('payload-types'))

const findings = []
const endpoints = new Map()

const textOf = (node) =>
  ts.isStringLiteral(node) || ts.isNoSubstitutionTemplateLiteral(node)
    ? node.text
    : null

for (const file of files) {
  const text = readFileSync(file, 'utf8')
  const path = rel(file)
  const inAccessLayer = path.startsWith('packages/core/src/access/')
  const isRoute = /\/src\/app\/.*\/route\.tsx?$/.test(path)
  const mentionsDesignations = text.includes('designations')
  if (!isRoute && !mentionsDesignations) continue

  const sf = ts.createSourceFile(file, text, ts.ScriptTarget.Latest, true)
  let asksAccessLayer = false
  const designationReads = []

  const visit = (node) => {
    if (
      ts.isImportDeclaration(node) &&
      /^@pravahaone\/core\/access$|\/access(\/|$)/.test(
        textOf(node.moduleSpecifier) ?? '',
      )
    ) {
      asksAccessLayer = true
    }

    // 1. A read of `designations`.
    if (
      ts.isPropertyAccessExpression(node) &&
      node.name.text === 'designations'
    ) {
      const { line } = sf.getLineAndCharacterOfPosition(node.getStart())
      designationReads.push(line + 1)
    }

    ts.forEachChild(node, visit)
  }
  visit(sf)

  // 2. A Next route handler: each exported HTTP method.
  if (isRoute) {
    for (const statement of sf.statements) {
      const exported = statement.modifiers?.some(
        (modifier) => modifier.kind === ts.SyntaxKind.ExportKeyword,
      )
      if (!exported) continue
      const names = []
      if (ts.isFunctionDeclaration(statement) && statement.name) {
        names.push(statement.name.text)
      } else if (ts.isVariableStatement(statement)) {
        for (const declaration of statement.declarationList.declarations) {
          if (ts.isIdentifier(declaration.name))
            names.push(declaration.name.text)
        }
      }
      const route = path
        .replace(/^apps\/[^/]+\/src\/app/, '')
        .replace(/\/route\.tsx?$/, '')
        .replace(/\/\([^)]*\)/g, '')
      for (const name of names) {
        if (/^(GET|POST|PUT|PATCH|DELETE|HEAD|OPTIONS)$/.test(name)) {
          endpoints.set(`${path} ${name} ${route || '/'}`, text)
        }
      }
    }
  }

  if (asksAccessLayer && !inAccessLayer) {
    for (const line of designationReads) {
      findings.push(
        `${path}:${line}  reads \`designations\` in a file that asks the access layer: a designation grants nothing`,
      )
    }
  }
}

// ── 2. The route lists ──────────────────────────────────────────────────
const LIST_PATHS = readdirSync(join(ROOT, 'apps'))
  .map((app) => join(ROOT, 'apps', app, 'access-routes.json'))
  .filter((path) => existsSync(path))
/** Each list's keys, by the file that holds them. */
const lists = new Map(
  LIST_PATHS.map((path) => [path, JSON.parse(readFileSync(path, 'utf8'))]),
)
const listed = Object.assign({}, ...lists.values())

if (process.argv.includes('--endpoints')) {
  const HINTS = [
    'userCan',
    'userCanAll',
    'userIsSuperuser',
    'checkInGuestsAt',
    'canChangeBookings',
    'canWorkPaymentsInbox',
    'req.user',
    'cronSecret',
    'runJobsAccess',
    'constructEvent',
    'verifyTurnstile',
    'token',
  ]
  for (const [key, text] of [...endpoints.entries()].sort()) {
    const seen = HINTS.filter((hint) => text.includes(hint))
    console.log(
      `${key}\n    listed: ${listed[key] ?? '—'}\n    sees: ${seen.join(', ') || '(nothing)'}`,
    )
  }
  process.exit(0)
}

for (const key of [...endpoints.keys()].sort()) {
  const who = listed[key]
  if (who === undefined) {
    findings.push(`${key}  is not in ${rel(listFor(key))}: say who may call it`)
    continue
  }
  const word = String(who)
    .split(/\s+[—-]\s+/)[0]
    .trim()
  const parts = word.split(/\s*\+\s*/)
  const valid = parts.every((part) => WHO.has(part) || CAPABILITY.test(part))
  if (!valid) {
    findings.push(
      `${key}  is listed as "${who}": not a capability or one of ${[...WHO].sort().join(', ')}`,
    )
  } else if (word === 'public' && !/\s[—-]\s+\S/.test(String(who))) {
    findings.push(`${key}  is listed as public: say why after a dash`)
  }
}
for (const [path, list] of lists) {
  for (const key of Object.keys(list)) {
    if (key.startsWith('//')) continue
    if (listFor(key) !== path) {
      findings.push(
        `${key}  is in ${rel(path)}: it belongs in ${rel(listFor(key))}`,
      )
    } else if (!endpoints.has(key)) {
      findings.push(`${key}  is in ${rel(path)} and no longer exists`)
    }
  }
}

for (const finding of findings) console.log(finding)
console.log(
  `check-access: ${findings.length === 0 ? '0 findings' : 'FAILED'}; ${endpoints.size} route handler(s) listed with who may call them`,
)
process.exit(findings.length === 0 ? 0 : 1)
