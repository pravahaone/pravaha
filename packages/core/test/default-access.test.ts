import { beforeAll, describe, expect, it, vi } from 'vitest'

import type { Config } from 'payload'

import {
  declareCapabilities,
  declareRoles,
  getDefaultAccessVerdict,
} from '../src/access'
import { canAgentReach } from '../src/access/default-access'
import { createTestAccessRegistry, createTestUser } from '../src/access/testing'
import { defineConfig } from '../src/config'
import {
  createDefaultAccess,
  installDefaultAccess,
  registerDefaultAccess,
  surveyAccess,
} from '../src/plugin/default-access'
import { createRegistry } from '../src/plugin/registry'

const access = createTestAccessRegistry()

beforeAll(() => {
  declareCapabilities(access, 'shop', [
    { key: 'shop.orders', description: 'Work orders.' },
  ])
  declareRoles(access, 'shop', [
    {
      key: 'fulfillment',
      label: 'Fulfillment',
      description: 'Packs and ships orders.',
      grants: ['shop.orders'],
    },
  ])
})

const account = { grants: [], id: 7 }
const packer = { ...createTestUser('shop:fulfillment'), id: 8 }
const author = { ...createTestUser('content:author'), id: 9 }
const superuser = { ...createTestUser('core:superuser'), id: 1 }

describe('getDefaultAccessVerdict', () => {
  it('lets the superuser through everything, registered or not', () => {
    expect(
      getDefaultAccessVerdict({
        access,
        entry: undefined,
        operation: 'delete',
        user: superuser,
      }),
    ).toEqual({
      allowed: true,
    })
  })

  it('keeps a collection nobody registered to the superuser', () => {
    for (const user of [null, account, packer]) {
      expect(
        getDefaultAccessVerdict({
          access,
          entry: undefined,
          operation: 'read',
          user,
        }).allowed,
      ).toBe(false)
    }
  })

  it('lets anyone read what is public-read, and only the module’s people write it', () => {
    const entry = { kind: 'public-read', module: 'shop' } as const
    expect(
      getDefaultAccessVerdict({ access, entry, operation: 'read', user: null })
        .allowed,
    ).toBe(true)
    expect(
      getDefaultAccessVerdict({
        access,
        entry,
        operation: 'update',
        user: account,
      }).allowed,
    ).toBe(false)
    expect(
      getDefaultAccessVerdict({
        access,
        entry,
        operation: 'update',
        user: author,
      }).allowed,
    ).toBe(false)
    expect(
      getDefaultAccessVerdict({
        access,
        entry,
        operation: 'update',
        user: packer,
      }).allowed,
    ).toBe(true)
    expect(
      getDefaultAccessVerdict({
        access,
        entry,
        operation: 'readVersions',
        user: null,
      }).allowed,
    ).toBe(false)
  })

  it('lets a signed-in account reach what is account-owned, and nobody else', () => {
    const entry = { kind: 'account-owned', module: 'shop' } as const
    expect(
      getDefaultAccessVerdict({ access, entry, operation: 'read', user: null })
        .allowed,
    ).toBe(false)
    expect(
      getDefaultAccessVerdict({
        access,
        entry,
        operation: 'update',
        user: account,
      }).allowed,
    ).toBe(true)
    expect(
      getDefaultAccessVerdict({
        access,
        entry,
        operation: 'create',
        user: account,
      }).allowed,
    ).toBe(true)
  })

  it('lets a visitor reach what is account-owned where it lets guests in, never its versions', () => {
    const entry = {
      guests: true,
      kind: 'account-owned',
      module: 'shop',
    } as const
    for (const operation of ['create', 'read', 'update', 'delete'] as const) {
      expect(
        getDefaultAccessVerdict({ access, entry, operation, user: null })
          .allowed,
        operation,
      ).toBe(true)
    }
    expect(
      getDefaultAccessVerdict({
        access,
        entry,
        operation: 'readVersions',
        user: null,
      }).allowed,
    ).toBe(false)
  })

  it('keeps what is staff to the module’s people, another module’s included out', () => {
    const entry = { kind: 'staff', module: 'shop' } as const
    expect(
      getDefaultAccessVerdict({
        access,
        entry,
        operation: 'read',
        user: account,
      }).allowed,
    ).toBe(false)
    expect(
      getDefaultAccessVerdict({
        access,
        entry,
        operation: 'read',
        user: author,
      }).allowed,
    ).toBe(false)
    expect(
      getDefaultAccessVerdict({
        access,
        entry,
        operation: 'read',
        user: packer,
      }).allowed,
    ).toBe(true)
    expect(
      getDefaultAccessVerdict({
        access,
        entry,
        operation: 'create',
        user: null,
      }).allowed,
    ).toBe(false)
    expect(
      getDefaultAccessVerdict({
        access,
        entry: { ...entry, create: 'anyone' },
        operation: 'create',
        user: null,
      }).allowed,
    ).toBe(true)
  })
})

describe('deny-by-default access as baseAccess', () => {
  const build = (mode: 'enforce' | 'report') => {
    const config = {
      collections: [
        { slug: 'orders', access: { read: () => true }, fields: [] },
        { slug: 'forgotten', fields: [] },
      ],
    } as unknown as Config
    const registry = createRegistry(
      config,
      defineConfig({
        access: { denyByDefault: mode },
        site: {
          defaultLocale: 'en',
          timezone: 'UTC',
          locales: [{ code: 'en', label: 'English' }],
        },
      }),
    )
    registry.access = access
    registerDefaultAccess(config, 'shop', { collections: { orders: 'staff' } })
    surveyAccess(config, registry)
    const warn = vi.fn()
    const args = (user: unknown, slug: string) =>
      ({ req: { payload: { logger: { warn } }, user }, slug }) as never
    return { args, registry, warn }
  }

  it('refuses in enforce mode and says nothing', async () => {
    const { args, registry, warn } = build('enforce')
    const read = createDefaultAccess(registry, 'collections', 'read')
    expect(await read(args(account, 'orders'))).toBe(false)
    expect(await read(args(packer, 'orders'))).toBe(true)
    expect(await read(args(account, 'forgotten'))).toBe(false)
    expect(warn).not.toHaveBeenCalled()
  })

  it('in report mode refuses nothing, and reports once what it alone would change', async () => {
    const { args, registry, warn } = build('report')
    const read = createDefaultAccess(registry, 'collections', 'read')
    const update = createDefaultAccess(registry, 'collections', 'update')

    // The collection's own read lets everyone in; deny-by-default access would not.
    expect(await read(args(account, 'orders'))).toBe(true)
    expect(await read(args(account, 'orders'))).toBe(true)
    expect(warn).toHaveBeenCalledTimes(1)
    expect(warn.mock.calls[0]![0]).toMatch(
      /would refuse read orders by an account holder: it is staff/,
    )
    expect([...registry.defaultAccess.reported.values()]).toEqual([2])

    // A collection that names no operation is open to every account today.
    expect(await update(args(account, 'forgotten'))).toBe(true)
    expect(warn).toHaveBeenCalledTimes(2)
    // A visitor is refused by Payload's default too: not news.
    expect(await update(args(null, 'forgotten'))).toBe(true)
    expect(warn).toHaveBeenCalledTimes(2)
  })

  it('refuses in report mode too where an entry says always: Payload’s own collections', async () => {
    const { args, registry, warn } = build('report')
    registerDefaultAccess(
      { custom: { pravaha: registry } } as unknown as Config,
      'system',
      {
        collections: { 'payload-kv': { always: true, kind: 'staff' } },
      },
    )
    const read = createDefaultAccess(registry, 'collections', 'read')
    expect(await read(args(account, 'payload-kv'))).toBe(false)
    expect(await read(args(packer, 'payload-kv'))).toBe(false)
    expect(await read(args(superuser, 'payload-kv'))).toBe(true)
    expect(warn).not.toHaveBeenCalled()
  })

  it('keeps a site’s own baseAccess, and both must allow', async () => {
    const { args, registry } = build('enforce')
    const notArchived = { archived: { not_equals: true } }
    const siteAdmin = () => false
    const config = {
      baseAccess: {
        collections: {
          admin: siteAdmin,
          delete: () => false,
          read: () => notArchived,
        },
      },
    } as unknown as Config
    installDefaultAccess(config, registry)
    const base = config.baseAccess!.collections!
    // The site's query holds where core allows; core's refusal holds too.
    expect(await base.read!(args(packer, 'orders'))).toEqual(notArchived)
    expect(await base.read!(args(account, 'orders'))).toBe(false)
    expect(await base.delete!(args(packer, 'orders'))).toBe(false)
    // An operation core does not set stays the site's.
    expect(base.admin).toBe(siteAdmin)
  })

  it('notes the operations left to Payload’s default', () => {
    const { registry } = build('report')
    expect(registry.defaultAccess.unnamed).toEqual([
      'orders.create',
      'orders.delete',
      'orders.update',
      'forgotten.create',
      'forgotten.delete',
      'forgotten.read',
      'forgotten.update',
    ])
  })
})

describe('an agent on deny-by-default access', () => {
  const agents = {
    delete: ['notes'],
    publish: [],
    read: ['tags'],
    write: ['posts', 'notes'],
  }

  it('reaches only the collections listed, as each list says', () => {
    const reaches = (
      slug: string,
      operation: Parameters<typeof canAgentReach>[3],
    ) => canAgentReach(agents, 'collections', slug, operation)
    expect(reaches('posts', 'create')).toBe(true)
    expect(reaches('posts', 'update')).toBe(true)
    expect(reaches('posts', 'readVersions')).toBe(true)
    expect(reaches('tags', 'read')).toBe(true)
    expect(reaches('tags', 'update')).toBe(false)
    expect(reaches('users', 'read')).toBe(false)
    expect(reaches('posts', 'delete')).toBe(false)
    expect(reaches('notes', 'delete')).toBe(true)
    expect(reaches('posts', 'unlock')).toBe(false)
    expect(canAgentReach(agents, 'globals', 'header', 'read')).toBe(false)
  })

  it('refuses the superuser’s agent outside the lists, in report mode too, and leaves everyone else to deny-by-default access', async () => {
    const config = {
      collections: [{ slug: 'posts', fields: [] }],
    } as unknown as Config
    const registry = createRegistry(
      config,
      defineConfig({
        access: { agents: { write: ['posts'] }, denyByDefault: 'report' },
        site: {
          defaultLocale: 'en',
          timezone: 'UTC',
          locales: [{ code: 'en', label: 'English' }],
        },
      }),
    )
    registry.access = access
    surveyAccess(config, registry)
    const args = (payloadAPI: string, slug: string) =>
      ({
        req: {
          payload: { logger: { warn: vi.fn() } },
          payloadAPI,
          user: superuser,
        },
        slug,
      }) as never
    const del = createDefaultAccess(registry, 'collections', 'delete')
    const update = createDefaultAccess(registry, 'collections', 'update')
    const global = createDefaultAccess(registry, 'globals', 'read')
    expect(await del(args('MCP', 'posts'))).toBe(false)
    expect(await update(args('MCP', 'posts'))).toBe(true)
    expect(await update(args('MCP', 'pages'))).toBe(false)
    expect(await global(args('MCP', 'header'))).toBe(false)
    expect(await del(args('REST', 'posts'))).toBe(true)
  })
})
