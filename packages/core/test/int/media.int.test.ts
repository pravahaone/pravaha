import { readFile } from 'node:fs/promises'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import sharp from 'sharp'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'

import {
  createPayloadRequest,
  getPayload,
  renameFileOperation,
  type Payload,
} from 'payload'
import { fieldAffectsData } from 'payload/shared'

import config from '../../dev/payload.config'
import { getAccessRegistry, declareRoles } from '../../src/access'
import { GRANT_SUPERUSER_TEST_CONTEXT } from '../../src/access/testing'

/**
 * The media library against a real database: the folders it is filed in,
 * what an uploaded photo keeps of its metadata, and the alt-text plugin's
 * field and endpoints as core installs them.
 */

const dirname = path.dirname(fileURLToPath(import.meta.url))
const staticDir = path.resolve(dirname, '../../dev/media')

let payload: Payload

/** A 3000 × 2000 JPEG carrying a camera make and the place it was "taken". */
const photoWithGps = () =>
  sharp({
    create: { background: '#88aacc', channels: 3, height: 2000, width: 3000 },
  })
    .jpeg()
    .withExif({
      IFD0: { Make: 'TestCam' },
      IFD3: {
        GPSLatitude: '41/1 52/1 0/1',
        GPSLatitudeRef: 'N',
        GPSLongitude: '87/1 37/1 0/1',
        GPSLongitudeRef: 'W',
      },
    })
    .toBuffer()

const upload = async (
  name: string,
  data: Record<string, unknown>,
  mimetype = 'image/jpeg',
) => {
  const buffer = await photoWithGps()
  return payload.create({
    collection: 'media',
    data: data as never,
    file: {
      data: buffer,
      mimetype,
      name,
      size: buffer.length,
    },
    overrideAccess: true,
  })
}

const account = (name: string, role?: string) =>
  payload.create({
    collection: 'users',
    data: {
      email: `${name}-${Date.now()}@example.test`,
      grants: role ? [{ note: 'test', role }] : [],
      password: 'int-test-password-1',
    } as never,
    context: GRANT_SUPERUSER_TEST_CONTEXT,
    overrideAccess: true,
  })

/** Calls one of the alt-text plugin's endpoints as `user`, the way a REST request would reach it. */
const callEndpoint = async (
  endpointPath: string,
  user: unknown,
  body: Record<string, unknown>,
): Promise<Response> => {
  const endpoint = payload.config.endpoints.find(
    (candidate) => candidate.path === endpointPath,
  )
  if (!endpoint) throw new Error(`No endpoint ${endpointPath}`)
  const req = await createPayloadRequest({ user: user as never, payload })
  Object.assign(req, { data: body })
  return endpoint.handler(req) as Promise<Response>
}

beforeAll(async () => {
  payload = await getPayload({ config })
  declareRoles(getAccessRegistry(payload), 'mediafiles', [
    {
      key: 'uploader',
      label: 'Uploader',
      description: 'Adds files, for this test.',
      grants: ['media.upload'],
      requires: { twoFactor: false },
    },
    {
      key: 'keeper',
      label: 'Keeper',
      description: 'Keeps the library, for this test.',
      grants: ['media.manage'],
      requires: { twoFactor: false },
    },
  ])
})

afterAll(async () => {
  await payload.delete({
    collection: 'media',
    where: { filename: { like: 'int-media-' } },
    overrideAccess: true,
  })
  await payload.delete({
    collection: 'media-folders',
    where: { name: { like: 'Int ' } },
    overrideAccess: true,
  })
  await payload.db.destroy?.()
})

describe('an uploaded photo', () => {
  it('is stored without its EXIF, the place it was taken included, and no larger than 2560 px', async () => {
    const doc = await upload('int-media-gps.jpg', { alt: 'A blue square' })
    const stored = await readFile(path.join(staticDir, doc.filename!))
    const meta = await sharp(stored).metadata()
    expect(meta.exif).toBeUndefined()
    expect(stored.includes(Buffer.from('TestCam'))).toBe(false)
    expect(Math.max(meta.width!, meta.height!)).toBe(2560)
    expect(doc.width).toBe(meta.width)
    expect(doc.height).toBe(meta.height)
    // The generated variants were never going to carry it; they still exist.
    expect(doc.variants?.medium?.filename).toBeTruthy()
  })

  it('keeps an original Payload can reprocess from, at its own size, cleaned of the same', async () => {
    const doc = await upload('int-media-kept.jpg', { alt: 'A blue square' })
    const original = (doc as { original?: { filename?: string } }).original
    // On disk the two share a folder, so the original takes a counter.
    expect(original?.filename).toMatch(/^int-media-kept-\d+\.jpg$/)
    expect(original?.filename).not.toBe(doc.filename)
    const stored = await readFile(path.join(staticDir, original!.filename!))
    const meta = await sharp(stored).metadata()
    expect(meta.exif).toBeUndefined()
    expect(stored.includes(Buffer.from('TestCam'))).toBe(false)
    expect([meta.width, meta.height]).toEqual([3000, 2000])
  })
})

describe('a photo the browser does not call an image', () => {
  it('is cleaned all the same, by its bytes, original included', async () => {
    const doc = await upload(
      'int-media-unlabelled',
      { alt: 'A blue square' },
      'application/octet-stream',
    )
    const original = (doc as { original?: { filename?: string } }).original
    for (const filename of [doc.filename!, original!.filename!]) {
      const stored = await readFile(path.join(staticDir, filename))
      expect(stored.includes(Buffer.from('TestCam')), filename).toBe(false)
      expect((await sharp(stored).metadata()).exif, filename).toBeUndefined()
    }
  })
})

describe('alt text', () => {
  it('is localized, asked for when an image is added where nothing can generate it, and on every later save of one', async () => {
    const field = payload.collections.media!.config.fields.find(
      (candidate) => fieldAffectsData(candidate) && candidate.name === 'alt',
    )
    expect(field).toMatchObject({ localized: true, type: 'textarea' })
    // The dev config has no vision provider, so Generate cannot write it
    // later: the upload itself asks.
    await expect(
      upload('int-media-empty-alt.jpg', { alt: '' }),
    ).rejects.toThrow(/alt/i)
    await expect(upload('int-media-no-alt.jpg', {})).rejects.toThrow(/alt/i)
    const doc = await upload('int-media-cleared-alt.jpg', {
      alt: 'A blue square',
    })
    // As the panel or the REST API sends it: the body names `alt`.
    const req = await createPayloadRequest({ payload })
    req.data = { alt: '' }
    await expect(
      payload.update({
        collection: 'media',
        id: doc.id,
        data: { alt: '' } as never,
        overrideAccess: true,
        req,
      }),
    ).rejects.toThrow(/alt/i)
  })

  it('is not asked for when the file added is not an image', async () => {
    const pdf = Buffer.from(
      '%PDF-1.4\n1 0 obj<<>>endobj\nxref\n0 1\ntrailer<<>>\nstartxref\n9\n%%EOF\n',
      'latin1',
    )
    const doc = await payload.create({
      collection: 'media',
      data: {} as never,
      file: {
        data: pdf,
        mimetype: 'application/pdf',
        name: 'int-media-minutes.pdf',
        size: pdf.length,
      },
      overrideAccess: true,
    })
    expect(doc.mimeType).toBe('application/pdf')
  })

  it('does not stop a write that leaves it alone, such as filing a picture in a folder', async () => {
    const folder = await payload.create({
      collection: 'media-folders',
      data: { name: 'Int Events' },
      overrideAccess: true,
    })
    const doc = await upload('int-media-move.jpg', { alt: 'Before the move' })
    const moved = await payload.update({
      collection: 'media',
      id: doc.id,
      data: { folder: folder.id } as never,
      overrideAccess: true,
    })
    expect(
      typeof moved.folder === 'object' ? moved.folder?.id : moved.folder,
    ).toBe(folder.id)
  })

  it('does not stop a save in a locale that has none yet', async () => {
    const doc = await upload('int-media-other-locale.jpg', {
      alt: 'A blue square',
    })
    const saved = await payload.update({
      collection: 'media',
      id: doc.id,
      data: { caption: null } as never,
      locale: 'es',
      overrideAccess: true,
    })
    expect(saved.id).toBe(doc.id)
  })

  it('is kept per locale', async () => {
    const doc = await upload('int-media-locales.jpg', { alt: 'A blue square' })
    await payload.update({
      collection: 'media',
      id: doc.id,
      data: { alt: 'Un cuadrado azul' } as never,
      locale: 'es',
      overrideAccess: true,
    })
    const en = await payload.findByID({
      collection: 'media',
      id: doc.id,
      locale: 'en',
      overrideAccess: true,
    })
    const es = await payload.findByID({
      collection: 'media',
      id: doc.id,
      locale: 'es',
      overrideAccess: true,
    })
    expect(en.alt).toBe('A blue square')
    expect(es.alt).toBe('Un cuadrado azul')
  })
})

describe('an uploader’s own files', () => {
  /** An image stamped as added by `owner`, as Payload stamps an upload. */
  const addedBy = (name: string, owner?: { id: number | string }) =>
    upload(name, {
      alt: 'A blue squre',
      ...(owner ? { createdBy: { relationTo: 'users', value: owner.id } } : {}),
    })

  it('lets whoever added a file fix its description, and keeps the rest of it to media.manage', async () => {
    const uploader = await account('own-uploader', 'mediafiles:uploader')
    const folder = await payload.create({
      collection: 'media-folders',
      data: { name: 'Int Elsewhere' },
      overrideAccess: true,
    })
    const doc = await addedBy('int-media-own.jpg', uploader)
    const fixed = await payload.update({
      collection: 'media',
      id: doc.id,
      data: {
        alt: 'A blue square',
        filename: 'int-media-renamed.jpg',
        focalX: 10,
        focalY: 90,
        _transforms: { crop: { height: 10, width: 10, x: 0, y: 0 } },
        folder: folder.id,
        luminance: { mean: 0 },
        width: 1,
      } as never,
      overrideAccess: false,
      user: uploader as never,
    })
    expect(fixed.alt).toBe('A blue square')
    expect(fixed.filename).toBe(doc.filename)
    expect(fixed.width).toBe(doc.width)
    expect(fixed.focalX).toBe(doc.focalX)
    expect(fixed.focalY).toBe(doc.focalY)
    expect(fixed._transforms ?? null).toEqual(doc._transforms ?? null)
    expect(fixed.filesize).toBe(doc.filesize)
    expect(fixed.folder ?? null).toBeNull()
    expect(fixed.luminance).toEqual(doc.luminance)
  })

  it('refuses another’s file, and a file the system added', async () => {
    const uploader = await account('other-uploader', 'mediafiles:uploader')
    const colleague = await account('colleague-uploader', 'mediafiles:uploader')
    const theirs = await addedBy('int-media-theirs.jpg', colleague)
    const unstamped = await addedBy('int-media-unstamped.jpg')
    for (const doc of [theirs, unstamped]) {
      await expect(
        payload.update({
          collection: 'media',
          id: doc.id,
          data: { alt: 'Something else' } as never,
          overrideAccess: false,
          user: uploader as never,
        }),
      ).rejects.toThrow()
    }
  })

  it('refuses a new file, a crop or a removal from whoever added it, and lets media.manage replace one', async () => {
    const uploader = await account('replace-uploader', 'mediafiles:uploader')
    const keeper = await account('replace-keeper', 'mediafiles:keeper')
    const doc = await addedBy('int-media-kept.jpg', uploader)
    const red = await sharp({
      create: { background: '#aa3333', channels: 3, height: 300, width: 300 },
    })
      .jpeg()
      .toBuffer()
    const file = {
      data: red,
      mimetype: 'image/jpeg',
      name: 'int-media-replacement.jpg',
      size: red.length,
    }

    await expect(
      payload.update({
        collection: 'media',
        id: doc.id,
        data: {} as never,
        file,
        overrideAccess: false,
        user: uploader as never,
      }),
    ).rejects.toThrow(/not allowed/i)

    const cropping = await createPayloadRequest({
      payload,
      user: uploader as never,
    })
    cropping.query = {
      uploadEdits: { crop: { height: 50, unit: '%', width: 50, x: 0, y: 0 } },
    }
    await expect(
      payload.update({
        collection: 'media',
        id: doc.id,
        data: {} as never,
        overrideAccess: false,
        req: cropping,
      }),
    ).rejects.toThrow(/not allowed/i)

    await expect(
      payload.delete({
        collection: 'media',
        id: doc.id,
        overrideAccess: false,
        user: uploader as never,
      }),
    ).rejects.toThrow()

    const replaced = await payload.update({
      collection: 'media',
      id: doc.id,
      data: {} as never,
      file: { ...file, name: 'int-media-replaced.jpg' },
      overrideAccess: false,
      user: keeper as never,
    })
    expect(replaced.filename).not.toBe(doc.filename)
    expect(replaced.width).toBe(300)
  })

  it('refuses a rename of the file from whoever added it, and lets media.manage rename one', async () => {
    const uploader = await account('rename-uploader', 'mediafiles:uploader')
    const keeper = await account('rename-keeper', 'mediafiles:keeper')
    const doc = await addedBy('int-media-rename.jpg', uploader)
    const rename = async (user: unknown, filename: string) =>
      renameFileOperation({
        collection: payload.collections.media!,
        filename,
        id: doc.id,
        req: await createPayloadRequest({ payload, user: user as never }),
      })

    await expect(
      rename(uploader, 'int-media-renamed-by-uploader.jpg'),
    ).rejects.toThrow(/not allowed/i)
    const kept = await payload.findByID({
      collection: 'media',
      id: doc.id,
      overrideAccess: true,
    })
    expect(kept.filename).toBe(doc.filename)

    const renamed = await rename(keeper, 'int-media-renamed-by-keeper.jpg')
    expect(renamed.filename).toMatch(/^int-media-renamed-by-keeper/)
  })
})

describe('generating alt text', () => {
  it('refuses an account holder with no media capability, and lets an uploader ask', async () => {
    const doc = await upload('int-media-generate.jpg', { alt: 'A blue square' })
    const member = await account('alt-member')
    const uploader = await account('alt-uploader', 'mediafiles:uploader')
    const body = { collection: 'media', id: doc.id, locale: 'en' }

    const refused = await callEndpoint('/alt-text/generate', member, body)
    expect(refused.status).toBe(401)

    // With no vision provider configured, the uploader is let in and told
    // the image cannot be described, rather than being refused.
    const asked = await callEndpoint('/alt-text/generate', uploader, body)
    expect(asked.status).not.toBe(401)
    expect(asked.ok).toBe(false)
  })

  it('keeps the health report to whoever manages the library', async () => {
    const uploader = await account('health-uploader', 'mediafiles:uploader')
    const keeper = await account('health-keeper', 'mediafiles:keeper')
    const endpoint = payload.config.endpoints.find(
      (candidate) => candidate.path === '/alt-text/health',
    )
    expect(endpoint).toBeDefined()
    const as = async (user: unknown) =>
      (await endpoint!.handler(
        await createPayloadRequest({ user: user as never, payload }),
      )) as Response
    expect((await as(uploader)).status).toBe(401)
    // Let in; the report itself is cached through Next.js, which only a
    // running site provides, so its answer is checked in the browser.
    expect((await as(keeper)).status).not.toBe(401)
  })
})

describe('the media library’s folders', () => {
  it('let whoever adds media make one, and only media.manage rename or remove one', async () => {
    const uploader = await account('folder-uploader', 'mediafiles:uploader')
    const keeper = await account('folder-keeper', 'mediafiles:keeper')
    const member = await account('folder-member')
    const access = payload.collections['media-folders']!.config.access
    const asked = async (user: unknown) =>
      ({
        req: await createPayloadRequest({ user: user as never, payload }),
      }) as never
    expect(await access.create!(await asked(uploader))).toBe(true)
    expect(await access.create!(await asked(member))).toBe(false)
    expect(await access.read!(await asked(member))).toBe(false)
    for (const act of ['update', 'delete'] as const) {
      expect(await access[act]!(await asked(uploader)), act).toBe(false)
      expect(await access[act]!(await asked(keeper)), act).toBe(true)
    }
  })

  it('nest, and file a picture under the field name `folder`', async () => {
    const parent = await payload.create({
      collection: 'media-folders',
      data: { name: 'Int Festivals' },
      overrideAccess: true,
    })
    const child = await payload.create({
      collection: 'media-folders',
      data: { folder: parent.id, name: 'Int Christmas' } as never,
      overrideAccess: true,
    })
    const doc = await upload('int-media-filed.jpg', {
      alt: 'A blue square',
      folder: child.id,
    })
    const found = await payload.find({
      collection: 'media',
      where: { folder: { equals: child.id } },
      overrideAccess: true,
    })
    expect(found.docs.map((d) => d.id)).toContain(doc.id)
  })
})
