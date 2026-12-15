// Every string a visitor reads is a message in every platform locale, so a
// component never spells one out. This check parses each `.tsx` module a
// visitor's page can render and reports text a person would read that is
// written in the source: text between JSX tags; string literals given to
// the attributes and object properties that are read aloud or shown
// (`aria-label`, `alt`, `placeholder`, `title`, `label`, ...), including the
// branches of a conditional and the fallback of `??` or `||`; the argument
// of a toast or a message setter; the values of a constant named as a map
// of labels (`STATUS_LABELS`); and any other literal or template that reads as a
// phrase.
//
// The Payload admin's own components are read too: a module words them
// from its `<name>:` namespace through `useTranslation()` (a server
// component through the request's `i18n.t`), the way Payload's first-party
// plugins do, so a literal there is as much a finding as on a page. What it
// does not read: email and PDF templates (their messages are checked where
// they are rendered), generated shadcn primitives (regenerated, never
// edited; a wrapper supplies their labels), tests, stories and `dev/`
// fixtures. It reads `.tsx` only: a message an endpoint returns from a
// `.ts` module is outside it.
//
// A literal that is not language (a brand name, a unit, a key cap) is
// exempted where it stands with a `// ui-string: <reason>` comment on the
// same line or the line above, so the reason is reviewed with the code;
// above a constant of labels it covers the whole constant.
//
// A server component asks for its messages with the locale it was given,
// `getTranslations({ locale, namespace })`: without one next-intl reads the
// request locale, which only the `[locale]` layout sets, and where that
// layout has not run in the same render it reads request headers instead,
// making the route dynamic and finding no locale there. The same holds for
// `getFormatter`, `getNow` and `getTimeZone`, and for `getLocale`, which has
// no locale to be given and so is never called from a component. A call
// without a locale is reported, allowance or no.
//
// Modules written before the check are listed with their count in
// `ui-strings-allowance.json`. A count only falls: a module over its
// allowance fails, a module not listed is allowed none, and a module under
// its allowance fails until the allowance is lowered to match, so ground
// won is kept. `--lower` rewrites the file with the counts that fell.
// Raising a count is a decision, not a chore: the string belongs in a
// message.
//
// The generated `DialogContent` names its close control "Close" itself, so
// one rendered with that control on is a finding; `DialogBody` from
// `@pravahaone/ui/components/feedback/dialog-body` takes the name as a prop.
// sonner's `Toaster` names its close control "Close toast", in English,
// but draws it only when `closeButton` asks, and then takes the name in
// `toastOptions.closeButtonAriaLabel`; `ToastRegion` passes it, and is the
// only module that may render a `Toaster`: a second region draws every
// toast twice.
//
// `--list <part of a path>` prints every string in the modules it matches,
// allowance or no, and changes nothing: the worklist for emptying a module.
//
// `eslint-plugin-i18next`'s `no-literal-string` was weighed as its
// replacement and does not cover it: its include lists can name the
// attributes, properties and callees that are read, but nothing in it reads
// a constant of labels, asks for a locale on `getTranslations`, keeps one
// `Toaster` or reads a dialog's close control, and the falling count per
// module has no place in it.
//
// Usage: node tools/scripts/check-ui-strings.mjs [--lower | --list <path>]   (exit 1 on findings)

import { readFileSync, writeFileSync } from 'node:fs'
import { dirname, join, relative, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
// TypeScript 6.0's compiler API, which 7.1 does not export as `typescript`;
// move to 7.1's `typescript/ast` once that API is final.
import ts from 'typescript-6'

import { guardedWorkspaces, sourceFiles } from './lib/guarded.mjs'

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '../..')

const SKIP_DIRS = new Set([
  'node_modules',
  '.next',
  '.turbo',
  'dist',
  'dev',
  'tests',
  '__tests__',
  'email',
  'emails',
  'pdf',
  '(payload)',
])

/** Paths, relative to the root, that are read by no visitor or edited by no one. */
const SKIP_PATHS = [
  /^packages\/ui\/src\/components\/ui\//,
  // better-auth-ui's registry items, worded through the locale profile
  // builds from its messages.
  /^packages\/next\/src\/profile\/better-auth-ui\//,
  /^packages\/email\//,
  /^apps\/docs\//,
  // The admin's own slots, registered under `admin.components`.
  /^apps\/[^/]+\/src\/components\/Before(Login|Dashboard)\//,
  /\.(test|spec|stories)\.tsx$/,
]

/** The one module that mounts sonner's `Toaster`, named and themed. */
const TOAST_REGION = 'packages/ui/src/components/feedback/toast-region.tsx'

/** Attributes whose value a person reads or hears. */
const READ_ATTRIBUTES = new Set([
  'alt',
  'aria-description',
  'aria-label',
  'aria-placeholder',
  'aria-roledescription',
  'aria-valuetext',
  'description',
  'emptyLabel',
  'heading',
  'helpText',
  'label',
  'placeholder',
  'srLabel',
  'subtitle',
  'title',
])

/** Object properties that end up in front of a person: a command, a toast, a step. */
const READ_PROPERTIES = new Set([
  'description',
  'heading',
  'label',
  'message',
  'placeholder',
  'subtitle',
  'title',
])

/** Calls whose first argument is shown: a toast, or a state setter for a message. */
const SPOKEN_CALLS =
  /^(toast(\.\w+)?|set(Error|Message|Notice|Status(Message|Text)|Feedback))$/

const EXEMPT = /\bui-string:/

/** Two letters in a row, once character references (`&copy;`, `&nbsp;`) are set aside. */
const hasLanguage = (text) => /\p{L}{2,}/u.test(text.replace(/&#?\w+;/g, ''))

const tsxFiles = (dir) =>
  sourceFiles(dir, '**/*.tsx', { dot: false, skip: [...SKIP_DIRS] })

/** The string literals an expression can evaluate to, where that is plain to see. */
const getLiterals = (node, out = []) => {
  if (!node) return out
  if (ts.isStringLiteral(node) || ts.isNoSubstitutionTemplateLiteral(node)) {
    out.push(node)
  } else if (ts.isTemplateExpression(node)) {
    const text =
      node.head.text + node.templateSpans.map((s) => s.literal.text).join(' ')
    if (hasLanguage(text)) out.push(node)
  } else if (ts.isConditionalExpression(node)) {
    getLiterals(node.whenTrue, out)
    getLiterals(node.whenFalse, out)
  } else if (
    ts.isBinaryExpression(node) &&
    [
      ts.SyntaxKind.QuestionQuestionToken,
      ts.SyntaxKind.BarBarToken,
      ts.SyntaxKind.AmpersandAmpersandToken,
    ].includes(node.operatorToken.kind)
  ) {
    getLiterals(node.right, out)
    if (node.operatorToken.kind !== ts.SyntaxKind.AmpersandAmpersandToken) {
      getLiterals(node.left, out)
    }
  } else if (ts.isParenthesizedExpression(node)) {
    getLiterals(node.expression, out)
  }
  return out
}

/** A constant that maps a stored value to what a person reads: `STATUS_LABELS`, `methodNames`. */
const LABEL_MAP = /(labels?|names|titles|headings|captions)$/i

/** Reads as a phrase: a capital, then words. `'idle'` and `'px-4 py-2'` do not. */
const SENTENCE = /^\p{Lu}[\p{L}’']*[ ,.…!?].*\p{L}|^\p{Lu}\p{Ll}+…$/u

/** A string no visitor reads: a class list, a thrown error, a line for the console or the server's logger, a test id, a property's name. */
const isPlumbing = (node, tree) => {
  // A quoted key names a property, such as a library's message key; the
  // value beside it is what may be read.
  if (
    node.parent &&
    (ts.isPropertyAssignment(node.parent) ||
      ts.isPropertySignature(node.parent)) &&
    node.parent.name === node
  )
    return true
  for (let up = node.parent; up; up = up.parent) {
    if (ts.isImportDeclaration(up) || ts.isExportDeclaration(up)) return true
    if (ts.isThrowStatement(up) || ts.isNewExpression(up)) return true
    if (ts.isTypeNode(up)) return true
    if (
      ts.isJsxAttribute(up) &&
      /^(className|class|data-|id$|key$|href$|name$|type$)/.test(
        up.name.getText(tree),
      )
    )
      return true
    if (
      ts.isCallExpression(up) &&
      /^(cn|cva|clsx|console\.\w+|(\w+\.)*logger\.\w+|describe|it|test)$/.test(
        up.expression.getText(tree),
      )
    )
      return true
  }
  return false
}

const getNodeText = (node) =>
  ts.isTemplateExpression(node) ? node.getText() : (node.text ?? node.getText())

const ALLOWANCE_FILE = join(
  dirname(fileURLToPath(import.meta.url)),
  'ui-strings-allowance.json',
)
const allowance = JSON.parse(readFileSync(ALLOWANCE_FILE, 'utf8'))

/** next-intl server calls that leave the locale to the request. */
const unlocalized = []

/** The `next-intl/server` readers that take `{ locale }`, and the one that cannot. */
const LOCALE_READERS = new Set([
  'getFormatter',
  'getLocale',
  'getNow',
  'getTimeZone',
  'getTranslations',
])
const SERVER_INTL = /from ['"]next-intl\/server['"]/

/** Whether a call to a next-intl reader names its locale. */
const namesLocale = (call) => {
  const [first] = call.arguments
  if (!first || !ts.isObjectLiteralExpression(first)) return false
  return first.properties.some(
    (property) =>
      (ts.isPropertyAssignment(property) ||
        ts.isShorthandPropertyAssignment(property)) &&
      property.name.getText() === 'locale',
  )
}

/** Findings by module path. */
const found = new Map()

const roots = guardedWorkspaces(ROOT, 'ui-strings').map((dir) =>
  join(dir, 'src'),
)

for (const root of roots) {
  let files = []
  try {
    files = tsxFiles(root)
  } catch {
    continue
  }
  for (const file of files) {
    const path = relative(ROOT, file)
    if (SKIP_PATHS.some((pattern) => pattern.test(path))) continue
    const source = readFileSync(file, 'utf8')
    const lines = source.split('\n')
    const tree = ts.createSourceFile(
      file,
      source,
      ts.ScriptTarget.Latest,
      true,
      ts.ScriptKind.TSX,
    )

    // Whether `Toaster` here is sonner's.
    const sonnerToaster = tree.statements.some(
      (statement) =>
        ts.isImportDeclaration(statement) &&
        /\/sonner['"]$/.test(statement.moduleSpecifier.getText(tree)) &&
        /\bToaster\b/.test(statement.importClause?.getText(tree) ?? ''),
    )

    const reported = new Set()
    const report = (node, text) => {
      reported.add(node)
      const { line } = tree.getLineAndCharacterOfPosition(node.getStart(tree))
      if (EXEMPT.test(lines[line] ?? '') || EXEMPT.test(lines[line - 1] ?? ''))
        return
      const shown = text.replace(/\s+/g, ' ').trim().slice(0, 60)
      found.set(path, [
        ...(found.get(path) ?? []),
        `${path}:${line + 1}: "${shown}"`,
      ])
    }

    const visit = (node) => {
      if (ts.isJsxText(node)) {
        if (hasLanguage(node.text)) report(node, node.text)
      } else if (
        ts.isJsxExpression(node) &&
        node.parent &&
        (ts.isJsxElement(node.parent) || ts.isJsxFragment(node.parent))
      ) {
        for (const literal of getLiterals(node.expression)) {
          if (hasLanguage(getNodeText(literal)))
            report(literal, getNodeText(literal))
        }
      } else if (
        ts.isJsxAttribute(node) &&
        READ_ATTRIBUTES.has(node.name.getText(tree)) &&
        node.initializer
      ) {
        const value = ts.isJsxExpression(node.initializer)
          ? node.initializer.expression
          : node.initializer
        for (const literal of getLiterals(value)) {
          if (hasLanguage(getNodeText(literal)))
            report(literal, getNodeText(literal))
        }
      } else if (
        ts.isPropertyAssignment(node) &&
        READ_PROPERTIES.has(node.name.getText(tree))
      ) {
        for (const literal of getLiterals(node.initializer)) {
          if (hasLanguage(getNodeText(literal)))
            report(literal, getNodeText(literal))
        }
      } else if (
        ts.isCallExpression(node) &&
        SPOKEN_CALLS.test(node.expression.getText(tree))
      ) {
        for (const literal of getLiterals(node.arguments[0])) {
          if (hasLanguage(getNodeText(literal)))
            report(literal, getNodeText(literal))
        }
      }
      if (
        (ts.isJsxOpeningElement(node) || ts.isJsxSelfClosingElement(node)) &&
        node.tagName.getText(tree) === 'DialogContent' &&
        !node.attributes.properties.some(
          (attribute) =>
            ts.isJsxAttribute(attribute) &&
            attribute.name.getText(tree) === 'showCloseButton' &&
            attribute.initializer?.getText(tree) === '{false}',
        )
      ) {
        // The generated dialog names its own close control in English.
        report(node, 'Close (the generated DialogContent; use DialogBody)')
      }
      if (
        (ts.isJsxOpeningElement(node) || ts.isJsxSelfClosingElement(node)) &&
        node.tagName.getText(tree) === 'Toaster'
      ) {
        const attribute = (name) =>
          node.attributes.properties.find(
            (property) =>
              ts.isJsxAttribute(property) &&
              property.name.getText(tree) === name,
          )
        if (sonnerToaster && path !== TOAST_REGION) {
          // A second region draws every toast twice.
          report(node, 'Toaster (the site has one region: ToastRegion)')
        } else if (
          sonnerToaster &&
          attribute('closeButton') &&
          !attribute('toastOptions')
            ?.getText(tree)
            .includes('closeButtonAriaLabel')
        ) {
          // sonner names the close control in English, drawn only when asked
          // for; asked for, it takes its name in `toastOptions`.
          report(
            node,
            'Close toast (sonner; give toastOptions.closeButtonAriaLabel)',
          )
        }
      }
      if (
        ts.isVariableDeclaration(node) &&
        LABEL_MAP.test(node.name.getText(tree)) &&
        node.initializer &&
        ts.isObjectLiteralExpression(node.initializer)
      ) {
        // An exemption above the constant covers every value in it.
        const { line } = tree.getLineAndCharacterOfPosition(node.getStart(tree))
        const exempt =
          EXEMPT.test(lines[line] ?? '') || EXEMPT.test(lines[line - 1] ?? '')
        for (const property of node.initializer.properties) {
          if (!ts.isPropertyAssignment(property)) continue
          for (const literal of getLiterals(property.initializer)) {
            if (exempt) reported.add(literal)
            else if (
              hasLanguage(getNodeText(literal)) &&
              !reported.has(literal)
            )
              report(literal, getNodeText(literal))
          }
        }
      }
      if (
        ts.isTemplateExpression(node) &&
        SENTENCE.test(
          node.head.text +
            node.templateSpans.map((span) => `0${span.literal.text}`).join(''),
        ) &&
        !reported.has(node) &&
        !isPlumbing(node, tree)
      ) {
        report(node, node.getText(tree))
      }
      if (
        (ts.isStringLiteral(node) ||
          ts.isNoSubstitutionTemplateLiteral(node)) &&
        SENTENCE.test(node.text) &&
        !reported.has(node) &&
        !isPlumbing(node, tree)
      ) {
        report(node, node.text)
      }
      if (
        ts.isCallExpression(node) &&
        ts.isIdentifier(node.expression) &&
        LOCALE_READERS.has(node.expression.text) &&
        SERVER_INTL.test(source) &&
        !namesLocale(node)
      ) {
        const { line } = tree.getLineAndCharacterOfPosition(node.getStart(tree))
        unlocalized.push(`${path}:${line + 1}: ${node.getText(tree)}`)
      }
      ts.forEachChild(node, visit)
    }
    visit(tree)
  }
}

const listAt = process.argv.indexOf('--list')
if (listAt !== -1) {
  const part = process.argv[listAt + 1] ?? ''
  for (const [path, strings] of found) {
    if (!path.includes(part)) continue
    console.log(`${path} (${strings.length})`)
    for (const string of strings) console.log(string)
  }
  process.exit(0)
}

const over = []
const under = []
for (const [path, strings] of found) {
  const allowed = allowance[path] ?? 0
  if (strings.length > allowed) over.push({ allowed, path, strings })
  else if (strings.length < allowed) under.push(path)
}
for (const path of Object.keys(allowance)) {
  if (!found.has(path)) under.push(path)
}

if (process.argv.includes('--lower')) {
  const lowered = {}
  for (const path of Object.keys(allowance).sort()) {
    const count = Math.min(allowance[path], found.get(path)?.length ?? 0)
    if (count > 0) lowered[path] = count
  }
  writeFileSync(ALLOWANCE_FILE, `${JSON.stringify(lowered, null, 2)}\n`)
  under.length = 0
}

const remaining =
  Object.keys(allowance).length -
  under.filter((path) => !found.has(path)).length

if (unlocalized.length > 0) {
  console.error(
    'check-ui-strings: a next-intl server reader without a locale reads the request locale, which only the [locale] layout sets; pass { locale } (getLocale cannot be given one, so take the locale as a prop):',
  )
  for (const place of unlocalized) console.error(`  ${place}`)
  process.exitCode = 1
}

if (over.length > 0 || under.length > 0) {
  for (const { allowed, path, strings } of over) {
    console.error(
      `check-ui-strings: ${path} has ${strings.length} string(s) written in the component, ${allowed} allowed:`,
    )
    for (const finding of strings) console.error(`  ${finding}`)
  }
  if (over.length > 0) {
    console.error(
      '\nMove each into the package\'s messages/ in every platform locale, or mark a literal that is not language with "// ui-string: <reason>".',
    )
  }
  for (const path of under) {
    console.error(
      `check-ui-strings: ${path} is under its allowance (${found.get(path)?.length ?? 0} of ${allowance[path]}); run with --lower to keep the ground`,
    )
  }
  process.exitCode = 1
} else if (unlocalized.length === 0) {
  const total = [...found.values()].reduce((sum, list) => sum + list.length, 0)
  console.log(
    `check-ui-strings: 0 findings; ${total} string(s) in ${remaining} module(s) still under allowance`,
  )
}
