import path from 'node:path'
import { fileURLToPath } from 'node:url'

import { postgresAdapter } from '@payloadcms/db-postgres'
import { buildConfig, type Access } from 'payload'

import { CONTENT_PERMISSIONS, content } from '@pravahaone/payload-content'
import { messagingPlugin } from '@pravahaone/payload-messaging'
import { PAYMENT_PERMISSIONS, paymentPlugin } from '@pravahaone/payload-payment'
import { stripeAdapter } from '@pravahaone/payload-payment/stripe'
import { PROFILE_PERMISSIONS, profilePlugin } from '@pravahaone/payload-profile'
import {
  RESERVATION_PERMISSIONS,
  RESERVATION_LOCATION_PERMISSIONS,
  reservationPlugin,
} from '@pravahaone/payload-reservation'
import {
  SUBSCRIPTION_PERMISSIONS,
  subscriptionPlugin,
} from '@pravahaone/payload-subscription'

import { createRolePermissions } from '../src/access'
import { defaultEditor } from '../src/editor'
import { mailSite, pravaha } from '../src/plugin'
import config from './pravaha.config'

const dirname = path.dirname(fileURLToPath(import.meta.url))

/**
 * Returns `read` narrowed so a visitor reads no event the site marks for
 * members, as a site's override may do.
 */
const membersOnly =
  (read: Access | undefined): Access =>
  async (args) => {
    const base = read ? await read(args) : true
    if (base === false || args.req.user) return base
    const open = { membersOnly: { not_equals: true } }
    return base === true ? open : { and: [base, open] }
  }

/**
 * Core with the reservation and subscription modules, the events listed
 * among the collections that mail: what the platform joins between the
 * two. The site marks some events for members only. Its own Postgres
 * schema in core's database, so it never pushes over `payload.config.ts`.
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
    schemaName: 'event_mail',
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
      processors: [stripeAdapter({ secretKey: 'sk_test_fake' })],
    }),
    ...content({
      access: createRolePermissions(CONTENT_PERMISSIONS),
      notify: { legal: () => [] },
    }),
    reservationPlugin({
      access: createRolePermissions(RESERVATION_PERMISSIONS, {
        byLocation: RESERVATION_LOCATION_PERMISSIONS,
      }),
      notify: { bookings: () => [] },
      overrides: {
        events: ({ defaultCollection }) => ({
          ...defaultCollection,
          access: {
            ...defaultCollection.access,
            read: membersOnly(defaultCollection.access?.read),
          },
          fields: [
            ...defaultCollection.fields,
            { name: 'membersOnly', type: 'checkbox' },
          ],
        }),
      },
    }),
    subscriptionPlugin({
      access: createRolePermissions(SUBSCRIPTION_PERMISSIONS),
      collections: ['posts', 'events'],
    }),
  ],
  secret: process.env.PAYLOAD_SECRET || 'pravaha-core-dev',
  serverURL: 'http://localhost:3000',
  telemetry: false,
  typescript: { declare: false },
})
