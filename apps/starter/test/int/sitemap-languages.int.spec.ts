import { afterAll, beforeAll, describe, expect, it } from 'vitest'

import { getPayload, type Payload } from 'payload'

import { createContentServer } from '@pravahaone/payload-content/server'

import configPromise from '@/payload.config'

/**
 * The sitemap under this site's whole config, where the translate plugin
 * records which languages a document was written in: a page is listed in
 * the default language alone until it is saved in another.
 */

let payload: Payload
let page: { id: number | string }
const slug = `sitemap-languages-${Date.now().toString(36)}`

/** The addresses the sitemap lists for the page. */
const listed = async () => {
  const sitemap = await createContentServer(async () => payload).sitemap()
  return sitemap
    .map(({ url }) => url)
    .filter((url) => url.endsWith(`/${slug}`))
    .sort()
}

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
})

afterAll(async () => {
  await payload.delete({
    collection: 'pages',
    id: page.id,
    overrideAccess: true,
  })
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
})
