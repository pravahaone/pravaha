import { existsSync, readFileSync, writeFileSync } from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { isDeepStrictEqual } from 'node:util'
import { describe, expect, it } from 'vitest'

import {
  getAccessRegistry,
  getAccessDeclaration,
  buildPublishedWhere,
} from '@pravahaone/core/access'
import { requirePravahaRegistry } from '@pravahaone/core/plugin'

import configPromise from '@/payload.config'

/**
 * Who may do what, as a committed file: every role this
 * site has on, a visitor and an account holder, against every
 * collection's and global's operations, asked of the built config, each
 * collection's own access with deny-by-default access over it, as a request meets them.
 * The access matrix document is generated and compared here, so any change
 * to who may do what is a diff somebody reads, whichever file caused it. To
 * accept a change: `UPDATE_ACCESS_MATRIX=1 pnpm starter test:int`.
 *
 * A letter is an operation allowed outright (C, R, U, D); lower case is
 * allowed for some documents, by a query (the person's own, the published);
 * a dash is refused; `?` is an access function that reads a record to
 * answer, and this test has no database to give it. A per-location role is
 * asked as granted at one location; where else it is refused is asked
 * below, of the same built config.
 */
const FILE = path.resolve(
  path.dirname(fileURLToPath(import.meta.url)),
  '../../access-matrix.md',
)

type Access = (args: unknown) => unknown

const ask = async (
  access: Access | undefined,
  config: unknown,
  user: unknown,
  letter: string,
  payloadAPI = 'REST',
) => {
  if (!access) return '!'
  try {
    const result = await access({
      req: {
        context: {},
        headers: new Headers(),
        // The config is what deny-by-default access is read from; there is no database.
        payload: { config, logger: { warn: () => undefined } },
        payloadAPI,
        query: {},
        user,
      },
    })
    if (result === true) return letter
    if (result && typeof result === 'object') return letter.toLowerCase()
    return '-'
  } catch {
    return '?'
  }
}

describe('the access matrix', () => {
  it('is what access-matrix.md says', async () => {
    const config = await configPromise
    const declared = [...getAccessRegistry(config).roles.values()]
    const roles = declared
      .filter((role) => role.enabled)
      .map((role) => role.key)
      .sort()
    const perLocation = new Set(
      declared
        .filter((role) => role.scope === 'location')
        .map((role) => role.key),
    )
    const off = [...getAccessRegistry(config).roles.values()]
      .filter((role) => !role.enabled)
      .map((role) => role.key)
      .sort()

    const superuser = {
      collection: 'users',
      grants: [{ role: 'core:superuser' }],
      id: 'matrix',
      twoFactorEnabled: true,
    }
    const people: [string, unknown, string?][] = [
      ['visitor', null],
      ['account holder', { collection: 'users', grants: [], id: 'matrix' }],
      ...roles.map((role): [string, unknown] => [
        role,
        {
          collection: 'users',
          // A per-location role is asked as granted at one location.
          grants: [
            perLocation.has(role)
              ? { locations: ['matrix-location'], role }
              : { role },
          ],
          id: 'matrix',
          twoFactorEnabled: true,
        },
      ]),
      // The most any agent reaches: the superuser's, through `/api/mcp`.
      ['agent of core:superuser', superuser, 'MCP'],
    ]

    const header = `| | ${people.map(([name]) => name).join(' | ')} |`
    const rule = `| --- | ${people.map(() => '---').join(' | ')} |`
    const lines: string[] = []

    for (const collection of [...config.collections].sort((a, b) =>
      a.slug.localeCompare(b.slug),
    )) {
      const cells: string[] = []
      for (const [, user, api] of people) {
        const access = collection.access as Record<string, Access | undefined>
        cells.push(
          (
            await Promise.all([
              ask(access.create, config, user, 'C', api),
              ask(access.read, config, user, 'R', api),
              ask(access.update, config, user, 'U', api),
              ask(access.delete, config, user, 'D', api),
            ])
          ).join(''),
        )
      }
      lines.push(`| \`${collection.slug}\` | ${cells.join(' | ')} |`)
    }
    for (const global of [...config.globals].sort((a, b) =>
      a.slug.localeCompare(b.slug),
    )) {
      const cells: string[] = []
      for (const [, user, api] of people) {
        const access = global.access as Record<string, Access | undefined>
        cells.push(
          (
            await Promise.all([
              ask(access.read, config, user, 'R', api),
              ask(access.update, config, user, 'U', api),
            ])
          ).join(''),
        )
      }
      lines.push(`| \`${global.slug}\` (global) | ${cells.join(' | ')} |`)
    }

    const text = [
      '# Who may do what',
      '',
      '<!-- Generated by apps/starter/test/int/access-matrix.int.spec.ts. Do not edit:',
      '     run `UPDATE_ACCESS_MATRIX=1 pnpm starter test:int` and read the diff. -->',
      '',
      'Each role this site has on, a visitor and an account holder, against',
      'every collection and global of `apps/starter`, asked of the built config: the',
      "collection's own access with deny-by-default access over it. `C`, `R`, `U`, `D`",
      'are create, read, update and delete allowed outright; lower case is allowed',
      'for some documents, by a query (the person’s own, the published, those at',
      'the locations a per-location grant names); `-` is refused; `?` depends on a',
      'record the database holds. A role granted per location is asked',
      'as granted at one. It covers collections and globals. Fields, endpoints (the',
      'site’s `access-endpoints.json`; an app’s routes in its own',
      '`access-routes.json`) and jobs are not in it. The last column is an AI',
      'agent acting for the superuser through `/api/mcp`, the most any agent',
      'reaches: `access.agents` in `pravaha.config.ts`, within its person’s access.',
      '',
      `Deny-by-default access is in \`${(config.custom as { pravaha: { config: { access: { denyByDefault: string } } } }).pravaha.config.access.denyByDefault}\` mode. Roles shipped and off, which grant nothing: ${off.length ? off.map((role) => `\`${role}\``).join(', ') : 'none'}.`,
      '',
      header,
      rule,
      ...lines,
      '',
    ].join('\n')

    if (process.env.UPDATE_ACCESS_MATRIX || !existsSync(FILE)) {
      writeFileSync(FILE, text)
    }
    expect(
      readFileSync(FILE, 'utf8'),
      'Who may do what changed. If that is meant: UPDATE_ACCESS_MATRIX=1 pnpm starter test:int, and commit apps/starter/access-matrix.md.',
    ).toBe(text)
  })

  it('holds each rule to what it declares, for a visitor and an account holder', async () => {
    const config = await configPromise
    const payload = { config, logger: { warn: () => undefined } }
    // A rule that reads a record throws here, with no database to read.
    const answer = async (rule: Access, slug: string, user: unknown) => {
      try {
        return await rule({
          req: {
            context: {},
            headers: new Headers(),
            payload,
            query: {},
            user,
          },
          slug,
        })
      } catch {
        return '?'
      }
    }
    const holder = { collection: 'users', grants: [], id: 'matrix' }
    const isQuery = (result: unknown) =>
      Boolean(result) && typeof result === 'object'
    const wrong: string[] = []
    for (const [key, rule] of requirePravahaRegistry(config).defaultAccess
      .own) {
      const declaration = rule && getAccessDeclaration(rule)
      if (!declaration) continue
      const slug = key.split('.')[1]!
      const visitor = await answer(rule as Access, slug, null)
      const account = await answer(rule as Access, slug, holder)
      const published = buildPublishedWhere(payload as never, slug)
      const fits = (
        {
          capability: [visitor === false, account === false],
          narrowed: [
            isQuery(visitor) && !isDeepStrictEqual(visitor, published),
          ],
          nobody: [visitor === false, account === false],
          owner: [visitor === false],
          public:
            declaration.kind === 'public' && declaration.only
              ? [isDeepStrictEqual(visitor, published)]
              : [visitor === true],
          published: [isDeepStrictEqual(visitor, published)],
          'signed-in': [visitor === false, account === true],
        } as Record<string, boolean[]>
      )[declaration.kind]!
      // Only what was answered is held: `?` read a record.
      const answered = [visitor, account].slice(0, fits.length)
      if (fits.some((fit, at) => !fit && answered[at] !== '?')) {
        wrong.push(
          `${key}: declared ${declaration.kind}${'only' in declaration && declaration.only ? `:${declaration.only}` : ''}; a visitor is answered ${JSON.stringify(visitor)}, an account holder ${JSON.stringify(account)}`,
        )
      }
    }
    expect(
      wrong,
      'A rule answers other than its declaration says: correct the declaration in its adapter, or the rule.',
    ).toEqual([])
  })
})

describe('a per-location grant, as this site wires it', () => {
  const asking = async (collection: string, role: string, at: string) => {
    const config = await configPromise
    const access = config.collections.find((each) => each.slug === collection)
      ?.access as Record<string, Access>
    return access.read!({
      req: {
        context: {},
        headers: new Headers(),
        payload: { config, logger: { warn: () => undefined } },
        query: {},
        user: {
          collection: 'users',
          grants: [{ locations: [at], role }],
          id: 'matrix',
          twoFactorEnabled: true,
        },
      },
    })
  }

  it('reads the stays and the registrations at the grant’s locations, and none elsewhere', async () => {
    for (const [collection, role, path] of [
      ['reservations', 'reservation:stay-coordinator', 'resource.location'],
      ['registrations', 'reservation:event-coordinator', 'event.location'],
    ] as const) {
      const here = JSON.stringify(await asking(collection, role, 'here'))
      expect(here, collection).toContain(`"${path}":{"in":["here"]}`)
      expect(here, collection).not.toContain('there')
      const there = JSON.stringify(await asking(collection, role, 'there'))
      expect(there, collection).toContain(`"${path}":{"in":["there"]}`)
      expect(there, collection).not.toContain('"here"')
    }
  })
})
