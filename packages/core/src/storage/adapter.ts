import { cloudStoragePlugin } from '@payloadcms/plugin-cloud-storage'
import type { CollectionConfig, Config, StorageAdapter } from 'payload'

import { isDiskUploadRefused } from '../env/storage'
import type { UploadRegistrations } from '../plugin/registry'
import {
  withCleanUploads,
  type RemoveObject,
  type WriteObject,
} from './clean-uploads'
import { uploadSessionsEverywhere } from './upload-sessions'

/**
 * A site's file storage: Payload's storage adapters, made
 * by the site as Payload's templates make theirs, over the upload
 * collections Pravaha's modules registered. None keeps every file on disk.
 */
export type PravahaStorage = {
  /**
   * Returns Payload's `storage` over the registered collections, by slug;
   * called once every module has registered them.
   */
  adapters: (collections: {
    private: string[]
    public: string[]
  }) => StorageAdapter[]
  /**
   * Writes the cleaned image over the object a direct upload
   * (`clientUploads`) put in a bucket, which Payload keeps as the
   * original. Without it, a collection takes no direct uploads.
   */
  replaceObject?: (object: {
    body: Buffer
    contentType: string
    key: string
    /** Whether the collection is a private one. */
    private: boolean
  }) => Promise<unknown>
  /** Deletes a direct upload's object, where writing over it failed. */
  deleteObject?: (object: { key: string; private: boolean }) => Promise<unknown>
}

/**
 * Returns the config with every registered upload collection's images cleaned
 * before Payload keeps them, whatever the provider; with `replaceObject`, a
 * direct upload's object is replaced too, which Payload keeps as the original.
 */
const withCleanImages = (
  config: Config,
  uploads: UploadRegistrations,
  storage: PravahaStorage | undefined,
): Config => {
  const replace = storage?.replaceObject
  const writer = (walled: boolean): WriteObject | undefined =>
    replace &&
    ((key, body, contentType) =>
      replace({ body, contentType, key, private: walled }))
  const remover = (walled: boolean): RemoveObject | undefined =>
    storage?.deleteObject &&
    ((key) => storage.deleteObject!({ key, private: walled }))
  const registered = new Set([...uploads.public, ...uploads.private])
  return {
    ...config,
    collections: config.collections?.map((collection) =>
      registered.has(collection.slug)
        ? withCleanUploads(
            collection,
            writer(uploads.private.has(collection.slug)),
            remover(uploads.private.has(collection.slug)),
          )
        : collection,
    ),
  }
}

/**
 * Returns the registered upload collections no adapter stores, whose files
 * stay on disk.
 */
const getOnDiskCollections = (
  uploads: UploadRegistrations,
  adapters: readonly StorageAdapter[],
): string[] => {
  const stored = new Set(adapters.flatMap((adapter) => adapter.collections))
  return [...uploads.public, ...uploads.private].filter(
    (slug) => !stored.has(slug),
  )
}

/**
 * Stops a build or a boot that would keep uploads on a disk the next
 * deploy discards, or that the site meant to keep in a bucket
 * (`isDiskUploadRefused`), naming the collections and the adapters given:
 * every file sent there would be lost without an error.
 */
const assertNoUploadsOnDisk = (
  onDisk: readonly string[],
  adapters: readonly StorageAdapter[],
): void => {
  if (onDisk.length === 0 || !isDiskUploadRefused()) return
  const given = adapters.map((adapter) => adapter.name).join(', ') || 'none'
  throw new Error(
    `Storage: ${onDisk.join(', ')} would keep their files on the disk of ` +
      `this server in production, which other servers do not share and a ` +
      `deploy may discard (storage adapters given: ${given}). Give ` +
      `pravaha() a \`storage\` whose ` +
      "adapters keep them; the starter's reads STORAGE_PROVIDER=s3 with " +
      'S3_ENDPOINT, S3_ACCESS_KEY_ID, S3_SECRET_ACCESS_KEY, S3_PUBLIC_BUCKET ' +
      'and, for private collections, S3_PRIVATE_BUCKET.',
  )
}

/**
 * Returns the storage fields (`prefix`, `_objectKey`) on every upload
 * collection no adapter stores, so each upload table has the same columns
 * whichever adapters a site gives: the one migration is generated on disk and
 * run against a bucket. Payload's storage plugin, off, adds its fields and
 * nothing else, which is Payload's own way to keep a schema the same.
 */
const fieldsOnlyFor = (onDisk: readonly string[]): StorageAdapter[] =>
  onDisk.length === 0
    ? []
    : [
        {
          collections: [...onDisk],
          init: cloudStoragePlugin({
            collections: Object.fromEntries(
              onDisk.map((slug) => [slug, { adapter: null }]),
            ),
            enabled: false,
          }),
          name: 'pravaha-storage-fields',
        },
      ]

/**
 * What a private file's answer carries: it is for the one who asked, and no
 * cache between them and the application may keep it. A shared cache that
 * kept one reader's redirect to a signed URL, or the bytes, would hand a
 * private file to the next reader of the same address.
 */
const PRIVATE_CACHE_CONTROL = 'private, no-store'

type UploadHandler = NonNullable<
  Exclude<CollectionConfig['upload'], boolean | undefined>['handlers']
>[number]

const keptPrivate = (handler: UploadHandler): UploadHandler =>
  (async (req, args) => {
    const response = await handler(req, args)
    if (!(response instanceof Response)) return response
    // A redirect's headers cannot be changed in place.
    const headers = new Headers(response.headers)
    headers.set('Cache-Control', PRIVATE_CACHE_CONTROL)
    return new Response(response.body, {
      headers,
      status: response.status,
      statusText: response.statusText,
    })
  }) as UploadHandler

/**
 * Returns the config with every private collection's file answers marked
 * private, whoever serves them: the
 * storage adapters' handlers (a signed redirect, or the bytes) and
 * Payload's own reading from disk.
 */
const markPrivateAnswers = (config: Config, slugs: Set<string>): Config => ({
  ...config,
  collections: config.collections?.map((collection) => {
    if (!slugs.has(collection.slug) || !collection.upload) return collection
    const upload = collection.upload === true ? {} : collection.upload
    return {
      ...collection,
      upload: {
        ...upload,
        handlers: upload.handlers?.map(keptPrivate),
        modifyResponseHeaders: ({ headers }) => {
          const given = upload.modifyResponseHeaders?.({ headers }) ?? headers
          given.set('Cache-Control', PRIVATE_CACHE_CONTROL)
          return given
        },
      },
    }
  }),
})

/**
 * Returns the config with the site's adapters (`storage`) added to Payload's
 * `storage` over every registered upload collection, every private
 * collection's answers kept private, every image cleaned before Payload keeps
 * it, the storage fields on the collections that stay on disk, and the upload
 * sessions table whichever storage the site has; throws where that disk is
 * lost at the next deploy.
 *
 * `pravaha()`'s closing plugin calls it once every module has registered its
 * collections. Payload initializes the adapters after every plugin and the
 * file transformers, so each sees the image variants the transformers
 * declared. The adapter that serves the private collections marks their
 * answers once it has installed its handlers; with none, Payload's own
 * reading from disk is marked here.
 */
export const withPravahaStorage = (
  config: Config,
  uploads: UploadRegistrations,
  storage?: PravahaStorage,
): Config => {
  const adapters =
    storage?.adapters({
      private: [...uploads.private],
      public: [...uploads.public],
    }) ?? []
  const onDisk = getOnDiskCollections(uploads, adapters)
  assertNoUploadsOnDisk(onDisk, adapters)
  const servesPrivate = (adapter: StorageAdapter) =>
    adapter.collections.some((slug) => uploads.private.has(slug))
  const cleaned = withCleanImages(config, uploads, storage)
  const marked = adapters.some(servesPrivate)
    ? cleaned
    : markPrivateAnswers(cleaned, uploads.private)
  return {
    ...marked,
    storage: [
      ...(config.storage ?? []),
      ...adapters.map((adapter) =>
        servesPrivate(adapter)
          ? {
              ...adapter,
              init: async (next: Config) =>
                markPrivateAnswers(await adapter.init(next), uploads.private),
            }
          : adapter,
      ),
      ...fieldsOnlyFor(onDisk),
      uploadSessionsEverywhere,
    ],
  }
}
