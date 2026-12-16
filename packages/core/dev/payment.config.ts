import path from 'node:path'
import { fileURLToPath } from 'node:url'

import { postgresAdapter } from '@payloadcms/db-postgres'
import { buildConfig } from 'payload'

import { messagingPlugin } from '@pravahaone/payload-messaging'
import {
  PAYMENT_PERMISSIONS,
  paymentPlugin,
  type BankProfile,
} from '@pravahaone/payload-payment'
import {
  stripeAdapter,
  stripeBankFeed,
} from '@pravahaone/payload-payment/stripe'

import { createRolePermissions } from '../src/access'
import { defaultEditor } from '../src/editor'
import { mailSite, pravaha } from '../src/plugin'
import config from './pravaha.config'

const dirname = path.dirname(fileURLToPath(import.meta.url))

/**
 * This site's bank, an invented one: its export for the inbox and its
 * descriptions for the feed.
 */
const bank: BankProfile = {
  columns: {
    amount: 3,
    description: 2,
    direction: 0,
    postingDate: 1,
    type: 4,
  },
  creditValue: 'CREDIT',
  currency: 'usd',
  dateFormat: 'MM/DD/YYYY',
  headerRows: 1,
  key: 'example-bank',
  label: 'Example Bank checking',
  methods: [
    {
      method: 'zelle',
      pattern: /^zelle payment from\s+(.+?)\s+([A-Za-z0-9]{10,14})$/i,
      types: ['P2P_CREDIT', 'P2P_FROM_OTHER_BANK'],
    },
    // A row with no reference is still a payment: the name alone.
    {
      method: 'zelle',
      pattern: /^zelle payment from\s+(.+)$/i,
      types: ['P2P_CREDIT', 'P2P_FROM_OTHER_BANK'],
    },
  ],
}

/**
 * Core with the payment module: what the platform registers for it. Its
 * own Postgres schema in core's database, so it never pushes over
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
    schemaName: 'payment',
  }),
  editor: defaultEditor({ linkCollections: [] }),
  plugins: [
    ...pravaha(config, {
      media: { staticDir: path.resolve(dirname, 'media') },
    }),
    messagingPlugin({ site: mailSite(config) }),
    paymentPlugin({
      access: createRolePermissions(PAYMENT_PERMISSIONS),
      bank: {
        feed: stripeBankFeed({ profile: bank }),
        profiles: [bank],
      },
      processors: [
        stripeAdapter({
          secretKey: 'sk_test_fake',
          webhookSecret: 'whsec_fake',
        }),
      ],
    }),
  ],
  secret: process.env.PAYLOAD_SECRET || 'pravaha-core-dev',
  telemetry: false,
  typescript: { declare: false },
})
