import type { CollectionConfig, Config, StorageAdapter } from 'payload'
import { uploadSessionsCollectionSlug } from 'payload/internal'

const refused = () => false

/**
 * Payload's record of a browser upload under way. Payload adds the collection
 * itself where a collection takes segmented uploads, which a bucket with
 * direct uploads brings and the disk never does. Payload does not export it,
 * so its fields are repeated here; the starter's `check:migrations:bucket`
 * fails when the two differ. Here it only holds the table: nobody may read
 * or write it, and no endpoint opens a session.
 */
const uploadSessions: CollectionConfig = {
  slug: uploadSessionsCollectionSlug,
  access: { create: refused, delete: refused, read: refused, update: refused },
  admin: { hidden: true },
  authorship: false,
  fields: [
    {
      name: 'status',
      type: 'select',
      index: true,
      options: ['pending', 'active', 'completed', 'failed', 'cancelled'],
      required: true,
    },
    { name: 'ownerCollection', type: 'text', index: true, required: true },
    { name: 'ownerID', type: 'text', index: true, required: true },
    { name: 'collectionSlug', type: 'text', required: true },
    {
      name: 'operation',
      type: 'select',
      options: ['create', 'update'],
      required: true,
    },
    { name: 'targetID', type: 'text' },
    { name: 'reservedFilename', type: 'text', index: true },
    { name: 'reservationKey', type: 'text', required: true, unique: true },
    { name: 'file', type: 'json', required: true },
    { name: 'storage', type: 'json', required: true },
    { name: 'transfer', type: 'json', required: true },
    { name: 'error', type: 'json' },
    { name: 'intent', type: 'json' },
    { name: 'cancelReason', type: 'select', options: ['user', 'expired'] },
    { name: 'documentID', type: 'text' },
    { name: 'expiresAt', type: 'date', index: true, required: true },
    { name: 'lastActivityAt', type: 'date', required: true },
    { name: 'finalizingUntil', type: 'date' },
    { name: 'fileReferencesValidUntil', type: 'date' },
    { name: 'storageCompletedAt', type: 'date' },
    { name: 'completedAt', type: 'date' },
    { name: 'cancelledAt', type: 'date' },
    { name: 'cleanupCompletedAt', type: 'date', index: true },
    { name: 'stagingCleanupDueAt', type: 'date', index: true },
    { name: 'stagingCleanupAttempts', type: 'number' },
  ],
  graphQL: false,
  lockDocuments: false,
  versions: false,
}

const takesSegmentedUploads = ({ upload }: CollectionConfig): boolean =>
  typeof upload === 'object' && Boolean(upload.uploadInstructions?.segmented)

type SchemaHook = NonNullable<
  NonNullable<Config['typescript']>['schema']
>[number]

/** Returns `entries` with those of the upload sessions before preferences'. */
const orderEntries = <T>(entries: Record<string, T>): Record<string, T> => {
  const isSession = ([key]: [string, T]) =>
    key.startsWith(uploadSessionsCollectionSlug)
  const all = Object.entries(entries)
  const rest = all.filter((entry) => !isSession(entry))
  const at = rest.findIndex(([key]) => key.startsWith('payload-preferences'))
  if (at === -1) return entries
  return Object.fromEntries([
    ...rest.slice(0, at),
    ...all.filter(isSession),
    ...rest.slice(at),
  ])
}

/**
 * Puts the collection where Payload puts its own, after the site's and just
 * before the preferences, so that the generated types are the same file
 * whichever storage a site has.
 */
const placeUploadSessions: SchemaHook = ({ jsonSchema }) => {
  if (jsonSchema.$defs) jsonSchema.$defs = orderEntries(jsonSchema.$defs)
  for (const name of ['collections', 'collectionsSelect']) {
    const group = jsonSchema.properties?.[name]
    if (group?.properties) group.properties = orderEntries(group.properties)
  }
  return jsonSchema
}

/**
 * The storage entry that gives every site the upload sessions table, so the
 * one migration, generated on disk, has it for a bucket too. It stores
 * nothing and runs after every adapter: where one of them brought segmented
 * uploads, Payload adds the collection; elsewhere this entry does.
 */
export const uploadSessionsEverywhere: StorageAdapter = {
  collections: [],
  init: (config: Config): Config =>
    config.collections?.some(takesSegmentedUploads)
      ? config
      : {
          ...config,
          collections: [...(config.collections ?? []), uploadSessions],
          typescript: {
            ...config.typescript,
            schema: [...(config.typescript?.schema ?? []), placeUploadSessions],
          },
        },
  name: 'pravaha-upload-sessions',
}
