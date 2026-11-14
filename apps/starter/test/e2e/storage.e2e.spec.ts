import { readFileSync } from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

import { AuthFixtures } from './fixtures/auth'
import { getPayloadClient } from './fixtures/content'
import { expect, test } from './fixtures/test'

/**
 * Uploads on a bucket: the two serving modes the storage settings promise.
 * Public media comes straight from the assets hostname; a member's private
 * document comes only through the application's access check, which hands
 * the owner a signed URL and nobody else anything. Runs only when the server
 * was started with `STORAGE_PROVIDER=s3` against a reachable bucket, so the
 * suite's default run on local storage skips both.
 */
const ON_BUCKET = process.env.STORAGE_PROVIDER === 's3'
const ASSETS_URL = process.env.ASSETS_URL

const auth = new AuthFixtures()
const here = path.dirname(fileURLToPath(import.meta.url))

test.afterAll(async () => {
  await auth.cleanup()
})

test.describe('uploads on a bucket', () => {
  test.skip(!ON_BUCKET, 'needs STORAGE_PROVIDER=s3 and a reachable bucket')

  test('public media is served from the assets hostname', async ({
    request,
  }) => {
    test.skip(!ASSETS_URL, 'needs ASSETS_URL to name the public hostname')
    const payload = await getPayloadClient()
    const image = readFileSync(
      path.resolve(here, '../../src/endpoints/seed/image-post1.webp'),
    )
    const media = await payload.create({
      collection: 'media',
      data: { alt: 'storage check' },
      file: {
        data: image,
        mimetype: 'image/webp',
        name: `e2e-storage-${Date.now()}.webp`,
        size: image.byteLength,
      },
      overrideAccess: true,
    })
    try {
      expect(media.url).toMatch(new RegExp(`^${ASSETS_URL}/`))
      expect(media.variants?.thumbnail?.url).toMatch(
        new RegExp(`^${ASSETS_URL}/`),
      )
      const original = await request.get(media.url!)
      expect(original.status()).toBe(200)
      expect(original.headers()['content-type']).toMatch(/^image\//)
      const thumbnail = await request.get(media.variants!.thumbnail!.url!)
      expect(thumbnail.status()).toBe(200)
    } finally {
      await payload.delete({
        collection: 'media',
        id: media.id,
        overrideAccess: true,
      })
    }
  })

  test('a private document reaches its owner by a signed url and nobody else', async ({
    browser,
  }) => {
    const payload = await getPayloadClient()
    const owner = await auth.createUser()
    const stranger = await auth.createUser()
    const image = readFileSync(
      path.resolve(here, '../../src/endpoints/seed/image-post2.webp'),
    )
    const document = await payload.create({
      collection: 'user-documents',
      data: { owner: String(owner.id), title: 'Storage check' },
      file: {
        data: image,
        mimetype: 'image/webp',
        name: `e2e-private-${Date.now()}.webp`,
        size: image.byteLength,
      },
      overrideAccess: true,
    })
    try {
      // The record's url is the application's own route, never the bucket's.
      expect(document.url).toMatch(/^\/api\/user-documents\/file\//)

      const ownerContext = await browser.newContext()
      await auth.signIn(ownerContext, owner)
      const redirect = await ownerContext.request.get(document.url!, {
        maxRedirects: 0,
      })
      expect(redirect.status()).toBe(302)
      const location = redirect.headers().location ?? ''
      expect(location).toMatch(/X-Amz-Signature=/)
      expect(location).not.toContain('/api/user-documents/')
      const file = await ownerContext.request.get(location)
      expect(file.status()).toBe(200)
      // What the bucket returns is what Payload stored, size for size.
      expect((await file.body()).byteLength).toBe(document.filesize)
      await ownerContext.close()

      const strangerContext = await browser.newContext()
      await auth.signIn(strangerContext, stranger)
      const refused = await strangerContext.request.get(document.url!, {
        maxRedirects: 0,
      })
      expect([401, 403, 404]).toContain(refused.status())
      await strangerContext.close()

      const anonymous = await browser.newContext()
      const denied = await anonymous.request.get(document.url!, {
        maxRedirects: 0,
      })
      expect([401, 403, 404]).toContain(denied.status())
      await anonymous.close()
    } finally {
      await payload.delete({
        collection: 'user-documents',
        id: document.id,
        overrideAccess: true,
      })
    }
  })
})
