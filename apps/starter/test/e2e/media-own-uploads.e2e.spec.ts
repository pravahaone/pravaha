import sharp from 'sharp'

import { AuthFixtures } from './fixtures/auth'
import { getPayloadClient, uniqueSlug } from './fixtures/content'
import { expect, test } from './fixtures/test'

/**
 * Whoever adds media without managing the library may describe the files
 * they added, and nothing more: they fix their own file's alt text, cannot
 * touch another's, and cannot replace their own, since a file is shared by
 * every page that shows it. Asked over the REST API the panel saves
 * through, as the author's own session.
 */

const auth = new AuthFixtures()
const created: string[] = []

test.afterAll(async () => {
  const payload = await getPayloadClient()
  for (const id of created) {
    await payload.delete({ collection: 'media', id, overrideAccess: true })
  }
  await auth.cleanup()
})

const square = (background: string) =>
  sharp({ create: { background, channels: 3, height: 400, width: 400 } })
    .jpeg()
    .toBuffer()

/** An image in the library, stamped as added by `ownerId`. */
const imageAddedBy = async (ownerId: number | string, alt: string) => {
  const payload = await getPayloadClient()
  const bytes = await square('#3a6ea5')
  const name = `${uniqueSlug('own-upload')}.jpg`
  const doc = await payload.create({
    collection: 'media',
    data: {
      alt,
      createdBy: { relationTo: 'users', value: ownerId },
    } as never,
    file: { data: bytes, mimetype: 'image/jpeg', name, size: bytes.length },
    overrideAccess: true,
  })
  created.push(String(doc.id))
  return doc
}

const stored = async (id: number | string) =>
  (await getPayloadClient()).findByID({
    collection: 'media',
    id,
    overrideAccess: true,
  })

test.describe('an author’s own uploads', () => {
  test('an author fixes the alt text of a file they added, cannot change another’s, and cannot replace their own', async ({
    context,
  }) => {
    const author = await auth.createUser({ roles: ['content:author'] })
    const colleague = await auth.createUser({ roles: ['content:author'] })
    const own = await imageAddedBy(author.id, 'A blue squre')
    const theirs = await imageAddedBy(colleague.id, 'A blue square')
    await auth.signIn(context, author)

    const fixed = await context.request.patch(`/api/media/${own.id}`, {
      data: { alt: 'A blue square' },
    })
    expect(fixed.status()).toBe(200)
    expect((await stored(own.id)).alt).toBe('A blue square')

    const refused = await context.request.patch(`/api/media/${theirs.id}`, {
      data: { alt: 'Something else' },
    })
    expect(refused.ok()).toBe(false)
    expect((await stored(theirs.id)).alt).toBe('A blue square')

    const before = await stored(own.id)
    const replaced = await context.request.patch(`/api/media/${own.id}`, {
      multipart: {
        _payload: JSON.stringify({ alt: 'A red square' }),
        file: {
          buffer: await square('#a53a3a'),
          mimeType: 'image/jpeg',
          name: `${uniqueSlug('replacement')}.jpg`,
        },
      },
    })
    expect(replaced.status()).toBe(403)
    const after = await stored(own.id)
    expect(after.filename).toBe(before.filename)
    expect(after.alt).toBe('A blue square')
  })
})
