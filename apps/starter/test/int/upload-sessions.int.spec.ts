import { afterAll, describe, expect, it, vi } from 'vitest'

import { getPayload, type Payload } from 'payload'
import { uploadSessionsCollectionSlug } from 'payload/internal'
import { generateTypes } from 'payload/node'

/**
 * A bucket that takes direct uploads has Payload keep a record of each
 * upload under way, and the panel opens one for every file. The table for
 * it is in the one migration, which is generated on disk: this site, built
 * with a bucket's variables against the migrated database, can read it.
 * The values name no bucket that exists; nothing here reaches one.
 */
const BUCKET = {
  S3_ACCESS_KEY_ID: 'stand-in',
  S3_ENDPOINT: 'http://127.0.0.1:9',
  S3_PRIVATE_BUCKET: 'stand-in-private',
  S3_PUBLIC_BUCKET: 'stand-in-assets',
  S3_SECRET_ACCESS_KEY: 'stand-in',
  STORAGE_PROVIDER: 's3',
}

let payload: Payload | undefined

afterAll(async () => {
  await payload?.destroy()
  vi.unstubAllEnvs()
  vi.resetModules()
})

describe('a site whose files are in a bucket', () => {
  it('finds the upload sessions table the migration made', async () => {
    for (const [name, value] of Object.entries(BUCKET)) vi.stubEnv(name, value)
    vi.resetModules()
    const config = await (await import('@/payload.config')).default
    // Payload would write the types file again, which no test may.
    config.typescript.autoGenerate = false
    payload = await getPayload({ config, key: 'bucket' })
    const media = payload.collections.media!.config.upload
    expect(media.uploadInstructions?.segmented).toBeDefined()
    const sessions = await payload.find({
      collection: uploadSessionsCollectionSlug,
      limit: 1,
      overrideAccess: true,
    })
    expect(sessions.totalDocs).toBe(0)
  })

  it('has the types a site with its files on disk has, in the same order', async () => {
    const getTypes = async (env: Record<string, string>) => {
      vi.unstubAllEnvs()
      for (const [name, value] of Object.entries(env)) vi.stubEnv(name, value)
      vi.resetModules()
      const config = await (await import('@/payload.config')).default
      const { types } = await generateTypes(config, {
        log: false,
        returnString: true,
      })
      return types
    }
    const onDisk = await getTypes({ STORAGE_PROVIDER: 'local' })
    expect(onDisk).toContain('PayloadUploadSession')
    // Not `toBe`, whose difference would be the whole file.
    expect((await getTypes(BUCKET)) === onDisk).toBe(true)
  })
})
