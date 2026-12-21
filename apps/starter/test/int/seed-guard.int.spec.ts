import { afterAll, afterEach, describe, expect, it, vi } from 'vitest'

import { getPayload } from 'payload'

import { seedCommand } from '@/cli/seed'
import { getSeedRefusal } from '@/cli/seed-guard'
import configPromise from '@/payload.config'

const REMOTE = 'postgres://u:p@db.example.com:5432/example'

describe('the seed, which clears every collection first', () => {
  it('runs against a database on this machine', () => {
    expect(getSeedRefusal({})).toBeNull()
    expect(
      getSeedRefusal({ DATABASE_URL: 'postgresql://localhost:5432/pravaha' }),
    ).toBeNull()
    expect(
      getSeedRefusal({ DATABASE_URL: 'postgres://u:p@127.0.0.1/x' }),
    ).toBeNull()
    expect(
      getSeedRefusal({ DATABASE_URL: 'postgres://u:p@[::1]/x' }),
    ).toBeNull()
    expect(
      getSeedRefusal({
        DATABASE_URL: 'postgres://localhost/x',
        NODE_ENV: 'development',
      }),
    ).toBeNull()
  })

  it('refuses a database on another machine, whatever NODE_ENV says', () => {
    expect(getSeedRefusal({ DATABASE_URL: REMOTE })).toMatch(
      /PRAVAHA_ALLOW_SEED/,
    )
    expect(
      getSeedRefusal({ DATABASE_URL: REMOTE, NODE_ENV: 'development' }),
    ).toMatch(/PRAVAHA_ALLOW_SEED/)
  })

  it('refuses in production, and a habitual "true" does not open it', () => {
    expect(getSeedRefusal({ NODE_ENV: 'production' })).toMatch(
      /PRAVAHA_ALLOW_SEED/,
    )
    expect(
      getSeedRefusal({ PRAVAHA_ALLOW_SEED: 'true', DATABASE_URL: REMOTE }),
    ).toMatch(/PRAVAHA_ALLOW_SEED/)
  })

  it('runs when the site says it means it', () => {
    expect(
      getSeedRefusal({
        PRAVAHA_ALLOW_SEED: 'wipe-and-seed',
        NODE_ENV: 'production',
      }),
    ).toBeNull()
    expect(
      getSeedRefusal({
        PRAVAHA_ALLOW_SEED: 'wipe-and-seed',
        DATABASE_URL: REMOTE,
      }),
    ).toBeNull()
  })
})

describe('where the database driver connects', () => {
  afterEach(() => {
    vi.unstubAllEnvs()
  })

  it('reads the host as the driver does, from a host parameter', () => {
    expect(
      getSeedRefusal({
        DATABASE_URL: 'postgresql://localhost/pravaha?host=db.live.example.com',
      }),
    ).toMatch(/PRAVAHA_ALLOW_SEED/)
  })

  it('refuses a socket that is not this machine’s', () => {
    expect(
      getSeedRefusal({
        DATABASE_URL:
          'postgresql:///pravaha?host=/cloudsql/project:region:instance',
      }),
    ).toMatch(/PRAVAHA_ALLOW_SEED/)
    expect(
      getSeedRefusal({ DATABASE_URL: 'postgresql:///pravaha?host=/tmp' }),
    ).toBeNull()
  })

  it('reads PGHOST where the address names no host', () => {
    vi.stubEnv('PGHOST', 'db.live.example.com')
    expect(getSeedRefusal({ DATABASE_URL: 'postgresql:///pravaha' })).toMatch(
      /PRAVAHA_ALLOW_SEED/,
    )
  })
})

const payload = await getPayload({ config: configPromise })

describe('a database that holds accounts the seed did not make', () => {
  const email = `someone-${Date.now()}@real.tld`
  const slug = `seed-guard-${Date.now()}`

  afterAll(async () => {
    await payload.delete({
      collection: 'pages',
      overrideAccess: true,
      where: { slug: { equals: slug } },
    })
    await payload.delete({
      collection: 'users',
      overrideAccess: true,
      where: { email: { equals: email } },
    })
  })

  // Before the guard, the seed itself ran here, which takes more than vitest's five seconds.
  it(
    'is refused before anything is cleared, unless the switch is set',
    { timeout: 120_000 },
    async () => {
      await payload.create({
        collection: 'users',
        data: {
          email,
          emailVerified: true,
          givenName: 'Some',
          name: 'Someone',
        },
        overrideAccess: true,
      })
      // A page of this test's own, which a seed would clear. The number of
      // pages is not held: other files make pages while this one runs.
      const page = await payload.create({
        collection: 'pages',
        data: {
          _status: 'published',
          hero: { type: 'none' },
          layout: [{ blockType: 'content', columns: [] }],
          slug,
          title: 'Seed guard',
        },
        draft: false,
        overrideAccess: true,
      })
      vi.stubEnv('PRAVAHA_ALLOW_SEED', '')
      await expect(
        seedCommand.handler({
          getPayload: async () => payload,
          input: {},
        } as never),
      ).rejects.toThrow(/PRAVAHA_ALLOW_SEED=wipe-and-seed/)
      expect(
        await payload.count({
          collection: 'pages',
          where: { id: { equals: page.id } },
        }),
      ).toEqual({ totalDocs: 1 })
      vi.unstubAllEnvs()
    },
  )
})
