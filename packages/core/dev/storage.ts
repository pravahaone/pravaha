import { PutObjectCommand, S3Client } from '@aws-sdk/client-s3'

import { s3Storage } from '@payloadcms/storage-s3'

import { SIGNED_URL_TTL_SECONDS, storageSettings } from '../src/env'
import type { PravahaStorage } from '../src/plugin'

const settings = storageSettings()

/**
 * The suites' storage: the starter's S3 wiring (`adapters/storage.ts`),
 * against the stand-in bucket the suites name in the S3 variables; none
 * keeps the files on disk.
 */
export const storage: PravahaStorage | undefined =
  settings.provider === 's3'
    ? (() => {
        const config = {
          credentials: {
            accessKeyId: settings.accessKeyId,
            secretAccessKey: settings.secretAccessKey,
          },
          endpoint: settings.endpoint,
          forcePathStyle: settings.forcePathStyle,
          region: settings.region,
        }
        const each = <T>(slugs: string[], options: T) =>
          Object.fromEntries(slugs.map((slug) => [slug, options]))
        const client = new S3Client(config)
        return {
          adapters: (uploads) => [
            s3Storage({
              bucket: settings.publicBucket,
              clientUploads: true,
              collections: each(uploads.public, true as const),
              config,
            }),
            ...(settings.privateBucket
              ? [
                  s3Storage({
                    bucket: settings.privateBucket,
                    clientCacheKey: `s3:${settings.privateBucket}`,
                    clientUploads: true,
                    collections: each(uploads.private, {
                      signedDownloads: { expiresIn: SIGNED_URL_TTL_SECONDS },
                    }),
                    config,
                  }),
                ]
              : []),
          ],
          replaceObject: ({ body, contentType, key, private: walled }) =>
            client.send(
              new PutObjectCommand({
                Body: body,
                Bucket: walled ? settings.privateBucket : settings.publicBucket,
                ContentType: contentType,
                Key: key,
              }),
            ),
        } satisfies PravahaStorage
      })()
    : undefined
