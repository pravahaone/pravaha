import sharp from 'sharp'
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest'

import { createPayloadRequest, getPayload, type Payload } from 'payload'
import { getUploadInstructions } from 'payload/internal'

import { GRANT_SUPERUSER_TEST_CONTEXT } from '../../src/access/testing'
import {
  buildFakeS3Env,
  createGpsPhoto,
  sendFromBrowser,
  startFakeS3,
} from '../../src/storage/testing'

/**
 * A photo sent from the browser straight to the public bucket, as the
 * media library's uploads are under S3, against a stand-in bucket: the
 * steps the admin's upload handler takes (upload instructions, the PUT,
 * the document with its upload reference), then what the bucket holds.
 * The bucket holds what the document names and nothing else (the image,
 * the original Payload keeps of what was sent, every size), none of it
 * with the photo's GPS, and all of it goes with the document.
 */

const BUCKET = 'direct-uploads'
const s3 = await startFakeS3()
for (const [name, value] of Object.entries(
  buildFakeS3Env(s3.endpoint, { publicBucket: BUCKET }),
))
  vi.stubEnv(name, value)

let payload: Payload
let uploader: { id: string }
const stamp = Date.now().toString(36)

beforeAll(async () => {
  const { default: config } = await import('../../dev/payload.config')
  payload = await getPayload({ config })
  uploader = (await payload.create({
    collection: 'users',
    data: {
      email: `direct-upload-${stamp}@example.test`,
      grants: [{ note: 'test', role: 'core:superuser' }],
      password: 'int-test-password-1',
    } as never,
    context: GRANT_SUPERUSER_TEST_CONTEXT,
    overrideAccess: true,
  })) as { id: string }
})

afterAll(async () => {
  await payload.delete({
    collection: 'users',
    id: uploader.id,
    overrideAccess: true,
  })
  await payload.db.destroy?.()
  await s3.close()
  vi.unstubAllEnvs()
})

/**
 * A photo from a phone, sent to the media library as the admin sends it,
 * with the objects it added to the bucket.
 */
const sendPhoto = async (name: string) => {
  const before = new Set(s3.objects.keys())
  const { doc, keys } = await sendFromBrowser({
    bytes: await createGpsPhoto(),
    collection: 'media',
    data: { alt: 'A photo from a phone' },
    mimeType: 'image/jpeg',
    name,
    payload,
    user: uploader,
  })
  return {
    added: [...s3.objects.keys()].filter((key) => !before.has(key)).sort(),
    doc: doc as typeof doc & {
      blurDataURL?: null | string
      luminance?: unknown
      original?: { filename?: string; height?: number; width?: number }
      variants?: Record<string, { filename?: null | string }>
    },
    keys: keys.map((key) => `${BUCKET}/${key}`),
  }
}

describe('a photo the browser sends straight to the bucket', () => {
  it('adds only the files its document names: the image, the original Payload keeps, every size', async () => {
    const { added, doc, keys } = await sendPhoto(`springfield-${stamp}.jpg`)
    const sizes = Object.values(doc.variants ?? {}).filter((size) =>
      Boolean(size?.filename),
    )
    expect(sizes.length).toBeGreaterThan(0)
    // The original keeps the name sent, in its own folder beside the image.
    expect(doc.original?.filename).toBe(doc.filename)
    expect(keys).toHaveLength(sizes.length + 2)
    expect(added).toEqual(keys)
    // Measured from the bytes Payload holds in a temporary file.
    expect(doc.luminance).toBeTruthy()
    expect(doc.blurDataURL).toMatch(/^data:image\/webp;base64,/)
  })

  it('keeps no copy with what the camera wrote, the original included, which stays its own size', async () => {
    const { doc, keys } = await sendPhoto(`IMG_${stamp}.JPG`)
    expect(doc.filename).toBe(`IMG_${stamp}.jpg`)
    for (const key of keys) {
      const { exif } = await sharp(s3.objects.get(key)!.body).metadata()
      expect(exif, key).toBeUndefined()
    }
    expect(doc.original).toMatchObject({ height: 800, width: 1200 })
  })

  it('goes, the original and every size with it, when its document is deleted', async () => {
    const { doc, keys } = await sendPhoto(`hall-${stamp}.jpg`)
    await payload.delete({
      collection: 'media',
      id: doc.id,
      overrideAccess: true,
    })
    expect(keys.filter((key) => s3.objects.has(key))).toEqual([])
  })

  it('is refused as a HEIC before anything is sent, since its GPS would be kept', async () => {
    const before = s3.objects.size
    await expect(
      getUploadInstructions({
        collectionSlug: 'media',
        filename: `IMG_${stamp}.HEIC`,
        filesize: 1024,
        mimeType: 'image/heic',
        req: await createPayloadRequest({ payload, user: uploader as never }),
      } as never),
    ).rejects.toThrow()
    expect(s3.objects.size).toBe(before)
  })
})
