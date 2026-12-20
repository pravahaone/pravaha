import { afterEach, describe, expect, it, vi } from 'vitest'

import { s3Storage } from '@payloadcms/storage-s3'
import type { Config } from 'payload'
import { uploadSessionsCollectionSlug } from 'payload/internal'
import { fieldAffectsData } from 'payload/shared'

import { getAbsoluteUrl, describeStorage, getStorageSettings } from '../src/env'
import { registerUploads, type PravahaStorage } from '../src/plugin'
import { createRegistry } from '../src/plugin/registry'
import { withPravahaStorage } from '../src/storage/storage'

const original = { ...process.env }
afterEach(() => {
  process.env = { ...original }
})

const s3Env = () => {
  process.env.STORAGE_PROVIDER = 's3'
  process.env.S3_ENDPOINT = 'https://acct.r2.cloudflarestorage.com/'
  process.env.S3_ACCESS_KEY_ID = 'key'
  process.env.S3_SECRET_ACCESS_KEY = 'secret-value-long'
  process.env.S3_PUBLIC_BUCKET = 'assets'
}

/** A bucket over `slugs` taking direct uploads, as a site's `storage` makes one. */
const bucket = (name: string, slugs: string[]) =>
  s3Storage({
    bucket: name,
    clientUploads: true,
    collections: Object.fromEntries(slugs.map((slug) => [slug, true])),
    config: {
      credentials: { accessKeyId: 'key', secretAccessKey: 'secret' },
      endpoint: 'https://acct.r2.cloudflarestorage.com',
      region: 'auto',
    },
  })

/** A public bucket and, unless `publicOnly`, a private one. */
const buckets = (publicOnly = false): PravahaStorage => ({
  adapters: (uploads) => [
    bucket('assets', uploads.public),
    ...(publicOnly ? [] : [bucket('private', uploads.private)]),
  ],
})

const clearStorageEnv = () => {
  for (const name of Object.keys(process.env)) {
    if (
      name.startsWith('S3_') ||
      name === 'STORAGE_PROVIDER' ||
      name === 'ASSETS_URL' ||
      name === 'BLOB_READ_WRITE_TOKEN' ||
      name === 'VERCEL' ||
      name === 'VERCEL_ENV'
    ) {
      delete process.env[name]
    }
  }
}

describe('storage settings', () => {
  it('defaults to local, and falls back to local when a provider is incomplete', () => {
    clearStorageEnv()
    expect(getStorageSettings()).toEqual({ provider: 'local' })
    process.env.STORAGE_PROVIDER = 's3'
    expect(getStorageSettings()).toEqual({ provider: 'local' })
    process.env.STORAGE_PROVIDER = 'vercel-blob'
    expect(getStorageSettings()).toEqual({ provider: 'local' })
  })

  it('reads a complete S3 configuration, trimming the endpoint and the assets url', () => {
    clearStorageEnv()
    s3Env()
    process.env.ASSETS_URL = 'https://assets.example.org/'
    process.env.S3_PRIVATE_BUCKET = 'private'
    process.env.S3_FORCE_PATH_STYLE = 'true'
    expect(getStorageSettings()).toEqual({
      provider: 's3',
      accessKeyId: 'key',
      assetsUrl: 'https://assets.example.org',
      endpoint: 'https://acct.r2.cloudflarestorage.com',
      forcePathStyle: true,
      privateBucket: 'private',
      publicBucket: 'assets',
      region: 'auto',
      secretAccessKey: 'secret-value-long',
    })
  })

  it('reads S3_FORCE_PATH_STYLE as every other switch does', () => {
    clearStorageEnv()
    s3Env()
    process.env.S3_FORCE_PATH_STYLE = 'on'
    expect(getStorageSettings()).toMatchObject({ forcePathStyle: true })
    process.env.S3_FORCE_PATH_STYLE = 'yes'
    expect(getStorageSettings()).toMatchObject({ forcePathStyle: true })
  })

  it('never prints a key, and names what an incomplete configuration is missing', () => {
    clearStorageEnv()
    process.env.STORAGE_PROVIDER = 's3'
    process.env.S3_SECRET_ACCESS_KEY = 'secret-value-long'
    const domain = describeStorage(process.env)
    expect(domain.domain).toBe('storage')
    expect(JSON.stringify(domain.entries)).not.toContain('secret-value-long')
    expect(domain.entries.find((e) => e.name === 'secret key')?.value).toBe(
      '(set)',
    )
    expect(domain.warnings.map((w) => w.message).join('\n')).toMatch(
      /LOCAL DISK until it is set/,
    )
  })

  it('warns when media is served through the application and private uploads stay on disk', () => {
    clearStorageEnv()
    s3Env()
    const messages = describeStorage(process.env).warnings.map((w) => w.message)
    expect(messages.some((m) => m.includes('ASSETS_URL'))).toBe(true)
    expect(messages.some((m) => m.includes('S3_PRIVATE_BUCKET'))).toBe(true)
    process.env.ASSETS_URL = 'https://assets.example.org'
    process.env.S3_PRIVATE_BUCKET = 'private'
    expect(describeStorage(process.env).warnings).toEqual([])
  })

  it('warns about local disk only where the filesystem does not persist', () => {
    clearStorageEnv()
    expect(describeStorage(process.env).warnings).toEqual([])
    process.env.VERCEL = '1'
    expect(describeStorage(process.env).warnings[0]?.message).toMatch(/lost/)
  })

  it('reports a provider it does not know as ignored', () => {
    clearStorageEnv()
    process.env.STORAGE_PROVIDER = 'dropbox'
    const domain = describeStorage(process.env)
    expect(domain.entries[0]).toMatchObject({
      name: 'provider',
      source: 'invalid',
      value: 'local',
    })
  })
})

/** The config as Payload leaves it once every plugin has run: each storage adapter initialized in turn. */
const initialized = async (config: Config): Promise<Config> => {
  let next = config
  for (const adapter of config.storage ?? []) next = await adapter.init(next)
  return next
}

describe('the storage adapter', () => {
  it('stores nothing in a bucket for local, and gives every upload collection the storage fields', async () => {
    clearStorageEnv()
    const config = {
      collections: [
        { slug: 'media', fields: [], upload: { staticDir: '/tmp/m' } },
        { slug: 'user-documents', fields: [], upload: { staticDir: '/tmp/d' } },
      ],
    } as unknown as Config
    const registry = createRegistry(config, {} as never)
    registerUploads(config, { public: ['media'], private: ['user-documents'] })
    const handedOver = withPravahaStorage(config, registry.uploads)
    // One adapter that is off: the fields, so the schema is a bucket's.
    // The last entry stores nothing: it sees to the upload sessions table.
    expect(handedOver.storage?.map((adapter) => adapter.collections)).toEqual([
      ['media', 'user-documents'],
      [],
    ])
    const out = await initialized(handedOver)
    for (const collection of out.collections ?? []) {
      if (!collection.upload) continue
      const names = collection.fields.map((field) =>
        fieldAffectsData(field) ? field.name : '',
      )
      expect(names, collection.slug).toEqual(
        expect.arrayContaining(['prefix', '_objectKey']),
      )
      expect(collection.upload, collection.slug).not.toMatchObject({
        disableLocalStorage: true,
      })
    }
  })

  it('keeps every answer for a private file out of shared caches, whoever serves it', async () => {
    clearStorageEnv()
    const signed = 'https://bucket.example/photo.jpg?X-Amz-Signature=abc'
    const config = {
      collections: [
        { slug: 'media', fields: [], upload: { staticDir: '/tmp/m' } },
        {
          slug: 'user-documents',
          fields: [],
          upload: {
            // As a storage adapter answers: a redirect to a signed URL.
            handlers: [() => Response.redirect(signed, 302)],
            staticDir: '/tmp/d',
          },
        },
      ],
    } as unknown as Config
    const registry = createRegistry(config, {} as never)
    registerUploads(config, { public: ['media'], private: ['user-documents'] })
    const out = withPravahaStorage(config, registry.uploads)
    const upload = (slug: string) =>
      out.collections?.find((c) => c.slug === slug)?.upload as {
        handlers?: ((...args: never[]) => Promise<Response>)[]
        modifyResponseHeaders?: (args: { headers: Headers }) => Headers
      }

    // Payload reading the file from disk.
    const headers = upload('user-documents').modifyResponseHeaders!({
      headers: new Headers({ 'Content-Type': 'image/jpeg' }),
    })
    expect(headers.get('Cache-Control')).toBe('private, no-store')
    expect(headers.get('Content-Type')).toBe('image/jpeg')

    // The adapter's redirect, with its target intact.
    const redirect = await upload('user-documents').handlers![0]!()
    expect(redirect.status).toBe(302)
    expect(redirect.headers.get('Location')).toBe(signed)
    expect(redirect.headers.get('Cache-Control')).toBe('private, no-store')

    // The site's public media is left to cache as it may.
    expect(upload('media').modifyResponseHeaders).toBeUndefined()
  })

  it('gives a site on disk the upload sessions collection a bucket brings, closed to everyone', async () => {
    clearStorageEnv()
    const config = {
      collections: [
        { slug: 'media', fields: [], upload: { staticDir: '/tmp/m' } },
      ],
    } as unknown as Config
    const registry = createRegistry(config, {} as never)
    registerUploads(config, { public: ['media'] })
    const out = await initialized(withPravahaStorage(config, registry.uploads))
    const sessions = out.collections?.filter(
      ({ slug }) => slug === uploadSessionsCollectionSlug,
    )
    expect(sessions).toHaveLength(1)
    const { access, admin, endpoints, lockDocuments } = sessions![0]!
    for (const operation of ['create', 'delete', 'read', 'update'] as const) {
      expect(access?.[operation]?.({} as never), operation).toBe(false)
    }
    expect(admin?.hidden).toBe(true)
    expect(endpoints ?? []).toEqual([])
    expect(lockDocuments).toBe(false)
  })

  it('leaves that collection to Payload where a bucket takes segmented uploads', async () => {
    clearStorageEnv()
    const config = {
      collections: [
        { slug: 'media', fields: [], upload: { staticDir: '/tmp/m' } },
        { slug: 'user-documents', fields: [], upload: { staticDir: '/tmp/d' } },
      ],
    } as unknown as Config
    const registry = createRegistry(config, {} as never)
    registerUploads(config, { public: ['media'], private: ['user-documents'] })
    // The private files stay on disk: one bucket is enough for Payload.
    const out = await initialized(
      withPravahaStorage(config, registry.uploads, buckets(true)),
    )
    expect(out.collections?.map(({ slug }) => slug)).toEqual([
      'media',
      'user-documents',
    ])
  })

  it("with the site's adapters, cleans each image before the adapter's hook and marks private answers", async () => {
    clearStorageEnv()
    const config = {
      collections: [
        { slug: 'media', fields: [], upload: { staticDir: '/tmp/m' } },
        { slug: 'user-documents', fields: [], upload: { staticDir: '/tmp/d' } },
      ],
    } as unknown as Config
    const registry = createRegistry(config, {} as never)
    registerUploads(config, { public: ['media'], private: ['user-documents'] })
    const handedOver = withPravahaStorage(config, registry.uploads, buckets())
    // Payload initializes the adapters after every plugin and transformer.
    expect(handedOver.storage?.map((adapter) => adapter.collections)).toEqual([
      ['media'],
      ['user-documents'],
      [],
    ])
    const out = await initialized(handedOver)
    // Both buckets take direct uploads, and each cleans an image before
    // Payload keeps it, by a hook that runs before the adapter's own.
    for (const slug of ['media', 'user-documents']) {
      const handed = handedOver.collections?.find((c) => c.slug === slug)
      const ready = out.collections?.find((c) => c.slug === slug)
      expect(handed?.hooks?.beforeOperation, slug).toHaveLength(1)
      expect(ready?.hooks?.beforeOperation?.[0], slug).toBe(
        handed?.hooks?.beforeOperation?.[0],
      )
      expect(ready?.hooks?.afterChange?.length, slug).toBeGreaterThan(0)
      expect(ready?.upload, slug).toMatchObject({
        disableLocalStorage: true,
        uploadInstructions: expect.anything(),
      })
    }
    // The private bucket's answers are marked once its adapter is in place.
    const docs = out.collections?.find((c) => c.slug === 'user-documents')
    const marked = (
      docs!.upload as {
        modifyResponseHeaders?: (args: { headers: Headers }) => Headers
      }
    ).modifyResponseHeaders!({ headers: new Headers() })
    expect(marked.get('Cache-Control')).toBe('private, no-store')
  })
})

describe('uploads on a disk the next deploy discards', () => {
  const registered = () => {
    const config = {
      collections: [
        { slug: 'media', fields: [], upload: { staticDir: '/tmp/m' } },
        { slug: 'user-documents', fields: [], upload: { staticDir: '/tmp/d' } },
      ],
    } as unknown as Config
    const registry = createRegistry(config, {} as never)
    registerUploads(config, { public: ['media'], private: ['user-documents'] })
    return (storage?: PravahaStorage) =>
      withPravahaStorage(config, registry.uploads, storage)
  }

  it('stop a production build on Vercel, naming every collection left on disk', () => {
    clearStorageEnv()
    process.env.VERCEL = '1'
    process.env.VERCEL_ENV = 'production'
    expect(registered()).toThrow(
      /media, user-documents would keep their files on the disk .*adapters given: none/,
    )
  })

  it('stop it for the private collections a public bucket alone leaves behind', () => {
    clearStorageEnv()
    process.env.VERCEL = '1'
    process.env.VERCEL_ENV = 'production'
    const lost = registered()
    expect(() => lost(buckets(true))).toThrow(
      /^Storage: user-documents would keep/,
    )
    expect(() => registered()(buckets())).not.toThrow()
  })

  it('are only warned about on a preview, whose uploads go with it', () => {
    clearStorageEnv()
    process.env.VERCEL = '1'
    process.env.VERCEL_ENV = 'preview'
    expect(registered()).not.toThrow()
    expect(describeStorage(process.env).warnings[0]?.message).toMatch(/lost/)
  })

  it("are a developer's own business off Vercel, where the site keeps its files on disk", () => {
    clearStorageEnv()
    process.env.VERCEL_ENV = 'production'
    expect(registered()).not.toThrow()
  })

  it('stop any production build where the site names a bucket and some files would still stay on disk', () => {
    clearStorageEnv()
    vi.stubEnv('NODE_ENV', 'production')
    try {
      // A provider named with a variable missing: every file on disk.
      process.env.STORAGE_PROVIDER = 's3'
      expect(registered()).toThrow(/^Storage: media, user-documents/)
      // S3 without the private bucket: the private uploads on disk.
      s3Env()
      expect(() => registered()(buckets(true))).toThrow(
        /^Storage: user-documents would keep/,
      )
      expect(() => registered()(buckets())).not.toThrow()
    } finally {
      vi.unstubAllEnvs()
    }
  })
})

describe('getAbsoluteUrl', () => {
  it('resolves a bare path against the site and leaves an absolute url alone', () => {
    const payload = { config: { serverURL: 'https://example.org/' } }
    expect(getAbsoluteUrl(payload, '/api/media/file/a%20b.png')).toBe(
      'https://example.org/api/media/file/a%20b.png',
    )
    expect(getAbsoluteUrl(payload, 'https://assets.example.org/a.png')).toBe(
      'https://assets.example.org/a.png',
    )
  })
})
