import type { Config } from 'payload'

import { extractPlainText, localizeHref } from '@pravahaone/payload-content/lib'
import { registerSearchable } from '@pravahaone/payload-content/registries'
import {
  ORDERS_PATH,
  STORE_PATHS,
  STORE_SEGMENT,
} from '@pravahaone/payload-store/lib'
import { getStoreOptions } from '@pravahaone/payload-store/options'
import { STORE_PERMISSIONS } from '@pravahaone/payload-store/roles'

import {
  MEDIA_UPLOAD_CAPABILITY,
  PANEL_CAPABILITY,
  type CapabilityDeclaration,
  type RoleInput,
} from '../../access/capabilities'
import {
  buildStaticLabel,
  createTranslatedLabel,
} from '../../translations/labels'
import type { PluginDefaultTranslationsObject } from '../../translations/types'
import { registerCapabilities, registerRoles } from '../access'
import { registerDefaultAccess } from '../default-access'
import { registerPolicy } from '../policy'
import { registerUploads } from '../registry'
import { registerAccountNav, reservePaths } from '../routes'
import { createCapabilityDeclaration, declareAccess } from './declare-access'

// What the platform knows of the store plugin: its
// capabilities and roles, deny-by-default access, its paths and navigation, and its and
// the ecommerce plugin's collections' access as the audit reads it. Store
// tells the platform none of it.

const {
  manageProducts: MANAGE_PRODUCTS,
  manageInventory: MANAGE_INVENTORY,
  manageStoreSettings: MANAGE_STORE_SETTINGS,
  manageOrders: MANAGE_ORDERS,
} = STORE_PERMISSIONS

type CoreKey = keyof PluginDefaultTranslationsObject['core']
const inEveryLanguage = (key: CoreKey) =>
  buildStaticLabel((file) => file.core[key])

const CAPABILITIES: readonly CapabilityDeclaration[] = (
  [
    [MANAGE_PRODUCTS, 'manageProducts'],
    [MANAGE_INVENTORY, 'manageInventory'],
    [MANAGE_ORDERS, 'manageOrders'],
    [MANAGE_STORE_SETTINGS, 'manageStoreSettings'],
  ] as const
).map(([key, name]) => ({
  key,
  description: inEveryLanguage(`store.capabilities.${name}`),
}))

// Profile's, named rather than imported: an order's account is optional.
const FIND_USERS = 'profile.find'

/**
 * The module's preset roles. None carries a location: the store is one
 * operation for the whole organization, and its people work every
 * location's shelf and counter. Fulfillment hands an
 * order to a person, so it finds people: a customer's name, email and
 * phone, no more.
 */
const ROLES: readonly RoleInput[] = [
  {
    key: 'administrator',
    label: inEveryLanguage('store.roles.administrator.label'),
    description: inEveryLanguage('store.roles.administrator.description'),
    grants: [
      PANEL_CAPABILITY,
      MEDIA_UPLOAD_CAPABILITY,
      FIND_USERS,
      MANAGE_PRODUCTS,
      MANAGE_INVENTORY,
      MANAGE_ORDERS,
      MANAGE_STORE_SETTINGS,
    ],
  },
  {
    key: 'merchandiser',
    label: inEveryLanguage('store.roles.merchandiser.label'),
    description: inEveryLanguage('store.roles.merchandiser.description'),
    // A product has pictures.
    grants: [
      PANEL_CAPABILITY,
      MEDIA_UPLOAD_CAPABILITY,
      MANAGE_PRODUCTS,
      MANAGE_INVENTORY,
    ],
    // Reads nobody's data: a product is public once published.
    requires: { twoFactor: false },
  },
  {
    key: 'inventory-manager',
    label: inEveryLanguage('store.roles.inventory-manager.label'),
    description: inEveryLanguage('store.roles.inventory-manager.description'),
    enabled: false,
    grants: [PANEL_CAPABILITY, MANAGE_INVENTORY],
    requires: { twoFactor: false },
  },
  {
    key: 'fulfillment',
    label: inEveryLanguage('store.roles.fulfillment.label'),
    description: inEveryLanguage('store.roles.fulfillment.description'),
    grants: [PANEL_CAPABILITY, FIND_USERS, MANAGE_ORDERS],
  },
]

const PUBLIC = { kind: 'public' } as const
const BY_CATALOG = createCapabilityDeclaration(MANAGE_PRODUCTS)
const BY_MANAGER = createCapabilityDeclaration(MANAGE_STORE_SETTINGS)
const CATALOG_LIST = {
  create: BY_CATALOG,
  delete: BY_CATALOG,
  read: PUBLIC,
  update: BY_CATALOG,
}
const PRODUCT = {
  create: BY_CATALOG,
  delete: BY_CATALOG,
  read: {
    capabilities: [MANAGE_PRODUCTS, MANAGE_INVENTORY],
    kind: 'published',
  } as const,
  update: createCapabilityDeclaration(MANAGE_PRODUCTS, MANAGE_INVENTORY),
}
const OWN = { capabilities: [MANAGE_STORE_SETTINGS], kind: 'owner' } as const
// A spreadsheet is reached by staff, each the files of the collections
// their capabilities cover.
const BY_STAFF = createCapabilityDeclaration(
  MANAGE_PRODUCTS,
  MANAGE_INVENTORY,
  MANAGE_ORDERS,
  MANAGE_STORE_SETTINGS,
)
const SPREADSHEETS = {
  create: BY_STAFF,
  delete: BY_STAFF,
  read: BY_STAFF,
  update: { kind: 'nobody' },
} as const

const CONTENT_PLUGIN_SLUG = '@pravahaone/payload-content'

/**
 * Registers what the platform knows of store that no option decides, and,
 * where the site runs content, its products in the site's search: published
 * by slug, indexing the description; `pravaha()` calls it where the plugin
 * is installed.
 */
export const registerStore = (
  config: Config,
  plugins: Record<string, unknown>,
  disabled: boolean,
): void => {
  registerCapabilities(config, 'store', CAPABILITIES)
  registerRoles(config, 'store', ROLES)
  registerDefaultAccess(config, 'store', {
    collections: {
      // A guest's cart, reached by its secret.
      carts: { guests: true, kind: 'account-owned' },
      categories: 'public-read',
      coupons: 'staff',
      // The catalog's spreadsheets, where the site adds Payload's
      // import-export plugin with the store's entry.
      exports: 'staff',
      imports: 'staff',
      orders: 'account-owned',
      'product-collections': 'public-read',
      products: 'public-read',
      transactions: 'staff',
      variantOptions: 'public-read',
      variants: 'public-read',
      variantTypes: 'public-read',
    },
  })
  registerPolicy(config, {
    // A disabled store sells nothing, and still deletes abandoned checkouts.
    features: {
      store: {
        label: createTranslatedLabel('core:policy.store'),
        on: () => !disabled,
      },
    },
    values: {
      abandonedCheckoutDays: {
        label: createTranslatedLabel('core:policy.abandonedCheckoutDays'),
        read: (payload) => {
          const days = getStoreOptions(payload).retention.abandonedCheckoutDays
          return days === false ? null : String(days)
        },
      },
    },
  })
  if (!plugins[CONTENT_PLUGIN_SLUG]) return
  registerSearchable(config, [
    {
      collection: 'products',
      href: (locales, slug, locale) =>
        localizeHref(locales, `/${STORE_SEGMENT}/products/${slug}`, locale),
      label: 'store.search.group',
      priority: 25,
      toRow: (document) => ({
        bodyText: extractPlainText(document.description),
      }),
    },
  ])
}

/**
 * Store's part once every plugin has run: its paths, its navigation unless
 * the plugin is disabled, the spreadsheets' files stored where member
 * documents are, and the collections it and the ecommerce plugin make
 * declared to the access audit. `pravaha()`'s closing plugin calls it
 * before the survey.
 */
export const finalizeStore = (config: Config, disabled: boolean): void => {
  reservePaths(config, 'store', STORE_PATHS)
  // A spreadsheet of orders holds people's details: the private bucket,
  // where the site has the spreadsheets.
  registerUploads(config, {
    private: ['exports', 'imports'].filter((slug) =>
      config.collections?.some((collection) => collection.slug === slug),
    ),
  })
  if (!disabled) {
    registerAccountNav(config, 'store', [
      {
        href: ORDERS_PATH,
        label: 'store.nav.orders',
        icon: 'package',
        placement: ['account'],
        order: 55,
      },
    ])
  }
  declareAccess(config, {
    collections: {
      carts: { create: PUBLIC, delete: OWN, read: OWN, update: OWN },
      categories: CATALOG_LIST,
      coupons: {
        create: BY_MANAGER,
        delete: BY_MANAGER,
        read: BY_MANAGER,
        update: BY_MANAGER,
      },
      orders: {
        create: BY_MANAGER,
        delete: BY_MANAGER,
        read: {
          capabilities: [MANAGE_ORDERS, MANAGE_STORE_SETTINGS],
          kind: 'owner',
        },
        update: createCapabilityDeclaration(MANAGE_ORDERS),
      },
      exports: SPREADSHEETS,
      imports: SPREADSHEETS,
      'product-collections': CATALOG_LIST,
      products: PRODUCT,
      transactions: {
        create: BY_MANAGER,
        delete: BY_MANAGER,
        read: createCapabilityDeclaration(MANAGE_ORDERS, MANAGE_STORE_SETTINGS),
        update: BY_MANAGER,
      },
      variantOptions: CATALOG_LIST,
      variants: PRODUCT,
      variantTypes: CATALOG_LIST,
    },
  })
}
