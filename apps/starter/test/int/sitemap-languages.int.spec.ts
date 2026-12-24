import { afterAll, beforeAll, describe, expect, it } from 'vitest'

import { getPayload, type Payload } from 'payload'

import { createContentServer } from '@pravahaone/payload-content/server'

import configPromise from '@/payload.config'

/**
 * The sitemap under this site's whole config, where the translate plugin
 * records which languages a document was written in: a page is listed in
 * the language it was first written in alone until it is saved in another.
 */

let payload: Payload
let page: { id: number | string }
const created: (number | string)[] = []
const slug = `sitemap-languages-${Date.now().toString(36)}`

/** The sitemap's entries for the page at `address`, by URL. */
const entries = async (address = slug) => {
  const sitemap = await createContentServer(async () => payload).sitemap()
  return sitemap
    .filter(({ url }) => url.endsWith(`/${address}`))
    .sort((a, b) => a.url.localeCompare(b.url))
}

/** The addresses the sitemap lists for the page at `address`. */
const listed = async (address = slug) =>
  (await entries(address)).map(({ url }) => url)

beforeAll(async () => {
  payload = await getPayload({ config: configPromise })
  page = await payload.create({
    collection: 'pages',
    data: {
      _status: 'published',
      hero: { type: 'none' },
      layout: [{ blockType: 'content', columns: [] }],
      slug,
      title: 'Sitemap languages',
    },
    draft: false,
    overrideAccess: true,
  })
  created.push(page.id)
})

afterAll(async () => {
  for (const id of created) {
    await payload.delete({ collection: 'pages', id, overrideAccess: true })
  }
})

describe('the sitemap, with the translate plugin', () => {
  it('lists a page in another language only once it is written in it', async () => {
    const origin = payload.config.serverURL
    expect(await listed()).toEqual([`${origin}/en/${slug}`])

    await payload.update({
      collection: 'pages',
      id: page.id,
      data: { _status: 'published', title: 'Idiomas del mapa del sitio' },
      locale: 'es',
      overrideAccess: true,
    })
    expect(await listed()).toEqual([
      `${origin}/en/${slug}`,
      `${origin}/es/${slug}`,
    ])
  })

  it('lists a page first written in another language there alone, and as the fallback', async () => {
    const origin = payload.config.serverURL
    const address = `${slug}-es`
    // As a page is that was created in Spanish, before every page was
    // created in the default language.
    const { id } = await payload.create({
      collection: 'pages',
      data: {
        hero: { type: 'none' },
        layout: [{ blockType: 'content', columns: [] }],
        slug: address,
        sourceLocale: 'es',
        title: 'Escrita primero en español',
      },
      draft: true,
      overrideAccess: true,
    })
    created.push(id)
    const spanish = await payload.update({
      collection: 'pages',
      data: {
        _status: 'published',
        layout: [{ blockType: 'content', columns: [] }],
        title: 'Escrita primero en español',
      },
      id,
      locale: 'es',
      overrideAccess: true,
    })
    expect(spanish.sourceLocale).toBe('es')

    const [entry, ...others] = await entries(address)
    expect(others).toEqual([])
    expect(entry?.url).toBe(`${origin}/es/${address}`)
    expect(entry?.alternates?.languages).toEqual({
      es: `${origin}/es/${address}`,
      'x-default': `${origin}/es/${address}`,
    })
  })
})
