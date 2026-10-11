// What nothing imports goes: an unused file, export, type or dependency,
// an import of a package the workspace does not declare. `knip` finds them
// across the workspace, configured in `knip.jsonc` (entries on `src/` for the
// packages, whose `publishConfig.exports` on `dist/` would otherwise look
// unused, and on the scripts, the `dev/` configs, the tests and the app's
// CLI); this runs it and fails on any finding. An entry's own exports are
// the package's API and are not counted.
// What knip cannot see is named there with the reason it is used; anything
// else goes.
//
// Usage: node tools/scripts/check-knip.mjs   (exit 1 on findings)

import { execFileSync } from 'node:child_process'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '../..')

const output = execFileSync(
  join(ROOT, 'node_modules/.bin/knip'),
  ['--reporter', 'json', '--no-exit-code', '--no-progress'],
  { cwd: ROOT, encoding: 'utf8', maxBuffer: 64 * 1024 * 1024 },
)

/** Each finding as `kind file name`. */
const findings = JSON.parse(output)
  .issues.flatMap(({ file, ...kinds }) =>
    Object.entries(kinds).flatMap(([kind, list]) =>
      Array.isArray(list)
        ? list.map((item) =>
            Array.isArray(item)
              ? `${kind} ${file} ${item.map((part) => part.name).join('=')}`
              : `${kind} ${file} ${item.name}`,
          )
        : [],
    ),
  )
  .sort()

for (const entry of findings)
  console.error(`check-knip: ${entry}: unused, or used where knip cannot see`)
console.log(`check-knip: ${findings.length} finding(s)`)
process.exit(findings.length ? 1 : 0)
