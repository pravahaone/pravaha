import path from 'node:path'
import { fileURLToPath } from 'node:url'

import { postgresAdapter } from '@payloadcms/db-postgres'
import { buildConfig } from 'payload'

import { messagingPlugin } from '@pravahaone/payload-messaging'
import { PROFILE_PERMISSIONS, profilePlugin } from '@pravahaone/payload-profile'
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
 * Core with the subscription module: what the platform registers for it.
 * The site brings the tags and the posts that mail, as any site does.
 * Its own Postgres schema in core's database, so it never pushes over
 * `payload.config.ts`.
 */
export default buildConfig({
  collections: [
    {
      slug: 'tags',
      fields: [{ name: 'title', type: 'text', required: true }],
    },
    {
      slug: 'posts',
      fields: [
        { name: 'title', type: 'text', required: true },
        {
          name: 'tags',
          type: 'relationship',
          relationTo: 'tags',
          hasMany: true,
        },
      ],
      versions: { drafts: true },
    },
  ],
  db: postgresAdapter({
    idType: 'uuidv7',
    migrationDir: path.resolve(dirname, 'migrations'),
    pool: {
      connectionString:
        process.env.PRAVAHA_CORE_DATABASE_URL ||
        'postgresql://localhost:5432/pravaha_core',
    },
    push: true,
    schemaName: 'subscription',
  }),
  editor: defaultEditor({ linkCollections: [] }),
  plugins: [
    ...pravaha(config, {
      media: { staticDir: path.resolve(dirname, 'media') },
    }),
    messagingPlugin({ site: mailSite(config) }),
    profilePlugin({ access: createRolePermissions(PROFILE_PERMISSIONS) }),
    subscriptionPlugin({
      access: createRolePermissions(SUBSCRIPTION_PERMISSIONS),
      collections: ['posts'],
    }),
  ],
  secret: process.env.PAYLOAD_SECRET || 'pravaha-core-dev',
  telemetry: false,
  typescript: { declare: false },
})
