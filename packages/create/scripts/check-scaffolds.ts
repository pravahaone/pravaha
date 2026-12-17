// Scaffolds the base alone, the base with agents on, every module, each
// optional module alone (with what it needs) and the base with every
// renderer owned into the workspace's
// `.scaffolds/`, two levels under the root as an app sits, three at a
// time. Each generates its Payload types as a new site does first,
// fits the access files to its modules and holds it (`access:check
// --prune`), checks its routes against the reservations, and type-checks as
// the reference app does (`next typegen`, then `tsc`). A scaffold borrows
// the reference app's `node_modules`, with the binding's beside them, so
// nothing is installed for the check; the config is loaded with a stand-in
// secret and connects to no database, so the migration check is the
// site's.
import { spawn } from 'node:child_process'
import {
  existsSync,
  mkdirSync,
  readdirSync,
  rmSync,
  symlinkSync,
} from 'node:fs'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

import { MODULE_NAMES, MODULES, type ModuleName } from '../src/catalog'
import { readRenderers } from '../src/resolve-owned-renderers'
import { scaffold } from '../src/scaffold'

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '../../..')
const REFERENCE = join(ROOT, 'apps/starter')
const BIN = join(REFERENCE, 'node_modules/.bin')
const AT_ONCE = 3

const BINDING_MODULES = join(ROOT, 'packages/next/node_modules')

type ScaffoldSet = {
  agents?: { publish: boolean }
  modules: readonly ModuleName[]
  own?: readonly string[]
  stays?: boolean
}

const SETS: Readonly<Record<string, ScaffoldSet>> = {
  base: { modules: [] },
  // The base with the agent endpoint, publishing included.
  agents: { agents: { publish: true }, modules: [] },
  every: { modules: MODULE_NAMES, stays: true },
  // Every renderer owned at once: each copy type-checks where the registry's
  // add puts it, named in renderers.ts.
  owned: { modules: [], own: readRenderers(ROOT).map((item) => item.name) },
  ...Object.fromEntries(
    MODULE_NAMES.filter((name) => !MODULES[name].base).map((name) => [
      name,
      { modules: [name] },
    ]),
  ),
  stays: { modules: ['reservation'], stays: true },
}

/**
 * The scaffold's `node_modules`: the reference app's, and the binding's
 * where an owned renderer imports a library the reference app does not list,
 * so nothing is installed for the check. A link left dangling by an older
 * install is passed over, so the binding's own copy takes its place.
 */
const borrow = (target: string) => {
  const into = join(target, 'node_modules')
  mkdirSync(into)
  const link = (from: string, to: string) => {
    for (const entry of readdirSync(from)) {
      const at = join(to, entry)
      if (entry.startsWith('@')) {
        mkdirSync(at, { recursive: true })
        link(join(from, entry), at)
      } else if (!existsSync(at) && existsSync(join(from, entry))) {
        symlinkSync(join(from, entry), at)
      }
    }
  }
  link(join(REFERENCE, 'node_modules'), into)
  link(BINDING_MODULES, into)
}

const STEPS: readonly (readonly [string, readonly string[]])[] = [
  ['payload', ['generate:types']],
  ['payload', ['access:check', '--prune']],
  [
    'payload',
    [
      'routes:check',
      '--dir',
      'src/app/(frontend)/[locale],src/app/(auth)/[locale]',
    ],
  ],
  ['next', ['typegen']],
  ['tsc', ['--noEmit']],
]

/** Runs one step in `cwd`, resolving to its output and whether it passed. */
const run = (bin: string, args: readonly string[], cwd: string) =>
  new Promise<{ output: string; passed: boolean }>((done) => {
    const child = spawn(join(BIN, bin), args, {
      cwd,
      env: {
        ...process.env,
        NODE_OPTIONS: '--no-deprecation',
        PAYLOAD_SECRET: 'scaffold-check-0123456789abcdef',
      },
    })
    let output = ''
    child.stdout.on('data', (chunk: Buffer) => (output += String(chunk)))
    child.stderr.on('data', (chunk: Buffer) => (output += String(chunk)))
    child.on('close', (code) => done({ output, passed: code === 0 }))
  })

/** Scaffolds one set and checks it, saying which step failed, if one did. */
const check = async (
  name: string,
  { agents, modules, own, stays }: ScaffoldSet,
) => {
  const target = join(ROOT, '.scaffolds', name)
  rmSync(target, { force: true, recursive: true })
  mkdirSync(target, { recursive: true })
  scaffold({
    plan: {
      modules,
      own,
      site: {
        ...(agents ? { agents } : {}),
        currency: 'USD',
        defaultLocale: 'en',
        locales: ['en', 'es'],
        name: `scaffold-${name}`,
        timezone: 'America/New_York',
      },
      stays,
      workspace: true,
    },
    reference: REFERENCE,
    target,
  })
  borrow(target)
  for (const [bin, args] of STEPS) {
    const { output, passed } = await run(bin, args, target)
    if (!passed) {
      console.error(output)
      console.error(`check-scaffolds: ${name} fails ${bin} ${args.join(' ')}`)
      return false
    }
  }
  console.log(`check-scaffolds: ${name} passes`)
  return true
}

const queue = Object.entries(SETS)
const results: boolean[] = []
await Promise.all(
  Array.from({ length: AT_ONCE }, async () => {
    for (let next = queue.shift(); next; next = queue.shift()) {
      results.push(await check(...next))
    }
  }),
)
process.exit(results.every(Boolean) ? 0 : 1)
