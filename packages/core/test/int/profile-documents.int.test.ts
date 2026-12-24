import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest'

import { createPayloadRequest, getPayload, type Payload } from 'payload'
import { getUploadInstructions } from 'payload/internal'

import { GRANT_SUPERUSER_TEST_CONTEXT } from '../../src/access/testing'
import {
  buildFakeS3Env,
  readImageFacts,
  createGpsPhoto,
  sendFromBrowser,
  startFakeS3,
} from '../../src/storage/testing'

/**
 * A member's documents in the private bucket, sent from the browser as the
 * admin sends them, against a stand-in bucket: a photo among them is kept
 * at its own size with no GPS, and an image Sharp cannot re-encode whole,
 * or a file whose bytes would not pass, is refused before anything is sent.
 */

const PUBLIC = 'documents-public'
const PRIVATE = 'documents-private'
const s3 = await startFakeS3()
for (const [name, value] of Object.entries(
  buildFakeS3Env(s3.endpoint, { privateBucket: PRIVATE, publicBucket: PUBLIC }),
))
  vi.stubEnv(name, value)

let payload: Payload
let staff: { id: string }
let member: { id: string }
const stamp = Date.now().toString(36)

const account = (name: string, grants: { role: string }[]) =>
  payload.create({
    collection: 'users',
    data: {
      email: `${name}-${stamp}@example.test`,
      grants: grants.map((grant) => ({ note: 'test', ...grant })),
      password: 'int-test-password-1',
    } as never,
    context: GRANT_SUPERUSER_TEST_CONTEXT,
    overrideAccess: true,
  }) as Promise<{ id: string }>

beforeAll(async () => {
  const { default: config } = await import('../../dev/profile.config')
  payload = await getPayload({ config })
  staff = await account('documents-staff', [{ role: 'core:superuser' }])
  member = await account('documents-member', [])
})

afterAll(async () => {
  // First, since an account is not deleted while it has a document kept.
  await payload.delete({
    collection: 'user-documents',
    where: { owner: { equals: member.id } },
    overrideAccess: true,
  })
  await payload.delete({
    collection: 'users',
    where: { email: { like: `-${stamp}@example.test` } },
    overrideAccess: true,
  })
  await payload.db.destroy?.()
  await s3.close()
  vi.unstubAllEnvs()
})

describe("a member's document, sent straight to the private bucket", () => {
  it('keeps a photo once, as sent but upright and without its GPS, at its own size, and nothing beside it', async () => {
    const before = new Set(s3.objects.keys())
    const { doc, keys } = await sendFromBrowser({
      bytes: await createGpsPhoto(),
      collection: 'user-documents',
      data: { owner: member.id, title: 'A receipt, photographed' },
      mimeType: 'image/jpeg',
      name: `RECEIPT_${stamp}.JPG`,
      payload,
      user: staff,
    })
    // Nothing transforms a member's document, so the file is the original
    // Payload keeps, under the name it was sent with.
    expect(doc.filename).toBe(`RECEIPT_${stamp}.JPG`)
    const added = [...s3.objects.keys()].filter((key) => !before.has(key))
    expect(added).toEqual(keys.map((key) => `${PRIVATE}/${key}`))
    expect(keys).toHaveLength(1)

    const stored = s3.objects.get(added[0]!)!
    expect(await readImageFacts(stored.body)).toEqual({
      hasExif: false,
      height: 800,
      width: 1200,
    })
  })

  it('refuses a HEIC, a TIFF and an old Word file before anything is sent', async () => {
    const req = await createPayloadRequest({ payload, user: staff as never })
    const before = s3.objects.size
    for (const [name, mimeType] of [
      [`scan-${stamp}.heic`, 'image/heic'],
      [`scan-${stamp}.tiff`, 'image/tiff'],
      [`letter-${stamp}.doc`, 'application/msword'],
    ] as const) {
      await expect(
        getUploadInstructions({
          collectionSlug: 'user-documents',
          filename: name,
          filesize: 1024,
          mimeType,
          req,
        } as never),
        mimeType,
      ).rejects.toThrow()
    }
    expect(s3.objects.size).toBe(before)
  })
})
