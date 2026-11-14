import { existsSync, readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { parseEnv } from 'node:util'

import { loadEnv } from 'payload/node'

// The `.env` files Next would load for this mode, in its order (Payload's
// loader, as its CLI uses). A variable already set wins, and under
// `NODE_ENV=test` `.env.local` is skipped, as Next skips it.
loadEnv()

// The suites that open Payload run on the site's own database, which
// the gate migrates and seeds before it runs them, and `.env.local` is
// where a site names it and its secret. What the files above left
// unset is taken from it; nothing already set is replaced.
const local = resolve(import.meta.dirname, '.env.local')
if (existsSync(local)) {
  for (const [name, value] of Object.entries(
    parseEnv(readFileSync(local, 'utf8')),
  )) {
    if (process.env[name] === undefined) process.env[name] = value
  }
}
