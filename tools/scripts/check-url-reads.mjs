// A page that reads its query reads it on the server, from `searchParams`,
// and hands the values to the components that need them. Read in the
// browser with `useSearchParams()`, the component must sit behind a
// Suspense boundary on a prerendered page, and the prerendered placeholder
// and the browser's first render can disagree while it hydrates.
//
// The components in `ALLOWED` read the query in the browser because they
// change it themselves, or a checkout returns to them, on a page worth
// prerendering; each names why. The address read past the router
// (`location.search`, `location.href`, `document.URL`; assigning
// `location.href` navigates and is no read) follows no navigation and
// differs between the server's render and the browser's first, so it is
// refused but for `PAST_THE_ROUTER`, where each names why. Both lists may
// only fall: a new use is refused, and a use that has gone must be taken
// off its list. The generated better-auth-ui items are not read: they read
// `window.location.search` three times (the reset-password token twice,
// the auth result once) and are regenerated, never edited. What is not
// seen: an address that reaches a module through a variable or a hook of
// another package, such as `new URL(href)` given one.
//
// The browser half is two `no-restricted-syntax` selectors, and stays a
// script: the linter takes one restricted-syntax list per file, and a
// later config that sets its own (the tiers' `process.env` rule, an app's
// route rule) replaces an earlier one without a word; and an allowance
// there is a disable comment at the use, which no list counts.
//
// A page that reads `searchParams` is rendered per request. Under a
// layout, or in a page, that sets `dynamic = 'force-static'`, Next hands it
// an empty `searchParams` without a word, and the page's own
// `force-dynamic` does not undo a layout's that enumerates its params (the
// route is marked dynamic and still renders an empty query). So such a page
// sits under no `force-static` at all; a prerendered tab says so itself.
//
// Usage: node tools/scripts/check-url-reads.mjs   (exit 1 on findings)

import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs'
import { dirname, join, relative, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

import { packageDirs } from './lib/guarded.mjs'

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '../..')
const GENERATED = [
  'packages/ui/src/components/ui/',
  'packages/next/src/profile/better-auth-ui/',
]

const ALLOWED = {
  // The search box keeps its query in the address as it is typed.
  'packages/next/src/content/search/search-form.tsx': 'the query it edits',
  // A returning card checkout (`?canceled=1`) and a fund chosen by link
  // (`?for=`), on the donate page, which is prerendered per language.
  'packages/next/src/donation/donate-client.tsx':
    'the checkout it returns from',
  // A checkout returning to the account page, which is static.
  'packages/next/src/reservation/registrations-section.tsx':
    'the checkout it returns from',
  'packages/next/src/reservation/reservations-section.tsx':
    'the checkout it returns from',
  // The variant chosen is kept in the address so it can be shared.
  'packages/next/src/store/add-to-cart-section.tsx': 'the variant it selects',
}

const PAST_THE_ROUTER = {
  // Mounted in the site shell, on every page, prerendered ones included: a
  // failed email link's `?error=` is read once the page has hydrated, so
  // no page waits on the query to render.
  'packages/next/src/profile/auth/link-error-toast.tsx':
    'the failed link it words, on any page',
}
// The address read: `location.search`, `location.href` but where it is
// assigned (`=`, not `==`), `document.URL`.
const ADDRESS_READ =
  /\blocation\.search\b|\blocation\.href\b(?!\s*=(?!=))|\bdocument\.URL\b/

const sources = (dir, out = []) => {
  for (const entry of readdirSync(dir)) {
    if (entry === 'node_modules' || entry === 'dist' || entry === '.next')
      continue
    const path = join(dir, entry)
    if (statSync(path).isDirectory()) sources(path, out)
    else if (/\.tsx?$/.test(path)) out.push(path)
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
const seen = new Set()
const readsPast = new Set()
for (const file of roots.flatMap((dir) => sources(dir))) {
  const path = relative(ROOT, file)
  if (GENERATED.some((prefix) => path.startsWith(prefix))) continue
  // Code, not a comment that names the hook.
  const code = readFileSync(file, 'utf8')
    .replace(/\/\*[\s\S]*?\*\//g, '')
    .replace(/(^|[^:])\/\/[^\n]*/g, '$1')
  // A key such as `'location.search.group'` is a string, not a read.
  const unquoted = code.replace(
    /'(?:[^'\\\n]|\\.)*'|"(?:[^"\\\n]|\\.)*"/g,
    "''",
  )
  if (ADDRESS_READ.test(unquoted)) {
    readsPast.add(path)
    if (!(path in PAST_THE_ROUTER)) {
      findings.push(
        `${path}: reads the address past the router; read the query in the page from searchParams, or with useSearchParams`,
      )
    }
  }
  if (!/\buseSearchParams\s*\(/.test(code)) continue
  seen.add(path)
  if (!(path in ALLOWED)) {
    findings.push(
      `${path}: reads the query in the browser; read it in the page from searchParams and pass it down`,
    )
  }
}
for (const path of Object.keys(ALLOWED)) {
  if (!seen.has(path)) {
    findings.push(`${path}: no longer reads the query; take it off ALLOWED`)
  }
}
for (const path of Object.keys(PAST_THE_ROUTER)) {
  if (!readsPast.has(path)) {
    findings.push(
      `${path}: no longer reads the address; take it off PAST_THE_ROUTER`,
    )
  }
}

// Pages that read `searchParams` under a forced-static segment, in every
// app's App Router tree.
const APPS = readdirSync(join(ROOT, 'apps'))
  .map((app) => join(ROOT, 'apps', app, 'src', 'app'))
  .filter((dir) => existsSync(dir))
const withoutComments = (text) =>
  text.replace(/\/\*[\s\S]*?\*\//g, '').replace(/(^|[^:])\/\/[^\n]*/g, '$1')
const dynamicOf = (file) =>
  existsSync(file)
    ? withoutComments(readFileSync(file, 'utf8')).match(
        /export const dynamic\s*=\s*'([a-z-]+)'/,
      )?.[1]
    : undefined
// A page made by one of these factories reads `searchParams` through it.
const READING_FACTORIES = /\btokenPage\s*\(/
let pagesReading = 0
for (const [APP, file] of APPS.flatMap((app) =>
  sources(app).map((file) => [app, file]),
)) {
  if (!/[/\\]page\.tsx$/.test(file)) continue
  const page = withoutComments(readFileSync(file, 'utf8'))
  if (!/\bsearchParams\b/.test(page) && !READING_FACTORIES.test(page)) continue
  pagesReading += 1
  let forcedBy = dynamicOf(file) === 'force-static' ? file : undefined
  for (
    let dir = dirname(file);
    !forcedBy && dir.startsWith(APP);
    dir = dirname(dir)
  ) {
    if (dynamicOf(join(dir, 'layout.tsx')) === 'force-static')
      forcedBy = join(dir, 'layout.tsx')
  }
  if (forcedBy) {
    findings.push(
      `${relative(ROOT, file)}: reads searchParams under ${relative(ROOT, forcedBy)}'s force-static, which empties them; set force-static on the static pages themselves, not on their layout`,
    )
  }
}

for (const finding of findings) console.error(`check-url-reads: ${finding}`)
console.log(
  `check-url-reads: ${findings.length} finding(s); ${seen.size + readsPast.size} module(s) read the query in the browser, each allowed; ${pagesReading} page(s) read searchParams on the server`,
)
process.exit(findings.length ? 1 : 0)
