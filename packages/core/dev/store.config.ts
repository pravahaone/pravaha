import path from 'node:path'
import { fileURLToPath } from 'node:url'

import { postgresAdapter } from '@payloadcms/db-postgres'
import { buildConfig } from 'payload'

import {
  CONTENT_PERMISSIONS,
  content,
  searchIndex,
} from '@pravahaone/payload-content'
import {
  LOCATION_PERMISSIONS,
  locationPlugin,
  getOrganizationIdentity,
} from '@pravahaone/payload-location'
import { messagingPlugin } from '@pravahaone/payload-messaging'
import { PAYMENT_PERMISSIONS, paymentPlugin } from '@pravahaone/payload-payment'
import { stripeAdapter } from '@pravahaone/payload-payment/stripe'
import { PROFILE_PERMISSIONS, profilePlugin } from '@pravahaone/payload-profile'
import { STORE_PERMISSIONS, storePlugin } from '@pravahaone/payload-store'

import { audiencesByRoles, createRolePermissions } from '../src/access'
import { defaultEditor } from '../src/editor'
import { createHolderRecipients, mailSite, pravaha } from '../src/plugin'
import config from './pravaha.config'

const dirname = path.dirname(fileURLToPath(import.meta.url))

/**
 * Core with the store module, beside the profile module, the payment
 * module, the content and the locations it builds on: what the platform
 * registers for it. Its own Postgres schema in core's database, so it never
 * pushes over `payload.config.ts`. The processor is a fake the suite never
 * reaches.
 */
export default buildConfig({
  db: postgresAdapter({
    idType: 'uuidv7',
    migrationDir: path.resolve(dirname, 'migrations'),
    pool: {
      connectionString:
        process.env.PRAVAHA_CORE_DATABASE_URL ||
        'postgresql://localhost:5432/pravaha_core',
    },
    push: true,
    schemaName: 'store',
  }),
  editor: defaultEditor({ linkCollections: [] }),
  plugins: [
    ...pravaha(config, {
      media: { staticDir: path.resolve(dirname, 'media') },
    }),
    messagingPlugin({ site: mailSite(config) }),
    profilePlugin({ access: createRolePermissions(PROFILE_PERMISSIONS) }),
    paymentPlugin({
      access: createRolePermissions(PAYMENT_PERMISSIONS),
      payee: getOrganizationIdentity,
      processors: [
        stripeAdapter({
          secretKey: 'sk_test_fake',
          webhookSecret: 'whsec_fake',
        }),
      ],
    }),
    ...content({
      access: {
        ...createRolePermissions(CONTENT_PERMISSIONS),
        ...audiencesByRoles,
      },
      notify: {
        legal: createHolderRecipients(CONTENT_PERMISSIONS.updateLegalDocuments),
      },
    }),
    locationPlugin({ access: createRolePermissions(LOCATION_PERMISSIONS) }),
    storePlugin({
      access: createRolePermissions(STORE_PERMISSIONS),
      notify: {
        orders: createHolderRecipients(STORE_PERMISSIONS.manageOrders),
      },
      payAtPickup: true,
    }),
    searchIndex,
  ],
  secret: process.env.PAYLOAD_SECRET || 'pravaha-core-dev',
  telemetry: false,
  typescript: { declare: false },
})
