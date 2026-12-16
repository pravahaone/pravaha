import path from 'node:path'
import { fileURLToPath } from 'node:url'

import { postgresAdapter } from '@payloadcms/db-postgres'
import { buildConfig } from 'payload'

import { messagingPlugin } from '@pravahaone/payload-messaging'
import { PROFILE_PERMISSIONS, profilePlugin } from '@pravahaone/payload-profile'

import { createRolePermissions } from '../src/access'
import { defaultEditor } from '../src/editor'
import { mailSite, pravaha } from '../src/plugin'
import config from './pravaha.config'
import { storage } from './storage'

const dirname = path.dirname(fileURLToPath(import.meta.url))

/**
 * Core with the profile module: what the platform knows of it (its roles and
 * people access, its deny-by-default access, paths and navigation, its
 * report, its private documents) and its permissions answered by Pravaha's
 * roles. Its own
 * Postgres schema in core's database, so it never pushes over
 * `payload.config.ts`.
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
    schemaName: 'profile',
  }),
  editor: defaultEditor({ linkCollections: [] }),
  plugins: [
    ...pravaha(config, {
      media: { staticDir: path.resolve(dirname, 'media') },
      storage,
    }),
    // Delivery, with nothing to deliver through: a suite that reads mail
    // names the sink on the options it finds on the config.
    messagingPlugin({ site: mailSite(config) }),
    profilePlugin({
      access: createRolePermissions(PROFILE_PERMISSIONS),
      documents: {
        staticDir: path.resolve(dirname, 'private-uploads/documents'),
      },
      // Two tiers with a parent, so the suite exercises the field and its
      // closure upward.
      tiers: [
        { label: 'Member', value: 'member' },
        { label: { en: 'Volunteer', fr: 'Bénévole' }, value: 'volunteer' },
        { label: 'Coordinator', parent: 'volunteer', value: 'coordinator' },
      ],
    }),
  ],
  secret: process.env.PAYLOAD_SECRET || 'pravaha-core-dev',
  telemetry: false,
  typescript: { declare: false },
})
