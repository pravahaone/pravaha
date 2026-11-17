// A link is announced as a link. Base UI's `Button` gives whatever it
// renders `role="button"` when `nativeButton={false}`, anchors included, so
// a `Button` whose `render` is a `Link` or an `<a>` reads to a screen reader
// as a button that navigates. A link that looks like a button is the link
// itself with `buttonVariants(...)`. The registry's pagination links
// (`PaginationLink`, `PaginationPrevious`, `PaginationNext`) are built the
// same way and are not used outside the registry. What is not seen: a
// `render` given through a variable, or a component of another file that
// passes `nativeButton={false}` on.
//
// Two restricted-syntax selectors say the same, and were weighed: the
// linter takes one restricted-syntax list per file, and a later
// config that sets its own (the tiers' `process.env` rule, an app's route
// rule) replaces an earlier one without a word, so a selector shared from
// `@pravahaone/oxlint-config` would go unread wherever another layer sets one.
// A rule of its own would be a local lint plugin for one rule.
//
// Generated code is not checked: the shadcn registry under
// `packages/ui/src/components/ui/` and better-auth-ui's copies under
// `packages/next/src/profile/better-auth-ui/` are regenerated, never edited.
//
// Usage: node tools/scripts/check-link-roles.mjs   (exit 1 on findings)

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
const LINK_TAGS = new Set(['a', 'Link'])
const REGISTRY_LINKS = new Set([
  'PaginationLink',
  'PaginationNext',
  'PaginationPrevious',
])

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

const roots = guardedWorkspaces(ROOT, 'link-roles')
  .map((dir) => join(dir, 'src'))
  .filter((dir) => {
    try {
      return statSync(dir).isDirectory()
    } catch {
      return false
    }
  })

const tagName = (node) =>
  ts.isJsxElement(node)
    ? node.openingElement.tagName.getText()
    : ts.isJsxSelfClosingElement(node)
      ? node.tagName.getText()
      : undefined

const findings = []

for (const file of roots.flatMap((dir) => sources(dir))) {
  const path = relative(ROOT, file)
  if (GENERATED.some((prefix) => path.startsWith(prefix))) continue
  const text = readFileSync(file, 'utf8')
  if (!text.includes('nativeButton') && !text.includes('Pagination')) continue
  const tree = ts.createSourceFile(
    file,
    text,
    ts.ScriptTarget.Latest,
    true,
    ts.ScriptKind.TSX,
  )
  const at = (node) =>
    `${path}:${tree.getLineAndCharacterOfPosition(node.getStart()).line + 1}`

  const visit = (node) => {
    if (
      ts.isImportDeclaration(node) &&
      node.moduleSpecifier.getText().includes('components/ui/pagination')
    ) {
      for (const element of node.importClause?.namedBindings?.elements ?? []) {
        const imported = (element.propertyName ?? element.name).getText()
        if (REGISTRY_LINKS.has(imported)) {
          findings.push(
            `${at(element)}: ${imported} renders a page link as a button; use Link with buttonVariants`,
          )
        }
      }
    }
    if (ts.isJsxOpeningElement(node) || ts.isJsxSelfClosingElement(node)) {
      const attributes = node.attributes.properties.filter(ts.isJsxAttribute)
      const nativeFalse = attributes.some(
        (attribute) =>
          attribute.name.getText() === 'nativeButton' &&
          attribute.initializer?.getText().replace(/\s/g, '') === '{false}',
      )
      const render = attributes.find(
        (attribute) => attribute.name.getText() === 'render',
      )
      const rendered =
        render?.initializer && ts.isJsxExpression(render.initializer)
          ? render.initializer.expression
          : undefined
      const renderedTag = rendered
        ? tagName(
            ts.isParenthesizedExpression(rendered)
              ? rendered.expression
              : rendered,
          )
        : undefined
      if (nativeFalse && renderedTag && LINK_TAGS.has(renderedTag)) {
        findings.push(
          `${at(node)}: ${node.tagName.getText()} renders a ${renderedTag} with nativeButton={false}, which gives it a button's role; use ${renderedTag} with buttonVariants`,
        )
      }
    }
    ts.forEachChild(node, visit)
  }
  visit(tree)
}

for (const finding of findings) console.error(`check-link-roles: ${finding}`)
console.log(
  `check-link-roles: ${findings.length} finding(s)${findings.length ? '' : '; every link is announced as a link'}`,
)
process.exit(findings.length ? 1 : 0)
