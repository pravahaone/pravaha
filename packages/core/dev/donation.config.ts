import path from 'node:path'
import { fileURLToPath } from 'node:url'

import { postgresAdapter } from '@payloadcms/db-postgres'
import { buildConfig } from 'payload'

import {
  DONATION_PERMISSIONS,
  donationPlugin,
} from '@pravahaone/payload-donation'
import {
  LOCATION_PERMISSIONS,
  locationPlugin,
  getOrganizationIdentity,
} from '@pravahaone/payload-location'
import { messagingPlugin } from '@pravahaone/payload-messaging'
import { PAYMENT_PERMISSIONS, paymentPlugin } from '@pravahaone/payload-payment'
import { stripeAdapter } from '@pravahaone/payload-payment/stripe'
import { PROFILE_PERMISSIONS, profilePlugin } from '@pravahaone/payload-profile'

import { createRolePermissions } from '../src/access'
import { defaultEditor } from '../src/editor'
import { createHolderRecipients, mailSite, pravaha } from '../src/plugin'
import config from './pravaha.config'

const dirname = path.dirname(fileURLToPath(import.meta.url))

/**
 * Core with the donation module, beside the profile module, the payment
 * module and the locations it builds on: what the platform registers for
 * it. Its own Postgres schema in core's database, so it never pushes over
 * `payload.config.ts`. The processor is a fake the suite never reaches.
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
    schemaName: 'donation',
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
    locationPlugin({ access: createRolePermissions(LOCATION_PERMISSIONS) }),
    donationPlugin({
      access: createRolePermissions(DONATION_PERMISSIONS),
      notify: {
        failedPayments: createHolderRecipients(
          PAYMENT_PERMISSIONS.reconcilePayments,
        ),
      },
    }),
  ],
  secret: process.env.PAYLOAD_SECRET || 'pravaha-core-dev',
  telemetry: false,
  typescript: { declare: false },
})
