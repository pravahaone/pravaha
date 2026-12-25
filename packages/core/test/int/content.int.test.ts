import sharp from 'sharp'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'

import {
  createPayloadRequest,
  getPayload,
  type Payload,
  type PayloadRequest,
} from 'payload'

import {
  CONTENT_PATHS,
  getContentOptions,
  legalNudges,
} from '@pravahaone/payload-content/registration'

import config from '../../dev/content.config'
import { getAccessRegistry, getAccessDeclaration } from '../../src/access'
import { GRANT_SUPERUSER_TEST_CONTEXT } from '../../src/access/testing'
import { describeConfig } from '../../src/env'
import {
  findReservedPathOwner,
  getLivePolicyFeatures,
  getLivePolicyValues,
  requirePravahaRegistry,
  getReservedPaths,
} from '../../src/plugin'

/**
 * The content plugin under `pravaha()`: what the platform registers for
 * it, which the plugin tells it none of, and the policy and reserved paths
 * the site passes it back.
 */

let payload: Payload

beforeAll(async () => {
  payload = await getPayload({ config })
})

afterAll(async () => {
  await payload.db.destroy?.()
})

describe('content() under pravaha()', () => {
  it('declares the capabilities, and two that no role bundles', () => {
    const { capabilities, roles } = getAccessRegistry(payload)
    for (const key of [
      'content.managePages',
      'content.managePosts',
      'content.authorPosts',
      'content.publishContent',
      'content.manageTags',
      'content.manageForms',
      'content.manageRedirects',
      'content.manageHeaderAndFooter',
      'content.updateLegalDocuments',
      'content.manageLegalDocuments',
      'content.reindexSearch',
    ]) {
      expect(capabilities.get(key)?.module, key).toBe('content')
    }
    const administrator = roles.get('content:administrator')!.grants as string[]
    const author = roles.get('content:author')!.grants as string[]
    expect(administrator).toEqual(expect.arrayContaining(author))
    expect(author).toEqual([
      'content.authorPosts',
      'core.panel',
      'media.upload',
    ])
    // Whoever only writes drafts; publishing is the administrator's.
    expect(administrator).toContain('content.publishContent')
    for (const key of [
      'content.manageLegalDocuments',
      'content.reindexSearch',
    ]) {
      expect(administrator, key).not.toContain(key)
    }
    // A preset role that keeps pages, albums or the legal text publishes
    // them: none is left drafting for another.
    for (const { grants, key } of roles.values()) {
      const kept = [
        'content.managePages',
        'content.manageAlbums',
        'content.updateLegalDocuments',
      ].some((capability) => (grants as string[]).includes(capability))
      if (kept) expect(grants, key).toContain('content.publishContent')
    }
  })

  it('keeps publishing a record to `content.publishContent`, which the author lacks', async () => {
    const stamp = Date.now().toString(36)
    const account = (role: string) =>
      payload.create({
        collection: 'users',
        context: GRANT_SUPERUSER_TEST_CONTEXT,
        data: {
          email: `publish-${role.replace(':', '-')}-${stamp}@example.test`,
          grants: [{ note: 'test', role }],
          name: role,
          password: 'int-test-password-1',
        } as never,
        overrideAccess: true,
      })
    const as = async (role: string) => ({
      overrideAccess: false as const,
      user: (await account(role)) as never,
    })
    const author = await as('content:author')
    const record = { name: `A speaker ${stamp}`, slug: `speaker-${stamp}` }
    await expect(
      payload.create({
        collection: 'biographies' as never,
        data: { ...record, _status: 'published' } as never,
        ...author,
      }),
    ).rejects.toThrow(/not allowed/)
    const draft = await payload.create({
      collection: 'biographies' as never,
      data: { ...record, _status: 'draft' } as never,
      draft: true,
      ...author,
    })
    const publish = (by: Awaited<ReturnType<typeof as>>) =>
      payload.update({
        collection: 'biographies' as never,
        id: draft.id,
        data: { _status: 'published' } as never,
        ...by,
      })
    await expect(publish(author)).rejects.toThrow(/not allowed/)
    expect((await publish(await as('content:administrator')))._status).toBe(
      'published',
    )
  })

  it('gives a reader a glossary entry a machine translated, in their language', async () => {
    const slug = `icmp-${Date.now()}`
    await payload.create({
      collection: 'glossary' as never,
      data: {
        _status: 'published',
        expansion: 'Internet Control Message Protocol',
        meaning: 'The messages a network sends about itself.',
        slug,
        term: 'ICMP',
      } as never,
      locale: 'en' as never,
      overrideAccess: true,
    })
    const readInSpanish = async () =>
      (
        await payload.find({
          collection: 'glossary' as never,
          locale: 'es' as never,
          overrideAccess: false,
          where: { slug: { equals: slug } },
        })
      ).docs[0]
    expect(await readInSpanish()).toMatchObject({ language: 'en' })
    await payload.jobs.run({ allQueues: true, overrideAccess: true })
    expect(await readInSpanish()).toMatchObject({
      expansion: 'Internet Control Message Protocol [es]',
      language: 'es',
      meaning: 'The messages a network sends about itself. [es]',
      term: 'ICMP [es]',
    })

    // Unpublished in Spanish by an editor, it stays so after the next one.
    const save = (locale: string, data: object) =>
      payload.update({
        collection: 'glossary' as never,
        data: data as never,
        locale: locale as never,
        overrideAccess: true,
        where: { slug: { equals: slug } },
      })
    await save('es', { _status: 'draft' })
    await save('en', { _status: 'published', meaning: 'Network messages.' })
    await payload.jobs.run({ allQueues: true, overrideAccess: true })
    expect(await readInSpanish()).toBeUndefined()
  })

  it('reserves its routes, and a page cannot take one', async () => {
    const reserved = getReservedPaths(payload.config)
    for (const path of [...CONTENT_PATHS, '/glossary']) {
      expect(reserved).toContainEqual([path, 'content'])
    }
    // What is beneath the biographies' path; the path itself stays a page's.
    expect(reserved).toContainEqual(['/people/*', 'content'])
    expect(findReservedPathOwner(payload, '/people')).toBeUndefined()
    expect(findReservedPathOwner(payload, '/es/people/ana-ortiz')).toBe(
      'content',
    )
    const error = await payload
      .create({
        collection: 'pages' as never,
        data: { title: 'Search', slug: 'search', layout: [] } as never,
        overrideAccess: true,
      })
      .then(
        () => null,
        (thrown: unknown) => thrown,
      )
    const messages = (
      (error as { data?: { errors?: { message: string }[] } })?.data?.errors ??
      []
    ).map((entry) => entry.message)
    expect(messages.join('\n')).toMatch(/reserved by the content module/)
  })

  it('declares its collections and globals to the access audit', () => {
    const { own } = requirePravahaRegistry(payload.config).defaultAccess
    const declared = (key: string) => getAccessDeclaration(own.get(key))
    expect(declared('collections.pages.read')).toEqual({
      capabilities: [
        'content.managePages',
        'content.managePosts',
        'content.authorPosts',
      ],
      kind: 'published',
    })
    expect(declared('collections.posts.update')).toEqual({
      capabilities: ['content.managePosts', 'content.authorPosts'],
      kind: 'owner',
    })
    expect(declared('collections.biographies.create')).toEqual({
      capabilities: [
        'content.managePages',
        'content.managePosts',
        'content.authorPosts',
      ],
      kind: 'capability',
    })
    expect(declared('collections.form-submissions.create')).toEqual({
      kind: 'public',
    })
    expect(declared('collections.form-submissions.update')).toEqual({
      kind: 'nobody',
    })
    expect(declared('collections.search.read')).toEqual({
      capabilities: [],
      kind: 'narrowed',
    })
    expect(declared('globals.header.update')).toEqual({
      capabilities: ['content.manageHeaderAndFooter'],
      kind: 'capability',
    })
  })

  it('puts its collections on deny-by-default access and its photos among the private uploads', () => {
    const { defaultAccess, uploads } = requirePravahaRegistry(payload.config)
    expect(defaultAccess.collections.get('form-submissions')).toMatchObject({
      create: 'anyone',
      kind: 'staff',
      module: 'content',
    })
    expect(defaultAccess.globals.get('header')).toMatchObject({
      kind: 'public-read',
    })
    expect([...uploads.private]).toContain('album-photos')
    expect([...uploads.altText]).toContain('album-photos')
    // Content re-encodes its photos itself.
    expect(uploads.images.has('album-photos')).toBe(false)
  })

  it('tells a policy what the forms keep, and offers every declared feature to the legal text', async () => {
    expect(await getLivePolicyFeatures(payload)).not.toContain(
      'formsKeptForever',
    )
    expect(
      (await getLivePolicyValues(payload)).get('formSubmissionsKeptDays'),
    ).toBe('180')
    const legal = payload.collections['legal-documents' as never]!.config
    expect(
      (legal.custom!.pravahaLegalFeatures as { value: string }[]).map(
        ({ value }) => value,
      ),
    ).toEqual([
      'addressLookup',
      'altText',
      'formsKeptForever',
      'machineTranslation',
    ])
  })

  it('reads the site identity from the site-identity global, per language', async () => {
    await payload.updateGlobal({
      slug: 'site-identity',
      data: {
        siteDescription: 'A small community trust',
        siteName: 'Example Organization',
      },
      overrideAccess: true,
    })
    const { identity } = getContentOptions(payload).site
    expect(await identity?.(payload, 'es')).toMatchObject({
      description: 'A small community trust',
      name: 'Example Organization',
    })
  })

  it('shares the default language’s picture in a language that has none of its own', async () => {
    const createPicture = async (background: string) => {
      const data = await sharp({
        create: { background, channels: 3, height: 63, width: 120 },
      })
        .jpeg()
        .toBuffer()
      const { id } = await payload.create({
        collection: 'media',
        data: { alt: `Share picture ${background}` } as never,
        file: {
          data,
          mimetype: 'image/jpeg',
          name: `share-${background.slice(1)}.jpg`,
          size: data.length,
        },
        overrideAccess: true,
      })
      return id
    }
    const save = (locale: string, data: Record<string, unknown>) =>
      payload.updateGlobal({
        slug: 'site-identity',
        data,
        locale: locale as never,
        overrideAccess: true,
      })
    const { identity } = getContentOptions(payload).site
    const first = await createPicture('#112233')
    const second = await createPicture('#445566')

    await save('en', { defaultOgImage: first })
    await save('es', { siteDescription: 'Una asociación vecinal' })
    expect(await identity?.(payload, 'es')).toMatchObject({
      image: { id: first },
    })
    await save('es', { defaultOgImage: second })
    expect(await identity?.(payload, 'es')).toMatchObject({
      image: { id: second },
    })
    expect(await identity?.(payload, 'en')).toMatchObject({
      image: { id: first },
    })
  })

  it('nudges whoever keeps the legal text, and reports the preview secret', () => {
    const { describers, nudges } = requirePravahaRegistry(payload.config)
    expect(nudges.get('legal')).toBe(legalNudges)
    const report = describeConfig(describers)
    expect(report.map((domain) => domain.domain)).toContain('content')
  })
})

describe('the album photos under the platform’s alt text', () => {
  const stamp = Date.now().toString(36)
  type Doc = { id: number | string } & Record<string, unknown>
  let photographer: Doc
  let member: Doc
  let inside: Doc

  const account = (name: string, ...roles: string[]) =>
    payload.create({
      collection: 'users',
      context: GRANT_SUPERUSER_TEST_CONTEXT,
      data: {
        email: `album-${name}-${stamp}@example.test`,
        grants: roles.map((role) => ({ note: 'test', role })),
        name,
        password: 'int-test-password-1',
      } as never,
      overrideAccess: true,
    }) as unknown as Promise<Doc>

  beforeAll(async () => {
    photographer = await account('photographer', 'content:photographer')
    member = await account('member')
    const album = (await payload.create({
      collection: 'albums' as never,
      data: { access: 'member', title: `Album ${stamp}` } as never,
      overrideAccess: true,
    })) as unknown as Doc
    const buffer = await sharp({
      create: { background: '#7799aa', channels: 3, height: 600, width: 900 },
    })
      .jpeg()
      .toBuffer()
    inside = (await payload.create({
      collection: 'album-photos' as never,
      data: { album: album.id, alt: 'Three people at a table' } as never,
      file: {
        data: buffer,
        mimetype: 'image/jpeg',
        name: `album-photo-${stamp}.jpg`,
        size: buffer.length,
      },
      overrideAccess: true,
    })) as unknown as Doc
  })

  it('reaches the vision model as the one asking may read it', async () => {
    const { getImageThumbnail } = (
      payload.config.custom as {
        altTextPluginConfig: {
          getImageThumbnail: (
            doc: Record<string, unknown>,
            args: { collection: string; req: PayloadRequest },
          ) => Promise<string>
        }
      }
    ).altTextPluginConfig
    const getReq = async (user?: unknown) =>
      createPayloadRequest({ user: user as never, payload })

    const forPhotographer = await getImageThumbnail(inside, {
      collection: 'album-photos',
      req: await getReq(photographer),
    })
    expect(forPhotographer).toMatch(/^data:image\/jpeg;base64,/)
    await expect(
      getImageThumbnail(inside, {
        collection: 'album-photos',
        req: await getReq(member),
      }),
    ).rejects.toThrow()
  })

  it('has alt text generated only for whoever adds photos', async () => {
    const endpoint = payload.config.endpoints.find(
      ({ path }) => path === '/alt-text/generate',
    )
    const ask = async (user: unknown) => {
      const req = await createPayloadRequest({ user: user as never, payload })
      Object.assign(req, {
        data: { collection: 'album-photos', id: inside.id, locale: 'en' },
      })
      return (await endpoint!.handler(req)) as Response
    }
    expect((await ask(member)).status).toBe(401)
    // Let in, and told no vision model is configured.
    const asked = await ask(photographer)
    expect(asked.status).not.toBe(401)
    expect(asked.ok).toBe(false)
  })
})
