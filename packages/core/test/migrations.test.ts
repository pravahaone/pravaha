import {
  appendFileSync,
  mkdtempSync,
  readdirSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'

import type { Payload } from 'payload'

import {
  migrateBaseline,
  migrateCheck,
  migrateRegenerate,
} from '../src/cli/migrations'

const FIRST = '20261001_000000_initial'
const SECOND = '20261101_000000_add_field'
// What the adapter names the migration it generates, by its own clock.
const REGENERATED = '20991231_000000_initial'

/** A migrations directory and a payload whose config has drifted or not. */
const setUp = (drift = false) => {
  const dir = mkdtempSync(join(tmpdir(), 'pravaha-migrations-'))
  const add = (name: string) => {
    writeFileSync(join(dir, `${name}.ts`), `// ${name}\n`)
    writeFileSync(join(dir, `${name}.json`), '{}\n')
  }
  add(FIRST)
  const payload = {
    db: {
      createMigration: async ({ migrationName }: { migrationName: string }) => {
        if (migrationName === 'initial') {
          add(REGENERATED)
          return { created: true }
        }
        if (drift) add('20991231_000000_drift')
        return { created: drift }
      },
      migrationDir: dir,
    },
    config: { typescript: { autoGenerate: true } },
    logger: { error: () => undefined, info: () => undefined },
  } as unknown as Payload
  const run = (command: typeof migrateCheck, args = {}) =>
    command.handler({
      args,
      getConfig: async () => payload.config,
      getPayload: async () => payload,
      help: () => undefined,
      isJSON: true,
    } as never)
  return { add, dir, payload, run }
}

describe('the check of the migrations', () => {
  it('boots Payload so that it writes no types file', async () => {
    const { payload, run } = setUp()
    const written: unknown[] = []
    await migrateCheck.handler({
      args: {},
      getConfig: async () => payload.config,
      getPayload: async () => {
        written.push(payload.config.typescript.autoGenerate)
        return payload
      },
      help: () => undefined,
      isJSON: true,
    } as never)
    expect(written).toEqual([false])
    // Making the migration again is no check: it boots as before.
    payload.config.typescript.autoGenerate = true
    await run(migrateRegenerate)
    expect(payload.config.typescript.autoGenerate).toBe(true)
  })
})

describe('the migration baseline', () => {
  it('is cut from the one migration, and regenerating is refused after', async () => {
    const { dir, run } = setUp()
    await run(migrateBaseline)
    expect(JSON.parse(readFileSync(join(dir, '.baseline'), 'utf8'))).toEqual({
      migration: FIRST,
      sha256: expect.stringMatching(/^[0-9a-f]{64}$/),
    })
    await expect(run(migrateRegenerate)).rejects.toThrow('baseline is cut')
    await expect(run(migrateBaseline)).rejects.toThrow('already cut')
  })

  it('lets a history follow it, and refuses a change to it', async () => {
    const { add, dir, run } = setUp()
    await run(migrateBaseline)
    add(SECOND)
    await expect(run(migrateCheck)).resolves.toMatchObject({
      result: { baseline: FIRST, migrations: [`${FIRST}.ts`, `${SECOND}.ts`] },
    })
    appendFileSync(join(dir, `${FIRST}.ts`), '// edited\n')
    await expect(run(migrateCheck)).rejects.toThrow(
      'has changed since it was cut',
    )
  })

  it('refuses an edited snapshot of the baseline', async () => {
    const { dir, run } = setUp()
    await run(migrateBaseline)
    writeFileSync(join(dir, `${FIRST}.json`), '{"edited":true}\n')
    await expect(run(migrateCheck)).rejects.toThrow('or its snapshot')
  })

  it('refuses a whole schema after the baseline', async () => {
    const { add, dir, run } = setUp()
    await run(migrateBaseline)
    add(SECOND)
    writeFileSync(
      join(dir, `${SECOND}.ts`),
      'await db.execute(sql`CREATE TABLE "payload_migrations" ();`)\n',
    )
    await expect(run(migrateCheck)).rejects.toThrow('creates the whole schema')
  })

  it('stops on a drift probe an interrupted run left behind', async () => {
    const { add, run } = setUp()
    await run(migrateBaseline)
    add('20261001_000001_drift_4242')
    await expect(run(migrateCheck)).rejects.toThrow('interrupted drift probe')
  })

  it('stops on a probe that left only its snapshot, and takes a fix-drift migration for a migration', async () => {
    const { add, dir, run } = setUp()
    await run(migrateBaseline)
    writeFileSync(join(dir, '20261001_000001_drift_4242.json'), '{}\n')
    await expect(run(migrateCheck)).rejects.toThrow('interrupted drift probe')
    rmSync(join(dir, '20261001_000001_drift_4242.json'))
    add('20261101_000000_fix_drift')
    await expect(run(migrateCheck)).resolves.not.toThrow()
  })

  it('reads a migration made without a name', async () => {
    const { add, dir, run } = setUp()
    await run(migrateBaseline)
    add('20261101_000000')
    writeFileSync(
      join(dir, '20261101_000000.ts'),
      'await db.execute(sql`CREATE TABLE "payload_migrations" ();`)\n',
    )
    await expect(run(migrateCheck)).rejects.toThrow('creates the whole schema')
  })

  it('removes a probe that wrote its file and then failed, and reports the failure', async () => {
    const { add, dir, payload, run } = setUp()
    await run(migrateBaseline)
    payload.db.createMigration = async () => {
      add('20991231_000000_drift')
      throw new Error('disk full')
    }
    await expect(run(migrateCheck)).rejects.toThrow('disk full')
    expect(readdirSync(dir).filter((name) => name.includes('drift'))).toEqual(
      [],
    )
  })

  it('refuses a history whose baseline is gone', async () => {
    const { dir, run } = setUp()
    await run(migrateBaseline)
    rmSync(join(dir, `${FIRST}.ts`))
    await expect(run(migrateCheck)).rejects.toThrow('found none')
  })

  it('refuses a marker that names no baseline', async () => {
    const { dir, run } = setUp()
    writeFileSync(join(dir, '.baseline'), 'not json\n')
    await expect(run(migrateCheck)).rejects.toThrow('is not a baseline marker')
  })

  it('is not cut from a config the migration no longer matches', async () => {
    const { run } = setUp(true)
    await expect(run(migrateBaseline)).rejects.toThrow('config has changed')
  })

  it('holds the directory to one migration until it is cut', async () => {
    const { add, run } = setUp()
    add(SECOND)
    await expect(run(migrateCheck)).rejects.toThrow('expected one migration')
  })

  it('names the way out of more than one migration', async () => {
    const { add, run } = setUp()
    add(SECOND)
    await expect(run(migrateCheck)).rejects.toThrow(
      'Run payload migrate:regenerate --all',
    )
    await expect(run(migrateRegenerate)).rejects.toThrow(
      'payload migrate:regenerate --all replaces them',
    )
  })
})

describe('regenerating the one migration', () => {
  it('leaves a migration that matches the config alone', async () => {
    const { dir, run } = setUp()
    const files = readdirSync(dir)
    await expect(run(migrateRegenerate)).resolves.toMatchObject({
      result: { migration: `${FIRST}.ts`, written: false },
    })
    expect(readdirSync(dir)).toEqual(files)
    expect(readFileSync(join(dir, `${FIRST}.ts`), 'utf8')).toBe(`// ${FIRST}\n`)
  })

  it('writes the changed schema under a new name, and the old file goes', async () => {
    const { dir, run } = setUp(true)
    await expect(run(migrateRegenerate)).resolves.toMatchObject({
      result: {
        migration: `${REGENERATED}.ts`,
        replaced: [`${FIRST}.ts`],
        written: true,
      },
    })
    expect(readdirSync(dir).sort()).toEqual([
      `${REGENERATED}.json`,
      `${REGENERATED}.ts`,
    ])
  })

  it('replaces a history with one migration only when asked', async () => {
    const { add, dir, run } = setUp()
    add(SECOND)
    await expect(run(migrateRegenerate, { all: true })).resolves.toMatchObject({
      result: {
        migration: `${REGENERATED}.ts`,
        replaced: [`${FIRST}.ts`, `${SECOND}.ts`],
      },
    })
    expect(readdirSync(dir).filter((name) => name.endsWith('.ts'))).toEqual([
      `${REGENERATED}.ts`,
    ])
  })

  it('is refused with --all once the baseline is cut', async () => {
    const { add, run } = setUp()
    await run(migrateBaseline)
    add(SECOND)
    await expect(run(migrateRegenerate, { all: true })).rejects.toThrow(
      'baseline is cut',
    )
  })
})

describe('the drift check on a drizzle adapter', () => {
  /** A drizzle adapter whose config builds `now`, and whose probe would ask. */
  const drizzle = (now: object) => {
    const { add, dir, payload, run } = setUp()
    writeFileSync(
      join(dir, `${FIRST}.json`),
      `${JSON.stringify({ id: 'a', prevId: 'z', tables: { pages: {} }, version: '7' })}\n`,
    )
    const db = payload.db as unknown as Record<string, unknown>
    const create = db.createMigration as (args: {
      migrationName: string
    }) => Promise<unknown>
    db.schema = {}
    db.requireDrizzleKit = async () => ({
      generateDrizzleJson: async () => ({ ...now, id: 'b', prevId: 'y' }),
    })
    // drizzle-kit asks on a table dropped and another added; here it would hang.
    db.createMigration = async (args: { migrationName: string }) => {
      if (args.migrationName !== 'initial')
        throw new Error('the drift check generated a migration')
      return create(args)
    }
    return { add, dir, run }
  }

  it('compares the config with the snapshot, and finds none where only ids differ', async () => {
    const { run } = drizzle({ tables: { pages: {} }, version: '7' })
    await expect(run(migrateRegenerate)).resolves.toMatchObject({
      result: { migration: `${FIRST}.ts`, written: false },
    })
  })

  it('finds none where the built schema holds keys its written snapshot leaves out', async () => {
    const { run } = drizzle({
      tables: { pages: {} },
      // A key with no value, as drizzle-kit builds it; JSON drops it from the file.
      uniqueConstraints: undefined,
      version: '7',
    })
    await expect(run(migrateRegenerate)).resolves.toMatchObject({
      result: { migration: `${FIRST}.ts`, written: false },
    })
  })

  it('finds a table dropped and another added without generating a migration', async () => {
    const { run } = drizzle({ tables: { posts: {} }, version: '7' })
    await expect(run(migrateRegenerate)).resolves.toMatchObject({
      result: { migration: `${REGENERATED}.ts`, written: true },
    })
  })
})
