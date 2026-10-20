import { describe, expect, it } from 'vitest'

import type { SanitizedConfig } from 'payload'

import {
  createAccessRegistry,
  permissionHelpers,
  declarationOf,
  declareCapabilities,
  declareRoles,
  fromRoles,
  twoFactorByRoles,
  type CapabilityRequest,
  type Permission,
} from '../src/access'

describe('permissionHelpers()', () => {
  const PERMISSIONS = {
    manageOrders: 'shop.orders',
    manageInventory: 'shop.stock',
  }
  type ShopAccess = Record<keyof typeof PERMISSIONS, Permission>
  const staffDecides: Permission = ({ req }) =>
    (req.user as { staff?: boolean } | null)?.staff === true
  const requestDeciding = (access: ShopAccess, user: unknown) =>
    ({
      payload: {
        config: { custom: { access } } as unknown as SanitizedConfig,
      },
      user,
    }) as CapabilityRequest
  const { can, canFieldLevel, hasAnyPermission } = permissionHelpers(
    PERMISSIONS,
    (config) => (config.custom as { access: ShopAccess }).access,
  )
  const access = { manageOrders: staffDecides, manageInventory: () => false }
  const staff = { staff: true }

  it("asks the site's permission each capability names, any of several, and refuses one none answers or one that answers no boolean", () => {
    expect(
      hasAnyPermission(requestDeciding(access, staff), 'shop.orders'),
    ).toBe(true)
    expect(hasAnyPermission(requestDeciding(access, staff), 'shop.stock')).toBe(
      false,
    )
    expect(
      hasAnyPermission(
        requestDeciding(access, staff),
        'shop.stock',
        'shop.orders',
      ),
    ).toBe(true)
    expect(hasAnyPermission(requestDeciding(access, null), 'shop.orders')).toBe(
      false,
    )
    // Two requests, two sites' permissions: nothing is held on a process global.
    expect(
      hasAnyPermission(
        requestDeciding({ ...access, manageInventory: () => true }, null),
        'shop.stock',
      ),
    ).toBe(true)
    expect(() =>
      hasAnyPermission(requestDeciding(access, staff), 'shop.prices'),
    ).toThrow('no permission answers "shop.prices"')
    // A site's function that answers a query or a promise is refused, by name.
    const loose = {
      manageOrders: (() => ({ id: { exists: true } })) as unknown as Permission,
      manageInventory: (() => Promise.resolve(true)) as unknown as Permission,
    }
    expect(() =>
      hasAnyPermission(requestDeciding(loose, staff), 'shop.orders'),
    ).toThrow('the permission `manageOrders` answered object')
    expect(() =>
      hasAnyPermission(requestDeciding(loose, staff), 'shop.stock'),
    ).toThrow('the permission `manageInventory` answered a promise')
  })

  it('refuses to build a rule asking a capability no permission answers', () => {
    expect(() => can('shop.orders', 'shop.prices')).toThrow(
      'no permission answers "shop.prices"',
    )
    expect(() => canFieldLevel('shop.prices')).toThrow('"shop.prices"')
  })

  it('builds collection and field rules that declare the capabilities they ask about', async () => {
    const rule = can('shop.orders', 'shop.stock')
    const field = canFieldLevel('shop.orders')
    expect(declarationOf(rule)).toEqual({
      capabilities: ['shop.orders', 'shop.stock'],
      kind: 'capability',
    })
    expect(declarationOf(field)).toEqual({
      capabilities: ['shop.orders'],
      kind: 'capability',
    })
    const req = (user: unknown) => requestDeciding(access, user)
    expect(await rule({ req: req(staff) } as never)).toBe(true)
    expect(await rule({ req: req({ staff: false }) } as never)).toBe(false)
    expect(await field({ req: req(staff) } as never)).toBe(true)
  })
})

describe('fromRoles()', () => {
  const registry = createAccessRegistry()
  declareRoles(registry, 'shop', [
    {
      key: 'clerk',
      label: 'Clerk',
      description: 'Works the orders.',
      grants: ['shop.orders'],
    },
  ])
  const asking = (user: unknown, custom: object) => ({
    req: {
      payload: { config: { custom } as unknown as SanitizedConfig },
      user,
    } as CapabilityRequest,
  })
  const { manageOrders } = fromRoles({ manageOrders: 'shop.orders' })

  it('answers each permission from the roles on the request’s config, and refuses every one when pravaha() is not configured', () => {
    const underPravaha = { pravaha: { access: registry } }
    const clerk = { grants: [{ role: 'shop:clerk' }] }
    expect(manageOrders(asking(clerk, underPravaha))).toBe(true)
    expect(manageOrders(asking({ grants: [] }, underPravaha))).toBe(false)
    expect(manageOrders(asking(clerk, {}))).toBe(false)
  })
})

describe('twoFactorByRoles', () => {
  const asking = (user: unknown, enforceTwoFactor: boolean) => {
    const registry = createAccessRegistry()
    registry.enforceTwoFactor = enforceTwoFactor
    declareRoles(registry, 'shop', [
      {
        key: 'clerk',
        label: 'Clerk',
        description: 'Works the orders.',
        grants: ['shop.orders'],
      },
      {
        key: 'writer',
        label: 'Writer',
        description: 'Writes the pages.',
        grants: ['shop.pages'],
        requires: { twoFactor: false },
      },
    ])
    return {
      req: {
        payload: {
          config: {
            custom: { pravaha: { access: registry } },
          } as unknown as SanitizedConfig,
        },
        user,
      } as CapabilityRequest,
    }
  }
  const clerk = { grants: [{ role: 'shop:clerk' }] }

  it('says yes for the holder of a role that asks for two-step verification, enrolled or not, where the site enforces it', () => {
    expect(twoFactorByRoles(asking(clerk, true))).toBe(true)
    expect(
      twoFactorByRoles(asking({ ...clerk, twoFactorEnabled: true }, true)),
    ).toBe(true)
    expect(twoFactorByRoles(asking(clerk, false))).toBe(false)
  })

  it('says no for a member with no such role, whatever they turned on, and for a grant that has lapsed', () => {
    expect(twoFactorByRoles(asking({ grants: [] }, true))).toBe(false)
    expect(
      twoFactorByRoles(asking({ grants: [], twoFactorEnabled: true }, true)),
    ).toBe(false)
    expect(
      twoFactorByRoles(asking({ grants: [{ role: 'shop:writer' }] }, true)),
    ).toBe(false)
    expect(
      twoFactorByRoles(
        asking(
          { grants: [{ role: 'shop:clerk', until: '2000-01-01T00:00:00Z' }] },
          true,
        ),
      ),
    ).toBe(false)
    expect(twoFactorByRoles(asking(null, true))).toBe(false)
  })
})

describe('fromRoles() by location', () => {
  const registry = createAccessRegistry()
  declareCapabilities(registry, 'inn', [
    { key: 'inn.coordinate', description: 'Confirm stays.', scope: 'location' },
    { key: 'inn.panel', description: 'Open the panel.' },
  ])
  declareRoles(registry, 'inn', [
    {
      key: 'coordinator',
      label: 'Coordinator',
      description: 'Confirms stays where granted.',
      grants: ['inn.coordinate', 'inn.panel'],
      scope: 'location',
    },
    {
      key: 'manager',
      label: 'Manager',
      description: 'Confirms stays everywhere.',
      grants: ['inn.coordinate'],
    },
  ])
  const asking = (user: unknown) => ({
    req: {
      payload: {
        config: {
          custom: { pravaha: { access: registry } },
        } as unknown as SanitizedConfig,
      },
      user,
    } as CapabilityRequest,
  })
  const at = (...locations: unknown[]) => ({
    grants: [{ locations, role: 'inn:coordinator' }],
  })
  const byLocation = fromRoles(
    { coordinates: 'inn.coordinate', opensPanel: 'inn.panel' },
    { byLocation: ['coordinates'] },
  )
  const plain = fromRoles({ coordinates: 'inn.coordinate' })

  it('answers where a per-location grant holds, everywhere for a site-wide one, and nowhere for one naming no location', () => {
    expect(byLocation.coordinates(asking(at('a', { id: 'b' })))).toEqual([
      'a',
      'b',
    ])
    expect(
      byLocation.coordinates(asking({ grants: [{ role: 'inn:manager' }] })),
    ).toBe(true)
    expect(byLocation.coordinates(asking(at()))).toBe(false)
    expect(byLocation.opensPanel(asking(at()))).toBe(false)
    // A capability not declared per location holds outright through the grant.
    expect(byLocation.opensPanel(asking(at('a')))).toBe(true)
  })

  it('answers a permission that cannot say where only for a holder everywhere', () => {
    expect(plain.coordinates(asking(at('a')))).toBe(false)
    expect(
      plain.coordinates(asking({ grants: [{ role: 'inn:manager' }] })),
    ).toBe(true)
  })
})
