import { createHash } from 'node:crypto'
import {
  existsSync,
  mkdirSync,
  readdirSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from 'node:fs'
import { join } from 'node:path'
import { isDeepStrictEqual } from 'node:util'

import { type Payload, strictObject, writeMigrationIndex, z } from 'payload'
import { type CLIRuntime, defineCLICommand } from 'payload/cli'

// The name is optional: `payload migrate:create` with none writes
// `<timestamp>.ts`.
const MIGRATION_FILE = /^\d{8}_\d{6}(_.+)?\.ts$/
/**
 * The marker `migrate:baseline` writes beside the migrations when the first
 * site goes to production, naming that migration and hashing it with its
 * snapshot. Before it, the schema is one migration, regenerated whole on
 * every change; after it, `migrate:regenerate` refuses and a change is a
 * migration added with `payload migrate:create`. No command here reads or
 * writes the database.
 */
const BASELINE = '.baseline'

/** The baseline marker: the migration production starts from, and its hash. */
type Baseline = { migration: string; sha256: string }

/** Returns the migration files in the adapter's directory, oldest first. */
const migrationsIn = (dir: string): string[] => {
  try {
    return readdirSync(dir)
      .filter((name) => MIGRATION_FILE.test(name))
      .sort()
  } catch {
    return []
  }
}

/**
 * Returns the name of the snapshot `migrate:create` diffs the next migration
 * against.
 */
const getSnapshotName = (name: string): string => name.replace(/\.ts$/, '.json')

/** Returns one hash over a migration and its snapshot, read from `dir`. */
const hashMigration = (dir: string, name: string): string => {
  const hash = createHash('sha256')
  for (const file of [name, getSnapshotName(name)]) {
    try {
      hash.update(readFileSync(join(dir, file)))
    } catch (error) {
      throw new Error(`could not read ${join(dir, file)} to hash it`, {
        cause: error,
      })
    }
  }
  return hash.digest('hex')
}

/**
 * Returns whether a migration file would be the whole schema rather than a
 * change to it.
 */
const isWholeSchemaMigration = (dir: string, name: string): boolean => {
  try {
    return readFileSync(join(dir, name), 'utf8').includes(
      'CREATE TABLE "payload_migrations"',
    )
  } catch (error) {
    throw new Error(`could not read ${join(dir, name)} to check it`, {
      cause: error,
    })
  }
}

// The probe's own name only, its file or its snapshot (written first).
const DRIFT_PROBE = /^\d{8}_\d{6}_drift_\d+\.(json|ts)$/

/**
 * Boots Payload as its own `migrate:create` does, with no database
 * connection and no `onInit`: `prodMigrations` cannot run at boot, and no
 * plugin's start-up work runs for a check of files.
 */
const startPayload = (getPayload: CLIRuntime['getPayload']) =>
  getPayload({ disableDBConnect: true, disableOnInit: true })

/**
 * Boots Payload for a check, which writes nothing. Outside production
 * Payload writes the types file again as it boots, a moment after the
 * command has ended; with a bucket's variables that file is not the one
 * committed, which is generated on disk.
 */
const startPayloadForCheck = async ({
  getConfig,
  getPayload,
}: Pick<CLIRuntime, 'getConfig' | 'getPayload'>) => {
  const config = await getConfig()
  config.typescript.autoGenerate = false
  return startPayload(getPayload)
}

const readBaseline = (dir: string): Baseline | undefined => {
  const file = join(dir, BASELINE)
  if (!existsSync(file)) return undefined
  let baseline: Partial<Baseline> | undefined
  try {
    baseline = JSON.parse(readFileSync(file, 'utf8')) as Partial<Baseline>
  } catch {
    baseline = undefined
  }
  if (
    typeof baseline?.migration !== 'string' ||
    typeof baseline.sha256 !== 'string'
  ) {
    throw new Error(
      `${file} is not a baseline marker: it names no migration and hash. Restore it from git; it is written once, by payload migrate:baseline.`,
    )
  }
  return baseline as Baseline
}

/** A drizzle adapter's schema and the kit that writes its snapshots. */
type DrizzleKitAdapter = {
  requireDrizzleKit: () => Promise<{
    generateDrizzleJson: (schema: unknown) => Promise<Record<string, unknown>>
    upSnapshot?: (snapshot: Record<string, unknown>) => Record<string, unknown>
  }>
  schema: unknown
}

/** Returns a snapshot without the ids that differ on every generation. */
const getSnapshotSchema = ({
  id: _id,
  prevId: _prevId,
  ...schema
}: Record<string, unknown>) => schema

/**
 * Returns whether a drizzle adapter's schema, as the config builds it, differs
 * from the newest migration's snapshot. Comparing the two needs no migration,
 * so nothing asks whether a table dropped and another added are one renamed;
 * drizzle-kit asks that while it generates one, with no terminal to answer.
 */
const hasDrizzleDrift = async (
  db: DrizzleKitAdapter,
  dir: string,
): Promise<boolean> => {
  const snapshots = readdirSync(dir)
    .filter((name) => name.endsWith('.json'))
    .sort()
  const newest = snapshots.at(-1)
  if (!newest) return true
  const { generateDrizzleJson, upSnapshot } = await db.requireDrizzleKit()
  // As the snapshot is written: JSON drops a key whose value is undefined.
  const now = JSON.parse(
    JSON.stringify(await generateDrizzleJson(db.schema)),
  ) as Record<string, unknown>
  let then = JSON.parse(readFileSync(join(dir, newest), 'utf8')) as Record<
    string,
    unknown
  >
  if (upSnapshot && Number(then.version) < Number(now.version))
    then = upSnapshot(then)
  return !isDeepStrictEqual(getSnapshotSchema(then), getSnapshotSchema(now))
}

/**
 * Returns whether the config has changed since the newest migration's snapshot.
 * On a drizzle adapter the two schemas are compared. Elsewhere,
 * `createMigration` with `skipEmpty` writes nothing when they agree; a file it
 * does write is the drift, removed again with its snapshot and the index
 * written without it, whether the probe returns or throws, so the directory
 * is as it was.
 */
const detectDrift = async (payload: Payload, dir: string): Promise<boolean> => {
  const db = payload.db as unknown as Partial<DrizzleKitAdapter>
  if (typeof db.requireDrizzleKit === 'function')
    return hasDrizzleDrift(db as DrizzleKitAdapter, dir)
  const before = migrationsIn(dir)
  const left = (existsSync(dir) ? readdirSync(dir) : []).find((name) =>
    DRIFT_PROBE.test(name),
  )
  if (left) {
    throw new Error(
      `migrations: ${join(dir, left)} was left by an interrupted drift probe; delete the probe's files (its migration and its snapshot, whichever remain), then run again`,
    )
  }
  try {
    const result = await payload.db.createMigration({
      // Per process: two probes in one second would otherwise share a file.
      migrationName: `drift_${process.pid}`,
      payload,
      shouldPrompt: false,
      skipEmpty: true,
    })
    return Boolean(result?.created)
  } finally {
    // A failure here must not replace the probe's own error: it is logged.
    try {
      const added = migrationsIn(dir).filter((n) => !before.includes(n))
      for (const name of added) {
        for (const ext of ['.ts', '.json']) {
          rmSync(join(dir, name.replace(/\.ts$/, ext)), { force: true })
        }
      }
      if (added.length > 0) writeMigrationIndex({ migrationsDir: dir })
    } catch (error) {
      payload.logger.error({
        err: error,
        msg: `migrations: the drift probe's files were not removed from ${dir}; remove any 'drift' migration by hand`,
      })
    }
  }
}

/**
 * The `payload migrate:regenerate` command, which deletes the one migration
 * and makes it again from the config under a new timestamped name, as
 * Payload does for its templates: a database that ran the earlier one then
 * fails on the new one, where a kept name would leave it stale without an
 * error. It writes nothing when the config matches the migration, refuses
 * once the baseline is cut, and replaces several migrations only with
 * `--all`.
 */
export const migrateRegenerate = defineCLICommand({
  description:
    'Throw the one migration away and generate it again from the config, under a new name; refused once the baseline is cut.',
  examples: ['payload migrate:regenerate', 'payload migrate:regenerate --all'],
  input: strictObject({
    all: z
      .optional(z.boolean())
      .check(
        z.describe(
          'Replace every migration with one; only before the baseline is cut.',
        ),
      ),
  }),
  handler: async ({ args, getPayload, isJSON }) => {
    const payload = await startPayload(getPayload)
    const dir = payload.db.migrationDir
    const baseline = readBaseline(dir)
    if (baseline) {
      throw new Error(
        `migrate:regenerate: the baseline is cut at ${baseline.migration}, so the schema is a history now. Write the change as a migration (payload migrate:create).`,
      )
    }
    const before = migrationsIn(dir)
    if (before.length > 1 && !args.all) {
      throw new Error(
        `migrate:regenerate: ${dir} holds ${before.length} migrations: ${before.join(', ')}. Until the baseline is cut the schema is one migration: payload migrate:regenerate --all replaces them with one. Never run it on migrations a production database has run.`,
      )
    }
    if (before.length === 1 && !(await detectDrift(payload, dir))) {
      if (!isJSON) {
        payload.logger.info(
          `migrate:regenerate: ${before[0]} matches the config; nothing written`,
        )
      }
      return { result: { migration: before[0], replaced: [], written: false } }
    }
    rmSync(dir, { force: true, recursive: true })
    mkdirSync(dir, { recursive: true })
    await payload.db.createMigration({
      forceAcceptWarning: true,
      migrationName: 'initial',
      payload,
      shouldPrompt: false,
    })
    const after = migrationsIn(dir)
    const [written] = after
    if (!written || after.length > 1) {
      throw new Error(
        `migrate:regenerate: expected one migration in ${dir} after generating, found ${after.length}: ${after.join(', ')}`,
      )
    }
    if (!isJSON) {
      payload.logger.info(
        before.length > 0
          ? `migrate:regenerate: ${written} written from the config, in place of ${before.join(', ')}. A database that ran the earlier one has its tables, so payload migrate fails on this one: rebuild it with payload migrate:fresh, which drops every table first.`
          : `migrate:regenerate: ${written} written from the config`,
      )
    }
    return { result: { migration: written, replaced: before, written: true } }
  },
})

/**
 * The `payload migrate:baseline` command, which cuts the baseline: the one
 * migration, matching the config, becomes the first of a history. Run once, in
 * the commit that goes to production first; the marker it writes is committed
 * with it.
 */
export const migrateBaseline = defineCLICommand({
  description:
    'Cut the baseline: the one migration becomes the start of a history, and migrate:regenerate refuses from then on.',
  examples: ['payload migrate:baseline'],
  input: strictObject({}),
  handler: async ({ getPayload, isJSON }) => {
    const payload = await startPayload(getPayload)
    const dir = payload.db.migrationDir
    const cut = readBaseline(dir)
    if (cut) {
      throw new Error(`migrate:baseline: already cut at ${cut.migration}`)
    }
    const migrations = migrationsIn(dir)
    const [only] = migrations
    if (!only || migrations.length > 1) {
      throw new Error(
        `migrate:baseline: expected one migration in ${dir}, found ${migrations.length}: ${migrations.join(', ')}. Run payload migrate:regenerate${migrations.length > 1 ? ' --all' : ''} first.`,
      )
    }
    if (await detectDrift(payload, dir)) {
      throw new Error(
        `migrate:baseline: the config has changed since ${only} was generated. Run payload migrate:regenerate first.`,
      )
    }
    const baseline: Baseline = {
      migration: only.replace(/\.ts$/, ''),
      sha256: hashMigration(dir, only),
    }
    try {
      writeFileSync(
        join(dir, BASELINE),
        `${JSON.stringify(baseline, null, 2)}\n`,
      )
    } catch (error) {
      throw new Error(
        `migrate:baseline: could not write ${join(dir, BASELINE)}, so the baseline is not cut`,
        { cause: error },
      )
    }
    if (!isJSON) {
      payload.logger.info(`migrate:baseline: cut at ${baseline.migration}`)
    }
    return { result: baseline }
  },
})

/**
 * The `payload migrate:check` command, which checks that the migrations
 * match the config. Before the
 * baseline, the directory holds one migration; after it, the baseline is
 * the oldest migration and unchanged, and any number follow it.
 */
export const migrateCheck = defineCLICommand({
  description:
    'Verify that the migrations match the config; before the baseline, that there is one; after it, that the baseline is unchanged.',
  examples: ['payload migrate:check'],
  input: strictObject({}),
  handler: async ({ getConfig, getPayload, isJSON }) => {
    const payload = await startPayloadForCheck({ getConfig, getPayload })
    const dir = payload.db.migrationDir
    const migrations = migrationsIn(dir)
    const baseline = readBaseline(dir)
    if (!baseline && migrations.length !== 1) {
      throw new Error(
        `migrate:check: expected one migration in ${dir}, found ${migrations.length}: ${migrations.join(', ')}. Run payload migrate:regenerate${migrations.length > 1 ? ' --all' : ''}.`,
      )
    }
    if (baseline) {
      const file = `${baseline.migration}.ts`
      if (migrations[0] !== file) {
        throw new Error(
          `migrate:check: the baseline ${file} is not the oldest migration in ${dir} (found ${migrations[0] ?? 'none'}). A migration production has run is never removed, renamed or put before another.`,
        )
      }
      if (hashMigration(dir, file) !== baseline.sha256) {
        throw new Error(
          `migrate:check: the baseline ${file} or its snapshot has changed since it was cut. A migration production has run is never edited; write the change as a new one (payload migrate:create).`,
        )
      }
      const whole = migrations
        .slice(1)
        .find((name) => isWholeSchemaMigration(dir, name))
      if (whole) {
        throw new Error(
          `migrate:check: ${whole} creates the whole schema, which production already has, and would fail on its first table. After the baseline a change is a migration made by payload migrate:create.`,
        )
      }
    }
    if (await detectDrift(payload, dir)) {
      throw new Error(
        baseline
          ? `migrate:check: the config has changed since ${migrations.at(-1)} was generated. Write the change as a migration (payload migrate:create) and commit it.`
          : `migrate:check: the config has changed since ${migrations[0]} was generated. Run payload migrate:regenerate and commit the result.`,
      )
    }
    if (!isJSON) {
      payload.logger.info(
        `migrate:check: ${migrations.length === 1 ? `${migrations[0]} matches` : `${migrations.length} migrations from ${migrations[0]} match`} the config`,
      )
    }
    return {
      result: {
        baseline: baseline?.migration ?? null,
        matches: true,
        migrations,
      },
    }
  },
})
