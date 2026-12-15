import {
  DeleteObjectCommand,
  PutObjectCommand,
  S3Client,
} from '@aws-sdk/client-s3'
import { describe, expect, it } from 'vitest'

import { s3Storage } from '@payloadcms/storage-s3'
import { vercelBlobStorage } from '@payloadcms/storage-vercel-blob'
import type { Config } from 'payload'
import { fieldAffectsData } from 'payload/shared'

import type { StorageSettings } from '@pravahaone/core/env'
import { siteStorage } from '@pravahaone/core/storage'

/** The site's storage for `settings`, with the libraries the site passes. */
const getStorage = (settings: StorageSettings) =>
  siteStorage(
    {
      DeleteObjectCommand,
      PutObjectCommand,
      S3Client,
      s3Storage,
      vercelBlobStorage,
    },
    settings,
  )

const S3 = {
  accessKeyId: 'key',
  assetsUrl: 'https://assets.example.org',
  endpoint: 'https://acct.r2.cloudflarestorage.com',
  forcePathStyle: false,
  privateBucket: 'private',
  provider: 's3',
  publicBucket: 'assets',
  region: 'auto',
  secretAccessKey: 'secret-value-long',
} as const

const UPLOADS = { private: ['user-documents'], public: ['media'] }

/** The collections as Payload leaves them once `adapters` have initialized. */
const initialized = async (adapters: { init: (c: Config) => unknown }[]) => {
  let config = {
    collections: [
      { slug: 'media', fields: [], upload: { staticDir: '/tmp/m' } },
      { slug: 'user-documents', fields: [], upload: { staticDir: '/tmp/d' } },
    ],
  } as unknown as Config
  for (const adapter of adapters)
    config = (await adapter.init(config)) as Config
  return (slug: string) => config.collections?.find((c) => c.slug === slug)
}

describe("the site's storage", () => {
  it('serves the public bucket from ASSETS_URL and the private one through the access check', async () => {
    const storage = getStorage(S3)!
    const adapters = storage.adapters(UPLOADS)
    expect(adapters.map((adapter) => adapter.collections)).toEqual([
      ['media'],
      ['user-documents'],
    ])
    expect(storage.replaceObject).toBeTypeOf('function')
    const collection = await initialized(adapters)
    for (const slug of ['media', 'user-documents']) {
      expect(collection(slug)?.upload, slug).toMatchObject({
        disableLocalStorage: true,
        uploadInstructions: expect.anything(),
      })
    }
    // The public url field is rewritten to the assets hostname by a hook
    // the adapter installs; the private one keeps Payload's file route.
    const urlHooks = (slug: string) =>
      (
        collection(slug)?.fields.find(
          (field) => fieldAffectsData(field) && field.name === 'url',
        ) as undefined | { hooks?: { afterRead?: unknown[] } }
      )?.hooks?.afterRead?.length ?? 0
    expect(urlHooks('media')).toBeGreaterThan(0)
  })

  it('keeps only the public files in Vercel Blob, and nothing anywhere for the disk', () => {
    const blob = getStorage({
      provider: 'vercel-blob',
      token: 'vercel_blob_rw_store_secret',
    })!
    expect(blob.adapters(UPLOADS).map((a) => a.collections)).toEqual([
      ['media'],
    ])
    expect(blob.replaceObject).toBeUndefined()
    expect(getStorage({ provider: 'local' })).toBeUndefined()
  })
})
