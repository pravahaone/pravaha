// The browser's zone is read in one place: shared's
// `browserZone()`, which the reader's zone (`useReaderZone`) and the
// regional picker's "use my current timezone" ask. A section that reads
// `Intl.DateTimeFormat().resolvedOptions().timeZone` itself shows a time
// on the clock of wherever it rendered, the server's on the first paint,
// and a reader's own act on a stranger's clock after it.
//
// It stays a script: the linter takes one restricted-syntax list per
// file, and the tiers' list does not reach the app; and an allowance
// there is a disable comment at the use, which no list counts. The
// generated better-auth-ui items are not read: they are regenerated,
// never edited. A format given a zone (`{ timeZone: name }`) resolves that
// name to the runtime's spelling and reads nothing of the browser's, but
// only while the name is set, which no pattern can see: so the files that
// resolve a name are named (`RESOLVES`), and a read anywhere else is a
// finding however it is written. What is not seen: the zone read through
// a variable (`const { timeZone } = Intl.DateTimeFormat().resolvedOptions()`).
//
// Usage: node tools/scripts/check-zone-reads.mjs   (exit 1 on findings)

import { readdirSync, readFileSync, statSync } from 'node:fs'
import { dirname, join, relative, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '../..')
const GENERATED = ['packages/next/src/profile/better-auth-ui/']
const THE_ONE = 'plugins/packages/shared/src/browser-zone.ts'
/** Where a zone name, never the browser's, is resolved to the runtime's spelling. */
const RESOLVES = [
  'packages/core/src/react/reader-zone.ts',
  'plugins/packages/profile/src/lib/timezones.ts',
  'packages/core/src/env/parsers.ts',
]
const ZONE_READ =
  /DateTimeFormat\(((?:[^()]|\([^()]*\))*)\)\s*\.\s*resolvedOptions\(\)\s*\.\s*timeZone/g

const sources = (dir, out = []) => {
  for (const entry of readdirSync(dir)) {
    if (entry === 'node_modules' || entry === 'dist' || entry === '.next')
      continue
    const path = join(dir, entry)
    if (statSync(path).isDirectory()) sources(path, out)
    else if (/\.[cm]?[jt]sx?$/.test(path)) out.push(path)
  }
  return out
}

const roots = ['packages', 'plugins/packages', 'apps']
  .flatMap((top) =>
    readdirSync(join(ROOT, top)).map((name) => join(ROOT, top, name, 'src')),
  )
  .filter((dir) => {
    try {
      return statSync(dir).isDirectory()
    } catch {
      return false
    }
  })

const findings = []
let found = false
for (const file of roots.flatMap((dir) => sources(dir))) {
  const path = relative(ROOT, file)
  if (GENERATED.some((prefix) => path.startsWith(prefix))) continue
  // Code, not a comment that names the read.
  const code = readFileSync(file, 'utf8')
    .replace(/\/\*[\s\S]*?\*\//g, '')
    .replace(/(^|[^:])\/\/[^\n]*/g, '$1')
  const reads = [...code.matchAll(ZONE_READ)]
  if (reads.length === 0 || RESOLVES.includes(path)) continue
  if (path === THE_ONE) found = true
  else
    findings.push(
      `${path}: reads the browser's zone; ask core's browserZone() or useReaderZone()`,
    )
}
if (!found)
  findings.push(
    `${THE_ONE}: the one read of the browser's zone is gone; move the check's THE_ONE with it`,
  )

for (const finding of findings) console.error(`check-zone-reads: ${finding}`)
console.log(`check-zone-reads: ${findings.length} finding(s)`)
process.exit(findings.length > 0 ? 1 : 0)
