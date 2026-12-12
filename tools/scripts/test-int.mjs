#!/usr/bin/env node
/**
 * The integration suite of every package in `packages/` and
 * `plugins/packages/`, each against a database made for the run:
 * `node tools/scripts/test-int.mjs [package…] [--keep]`, a package named by
 * its folder.
 *
 * A package's suite boots Payload on its `dev/` config, which pushes the
 * schema; a push onto last week's schema stops to ask about a rename, so a
 * database is dropped and created again every time and never reused.
 *
 * Core's suite runs first and alone: what it breaks, every other suite
 * would report as its own. The rest run a few at a time, each on its own
 * database, their output held and printed whole as each finishes so the
 * log reads one suite at a time. Each boots Payload, so the number at once
 * is bounded: `--jobs <n>` or `PRAVAHA_INT_JOBS`, else three (one on a
 * machine with fewer than four cores).
 *
 * `PRAVAHA_INT_DATABASE_URL` names a Postgres server this may create
 * databases on, by any database of it (default
 * `postgresql://localhost:5432/postgres`). The databases are
 * `pravaha_int_<package>`, handed to the suite as
 * `PRAVAHA_<PACKAGE>_DATABASE_URL`, and dropped afterwards unless `--keep`.
 * The app's own suite is not run here: it reads the migrated database the
 * end-to-end run uses (`pnpm starter test:int`).
 */
import { spawn } from 'node:child_process'
import { existsSync, readdirSync, readFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import { availableParallelism } from 'node:os'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { parseArgs } from 'node:util'

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..')

// `pg` is the Postgres adapter's dependency, not the workspace root's.
const fromCore = createRequire(path.join(root, 'packages/core/package.json'))
const fromAdapter = createRequire(fromCore.resolve('@payloadcms/db-postgres'))
const { Client } = fromAdapter('pg')

const {
  positionals: named,
  values: { jobs: jobsFlag, keep },
} = parseArgs({
  allowPositionals: true,
  options: { jobs: { type: 'string' }, keep: { type: 'boolean' } },
})
const asked = Number(jobsFlag ?? process.env.PRAVAHA_INT_JOBS)
const jobs =
  Number.isInteger(asked) && asked > 0
    ? asked
    : availableParallelism() >= 4
      ? 3
      : 1

/** The folders under `dir` with an integration suite. */
const suitesIn = (dir) =>
  readdirSync(path.join(root, dir)).filter((name) =>
    existsSync(path.join(root, dir, name, 'vitest.int.config.ts')),
  )
// How each suite is started, from the root. A plugin goes by its exact
// package name: pnpm run inside `plugins/` would treat it as its own
// workspace and install there.
const commands = new Map(
  suitesIn('packages').map((name) => [
    name,
    ['--dir', path.join('packages', name), 'test:int'],
  ]),
)
for (const name of suitesIn('plugins/packages')) {
  const manifest = path.join(root, 'plugins/packages', name, 'package.json')
  const packageName = existsSync(manifest)
    ? JSON.parse(readFileSync(manifest, 'utf8')).name
    : undefined
  if (!packageName) {
    console.error(`test-int: plugins/packages/${name} has no package name.`)
    process.exit(2)
  }
  commands.set(name, ['--filter', packageName, 'run', 'test:int'])
}
const available = [...commands.keys()]
const unknown = named.filter((name) => !available.includes(name))
if (unknown.length > 0) {
  console.error(
    `test-int: no integration suite in ${unknown.join(', ')}. There is one in: ${available.join(', ')}.`,
  )
  process.exit(2)
}
// Core first: what it breaks, every other suite would report as its own.
const packages = (named.length > 0 ? named : available).sort(
  (a, b) => Number(b === 'core') - Number(a === 'core') || a.localeCompare(b),
)

const base =
  process.env.PRAVAHA_INT_DATABASE_URL ?? 'postgresql://localhost:5432/postgres'

const urlFor = (database) => {
  const url = new URL(base)
  url.pathname = `/${database}`
  return url.toString()
}

const onServer = async (run) => {
  const client = new Client({ connectionString: base })
  await client.connect()
  try {
    return await run(client)
  } finally {
    await client.end()
  }
}

/** A database name is made here from a directory name; still, quote it. */
const quoted = (name) => `"${name.replaceAll('"', '""')}"`

const recreate = (database) =>
  onServer(async (client) => {
    await client.query(
      `DROP DATABASE IF EXISTS ${quoted(database)} WITH (FORCE)`,
    )
    await client.query(`CREATE DATABASE ${quoted(database)}`)
    // Its sessions read time in UTC, as the app's do, whatever zone the
    // server keeps: Payload cannot read back a date Postgres prints with an
    // offset in seconds, as it does for one before a zone kept standard time.
    await client.query(`ALTER DATABASE ${quoted(database)} SET TIME ZONE 'UTC'`)
  })

const drop = (database) =>
  onServer((client) =>
    client.query(`DROP DATABASE IF EXISTS ${quoted(database)} WITH (FORCE)`),
  )

try {
  await onServer((client) => client.query('SELECT 1'))
} catch (error) {
  const where = new URL(base)
  console.error(
    `test-int: no Postgres server at ${where.host}${where.pathname} (${error.message}). Set PRAVAHA_INT_DATABASE_URL to a server this may create databases on.`,
  )
  process.exit(2)
}

/** One package's suite on a fresh database; its output held, then printed whole. */
const runSuite = async (name) => {
  const database = `pravaha_int_${name.replaceAll('-', '_')}`
  const variable = `PRAVAHA_${name.replaceAll('-', '_').toUpperCase()}_DATABASE_URL`
  await recreate(database)
  const started = Date.now()
  const output = []
  const status = await new Promise((resolve) => {
    const child = spawn('pnpm', commands.get(name), {
      cwd: root,
      env: {
        ...process.env,
        FORCE_COLOR: process.env.FORCE_COLOR ?? '1',
        PAYLOAD_SECRET: process.env.PAYLOAD_SECRET ?? 'integration-tests-only',
        [variable]: urlFor(database),
      },
      stdio: ['ignore', 'pipe', 'pipe'],
    })
    child.stdout.on('data', (chunk) => output.push(chunk))
    child.stderr.on('data', (chunk) => output.push(chunk))
    child.on('error', (error) => {
      output.push(Buffer.from(`${error.message}\n`))
      resolve(1)
    })
    child.on('close', (code) => resolve(code ?? 1))
  })
  if (!keep) await drop(database)
  process.stdout.write(`\n== ${name} (${database})\n`)
  process.stdout.write(Buffer.concat(output))
  return {
    name,
    passed: status === 0,
    seconds: Math.round((Date.now() - started) / 1000),
  }
}

const results = []
const [first, ...rest] = packages
if (first === 'core') results.push(await runSuite(first))
const queue = first === 'core' ? rest : packages
await Promise.all(
  Array.from({ length: Math.min(jobs, queue.length) }, async () => {
    for (let name = queue.shift(); name; name = queue.shift()) {
      results.push(await runSuite(name))
    }
  }),
)
results.sort((a, b) => packages.indexOf(a.name) - packages.indexOf(b.name))

console.log(`\ntest-int: ${jobs} at a time`)
for (const { name, passed, seconds } of results) {
  console.log(`  ${passed ? 'pass' : 'FAIL'}  ${name} (${seconds}s)`)
}
const failed = results.filter((result) => !result.passed)
if (failed.length > 0) {
  console.error(
    `test-int: ${failed.length} of ${results.length} suite(s) failed: ${failed.map((result) => result.name).join(', ')}`,
  )
  process.exit(1)
}
