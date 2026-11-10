import { afterAll, beforeAll, describe, expect, it } from 'vitest'

import { getPayload, type Payload } from 'payload'

import { searchableOf } from '@pravahaone/payload-content/registries'
import { STORE_PATHS } from '@pravahaone/payload-store'

import config from '../../dev/store.config'
import { accessOf, declarationOf } from '../../src/access'
import {
  accountNavOf,
  pravahaRegistry,
  reservedPathsOf,
} from '../../src/plugin'

/**
 * The store plugin under `pravaha()`: what the platform registers for it,
 * which the plugin tells it none of.
 */

let payload: Payload

beforeAll(async () => {
  payload = await getPayload({ config })
})

afterAll(async () => {
  await payload.db.destroy?.()
})

const MANAGE_PRODUCTS = 'store.manageProducts'
const MANAGE_INVENTORY = 'store.manageInventory'
const MANAGE_ORDERS = 'store.manageOrders'
const MANAGE_STORE_SETTINGS = 'store.manageStoreSettings'
const by = (...capabilities: string[]) => ({ capabilities, kind: 'capability' })
const owner = (...capabilities: string[]) => ({ capabilities, kind: 'owner' })
const PUBLIC = { kind: 'public' }
const list = {
  create: by(MANAGE_PRODUCTS),
  delete: by(MANAGE_PRODUCTS),
  read: PUBLIC,
}
const product = {
  create: by(MANAGE_PRODUCTS),
  delete: by(MANAGE_PRODUCTS),
  read: {
    capabilities: [MANAGE_PRODUCTS, MANAGE_INVENTORY],
    kind: 'published',
  },
  update: by(MANAGE_PRODUCTS, MANAGE_INVENTORY),
}

/** Each operation's rule as the audit reads it, by `collections.<slug>` or `globals.<slug>`. */
const DECLARED: Record<string, Record<string, unknown>> = {
  'collections.addresses': {
    create: { kind: 'signed-in' },
    delete: owner(MANAGE_STORE_SETTINGS),
    read: owner(MANAGE_STORE_SETTINGS),
    update: owner(MANAGE_STORE_SETTINGS),
  },
  'collections.carts': {
    create: PUBLIC,
    delete: owner(MANAGE_STORE_SETTINGS),
    read: owner(MANAGE_STORE_SETTINGS),
    update: owner(MANAGE_STORE_SETTINGS),
  },
  'collections.categories': { ...list, update: by(MANAGE_PRODUCTS) },
  'collections.coupons': {
    create: by(MANAGE_STORE_SETTINGS),
    delete: by(MANAGE_STORE_SETTINGS),
    read: by(MANAGE_STORE_SETTINGS),
    update: by(MANAGE_STORE_SETTINGS),
  },
  'collections.orders': {
    create: by(MANAGE_STORE_SETTINGS),
    delete: by(MANAGE_STORE_SETTINGS),
    read: owner(MANAGE_ORDERS, MANAGE_STORE_SETTINGS),
    update: by(MANAGE_ORDERS),
  },
  'collections.product-collections': { ...list, update: by(MANAGE_PRODUCTS) },
  'collections.products': product,
  'collections.transactions': {
    create: by(MANAGE_STORE_SETTINGS),
    delete: by(MANAGE_STORE_SETTINGS),
    read: by(MANAGE_ORDERS, MANAGE_STORE_SETTINGS),
    update: by(MANAGE_STORE_SETTINGS),
  },
  'collections.variantOptions': { ...list, update: by(MANAGE_PRODUCTS) },
  'collections.variants': product,
  'collections.variantTypes': { ...list, update: by(MANAGE_PRODUCTS) },
  'globals.store-settings': {
    read: by(MANAGE_STORE_SETTINGS),
    update: by(MANAGE_STORE_SETTINGS),
  },
}

describe('storePlugin() under pravaha()', () => {
  it('declares the capabilities and four roles, none with a location and one not offered', () => {
    const { capabilities, roles } = accessOf(payload)
    for (const key of [
      MANAGE_PRODUCTS,
      MANAGE_INVENTORY,
      MANAGE_ORDERS,
      MANAGE_STORE_SETTINGS,
    ]) {
      expect(capabilities.get(key)?.module, key).toBe('store')
    }
    const grantsOf = (role: string) => roles.get(role)!.grants as string[]
    expect(grantsOf('store:administrator')).toEqual(
      expect.arrayContaining([
        ...grantsOf('store:merchandiser'),
        ...grantsOf('store:fulfillment'),
        MANAGE_STORE_SETTINGS,
      ]),
    )
    expect(grantsOf('store:merchandiser')).not.toContain(MANAGE_ORDERS)
    expect(grantsOf('store:inventory-manager')).toEqual([
      'core.panel',
      MANAGE_INVENTORY,
    ])
    expect(roles.get('store:inventory-manager')!.enabled).toBe(false)
    // Fulfillment hands an order to a person.
    expect(grantsOf('store:fulfillment')).toContain('profile.find')
  })

  it('reserves its paths and registers the orders in the account', () => {
    for (const path of STORE_PATHS) {
      expect(reservedPathsOf(payload.config)).toContainEqual([path, 'store'])
    }
    expect(
      accountNavOf(payload.config, 'account').map((entry) => entry.href),
    ).toContain('/account/orders')
  })

  it('puts its products in the site’s search, by slug', () => {
    const entry = searchableOf(payload.config).find(
      (candidate) => candidate.collection === 'products',
    )
    expect(entry?.href(['en', 'es'], 'daybook', 'es')).toBe(
      '/es/store/products/daybook',
    )
  })

  it('declares every operation of its and the ecommerce plugin’s collections to the audit', () => {
    const { own } = pravahaRegistry(payload.config).defaultAccess
    for (const [entity, operations] of Object.entries(DECLARED)) {
      for (const [operation, declaration] of Object.entries(operations)) {
        const key = `${entity}.${operation}`
        expect(declarationOf(own.get(key)), key).toEqual(declaration)
      }
    }
  })
})
