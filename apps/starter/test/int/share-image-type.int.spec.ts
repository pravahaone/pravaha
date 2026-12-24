import { describe, expect, it } from 'vitest'

import type { FlattenedField } from 'payload'

import configPromise from '@/payload.config'

/**
 * Held for this site's whole config: wherever a collection has the share
 * image (`meta.image`), the field offers images only, so Payload refuses to
 * publish a video or a file as a page's `og:image`.
 */
const findShareImage = (fields: FlattenedField[]) => {
  const meta = fields.find(({ name }) => name === 'meta')
  // The search index keeps a read-only copy, which no editor fills.
  return meta && 'flattenedFields' in meta && !meta.admin?.readOnly
    ? meta.flattenedFields.find(({ name }) => name === 'image')
    : undefined
}

describe('the share image', () => {
  it('offers images only, in every collection that has one', async () => {
    const { collections } = await configPromise
    const offered = new Map(
      collections.flatMap(({ slug, flattenedFields }) => {
        const image = findShareImage(flattenedFields)
        return image
          ? [[slug, 'filterOptions' in image ? image.filterOptions : null]]
          : []
      }),
    )
    // Pages and posts, and the modules' own documents with a page each.
    expect([...offered.keys()]).toEqual(
      expect.arrayContaining(['events', 'pages', 'posts', 'publications']),
    )
    for (const [slug, filterOptions] of offered) {
      expect(filterOptions, `"${slug}" offers every upload`).toEqual({
        mimeType: { contains: 'image/' },
      })
    }
  })
})
