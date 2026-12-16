import type {
  DeleteObjectCommand as DeleteObject,
  PutObjectCommand as PutObject,
  S3Client as Client,
} from '@aws-sdk/client-s3'

import type { s3Storage as S3Storage } from '@payloadcms/storage-s3'
import type { StorageAdapter } from 'payload'

import {
  SIGNED_URL_TTL_SECONDS,
  getStorageSettings,
  type S3Settings,
  type StorageSettings,
} from '../env/storage'
import type { PravahaStorage } from '../plugin'

/** The storage libraries a site installs and hands to `siteStorage`. */
export type StorageLibraries = {
  DeleteObjectCommand: typeof DeleteObject
  PutObjectCommand: typeof PutObject
  S3Client: typeof Client
  s3Storage: typeof S3Storage
  /**
   * Vercel Blob's adapter; a site that never stores there need not install it.
   */
  vercelBlobStorage?: (options: {
    collections: Record<string, true>
    token: string
  }) => StorageAdapter
}

/**
 * Returns each slug with the same options, as Payload's storage adapters take
 * collections.
 */
const each = <T>(slugs: readonly string[], options: T) =>
  Object.fromEntries(slugs.map((slug) => [slug, options]))

const clientConfig = (settings: S3Settings) => ({
  credentials: {
    accessKeyId: settings.accessKeyId,
    secretAccessKey: settings.secretAccessKey,
  },
  endpoint: settings.endpoint,
  forcePathStyle: settings.forcePathStyle,
  region: settings.region,
  // A stalled bucket fails the upload rather than holding the request.
  requestHandler: { connectionTimeout: 5_000, requestTimeout: 30_000 },
})

/**
 * Returns the public bucket's options: its files are served from its own
 * hostname, with Payload's access check off, where `ASSETS_URL` names one; else
 * through the application as any other upload.
 */
const publicOptions = ({ assetsUrl }: S3Settings) =>
  assetsUrl
    ? {
        disablePayloadAccessControl: true as const,
        generateFileURL: ({
          filename,
          prefix,
        }: {
          filename: string
          prefix?: string
        }) =>
          `${assetsUrl}/${prefix ? `${prefix}/` : ''}${encodeURIComponent(filename)}`,
      }
    : (true as const)

/**
 * Returns the S3 storage (R2 or any compatible store): the public bucket and,
 * where named, the private one, whose files Payload's access check guards and
 * hands out as URLs signed for minutes. Both take uploads straight from the
 * browser: a host's request-body limit (Vercel's 4.5 MB) would refuse most
 * photos and many PDFs sent through the application.
 */
const s3 = (
  {
    DeleteObjectCommand,
    PutObjectCommand,
    S3Client,
    s3Storage,
  }: StorageLibraries,
  settings: S3Settings,
): PravahaStorage => {
  let client: InstanceType<typeof S3Client> | undefined
  return {
    adapters: (uploads) => [
      ...(uploads.public.length
        ? [
            s3Storage({
              bucket: settings.publicBucket,
              clientUploads: true,
              collections: each(uploads.public, publicOptions(settings)),
              config: clientConfig(settings),
            }),
          ]
        : []),
      ...(settings.privateBucket && uploads.private.length
        ? [
            s3Storage({
              bucket: settings.privateBucket,
              clientCacheKey: `s3:${settings.privateBucket}`,
              clientUploads: true,
              collections: each(uploads.private, {
                signedDownloads: { expiresIn: SIGNED_URL_TTL_SECONDS },
              }),
              config: clientConfig(settings),
            }),
          ]
        : []),
    ],
    replaceObject: ({ body, contentType, key, private: walled }) => {
      client ??= new S3Client(clientConfig(settings))
      return client.send(
        new PutObjectCommand({
          Body: body,
          Bucket: walled ? settings.privateBucket : settings.publicBucket,
          ContentType: contentType,
          Key: key,
        }),
      )
    },
    deleteObject: ({ key, private: walled }) => {
      client ??= new S3Client(clientConfig(settings))
      return client.send(
        new DeleteObjectCommand({
          Bucket: walled ? settings.privateBucket : settings.publicBucket,
          Key: key,
        }),
      )
    },
  }
}

/**
 * Returns the storage `STORAGE_PROVIDER` calls for (`getStorageSettings()`):
 * S3, Vercel Blob for the public files (Blob keeps no private ones), or
 * undefined, which keeps every upload on disk. The site passes the storage
 * libraries it installs, so core needs none of them; Blob named without its
 * library is refused at boot.
 *
 * @example
 * ```ts
 * export const storage = siteStorage({
 *   DeleteObjectCommand,
 *   PutObjectCommand,
 *   S3Client,
 *   s3Storage,
 *   vercelBlobStorage,
 * })
 * ```
 */
export const siteStorage = (
  libraries: StorageLibraries,
  settings: StorageSettings = getStorageSettings(),
): PravahaStorage | undefined => {
  if (settings.provider === 's3') return s3(libraries, settings)
  if (settings.provider !== 'vercel-blob') return undefined
  const { vercelBlobStorage } = libraries
  if (!vercelBlobStorage) {
    throw new Error(
      'STORAGE_PROVIDER names vercel-blob but the site passes no vercelBlobStorage to siteStorage.',
    )
  }
  return {
    adapters: (uploads) =>
      uploads.public.length
        ? [
            vercelBlobStorage({
              collections: each(uploads.public, true as const),
              token: settings.token,
            }),
          ]
        : [],
  }
}
