import sharp from 'sharp'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'

import { getPayload, type Payload } from 'payload'

import config from '../../dev/payload.config'
import { getAccessRegistry, declareRoles } from '../../src/access'
import { GRANT_SUPERUSER_TEST_CONTEXT } from '../../src/access/testing'

/**
 * A visitor who reads the media library does not learn which account
 * uploaded each file, as every other collection hides `createdBy` and
 * `updatedBy` from visitors.
 */

let payload: Payload

beforeAll(async () => {
  payload = await getPayload({ config })
  declareRoles(getAccessRegistry(payload), 'mediaauthorship', [
    {
      key: 'uploader',
      label: 'Uploader',
      description: 'Adds files, for this test.',
      grants: ['media.upload'],
      requires: { twoFactor: false },
    },
  ])
})

afterAll(async () => {
  await payload.db.destroy?.()
})

describe('who uploaded a media file', () => {
  it('is not shown to a visitor, nor searchable by one', async () => {
    const uploader = await payload.create({
      collection: 'users',
      data: {
        email: `media-authorship-${Date.now()}@example.test`,
        grants: [{ note: 'test', role: 'mediaauthorship:uploader' }],
        password: 'int-test-password-1',
      } as never,
      context: GRANT_SUPERUSER_TEST_CONTEXT,
      overrideAccess: true,
    })
    const buffer = await sharp({
      create: { background: '#88aacc', channels: 3, height: 20, width: 30 },
    })
      .jpeg()
      .toBuffer()
    const file = await payload.create({
      collection: 'media',
      data: { alt: 'A photo' } as never,
      file: {
        data: buffer,
        mimetype: 'image/jpeg',
        name: `media-authorship-${Date.now()}.jpg`,
        size: buffer.length,
      },
      overrideAccess: false,
      user: { ...uploader, collection: 'users' } as never,
    })
    const stored = (await payload.findByID({
      collection: 'media',
      depth: 0,
      id: file.id,
      overrideAccess: true,
    })) as { createdBy?: unknown }
    // The stamp is there to hide: without it the test proves nothing.
    expect(stored.createdBy, 'stamp stored').toBeTruthy()

    // A visitor: no user, access applied.
    const asVisitor = (await payload.findByID({
      collection: 'media',
      depth: 0,
      id: file.id,
      overrideAccess: false,
    })) as { createdBy?: unknown; updatedBy?: unknown }
    expect
      .soft(asVisitor.createdBy ?? null, 'createdBy shown to a visitor')
      .toBeNull()
    expect
      .soft(asVisitor.updatedBy ?? null, 'updatedBy shown to a visitor')
      .toBeNull()

    // A refused query is as good as an empty one.
    const listed = await payload
      .find({
        collection: 'media',
        depth: 0,
        overrideAccess: false,
        where: { 'createdBy.value': { equals: uploader.id } },
      })
      .catch(() => ({ docs: [] as { id: unknown }[] }))
    expect
      .soft(
        listed.docs.map((doc) => doc.id),
        'a visitor lists the uploads of one account',
      )
      .not.toContain(file.id)
  })
})
