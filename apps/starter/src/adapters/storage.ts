import { PutObjectCommand, S3Client } from '@aws-sdk/client-s3'

import { s3Storage } from '@payloadcms/storage-s3'
import { vercelBlobStorage } from '@payloadcms/storage-vercel-blob'

import {
  SIGNED_URL_TTL_SECONDS,
  storageSettings,
  type S3Settings,
  type StorageSettings,
} from '@pravahaone/core/env'
import type { PravahaStorage } from '@pravahaone/core/plugin'

/** Each slug with the same options, as Payload's storage adapters take collections. */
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
})

/**
 * The public bucket's files are served from its own hostname, with
 * Payload's access check off, where `ASSETS_URL` names one; else through
 * the application as any other upload.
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
 * S3 (R2 or any compatible store): the public bucket and, where named, the
 * private one, whose files Payload's access check guards and hands out as
 * URLs signed for minutes. Both take uploads straight from the browser: a
 * host's request-body limit (Vercel's 4.5 MB) would refuse most photos and
 * many PDFs sent through the application.
 */
const s3 = (settings: S3Settings): PravahaStorage => {
  let client: S3Client | undefined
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
  }
}

/**
 * The storage `settings` call for: S3, Vercel Blob for the public files
 * (Blob keeps no private ones), or none, which keeps every upload on disk.
 * A site that never uses one of them may drop it and its package.
 */
export const storageOf = (
  settings: StorageSettings,
): PravahaStorage | undefined =>
  settings.provider === 's3'
    ? s3(settings)
    : settings.provider === 'vercel-blob'
      ? {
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
      : undefined

/** This site's file storage, by `STORAGE_PROVIDER` (`storageSettings()`). */
export const storage = storageOf(storageSettings())
