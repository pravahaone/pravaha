import type { Payload } from 'payload'

const SEED_CONTEXT = { disableAutoTranslate: true, disableRevalidate: true }

/**
 * Seeds the shop's `categories`: `Books` with two children, and `Apparel` at
 * the top level. A child's `parent` takes its parent's id, so the parent is
 * created first.
 */
export async function seedProductCategories(payload: Payload) {
  const books = await payload.create({
    collection: 'categories',
    context: SEED_CONTEXT,
    data: { slug: 'books', title: 'Books' },
    overrideAccess: true,
  })

  const [guides, fiction] = await Promise.all([
    payload.create({
      collection: 'categories',
      context: SEED_CONTEXT,
      data: { parent: books.id, slug: 'guides', title: 'Guides' },
      overrideAccess: true,
    }),
    payload.create({
      collection: 'categories',
      context: SEED_CONTEXT,
      data: { parent: books.id, slug: 'fiction', title: 'Fiction' },
      overrideAccess: true,
    }),
  ])

  // At the top level, beside the `Books` subtree.
  const apparel = await payload.create({
    collection: 'categories',
    context: SEED_CONTEXT,
    data: { slug: 'apparel', title: 'Apparel' },
    overrideAccess: true,
  })

  return { apparel, books, fiction, guides }
}

/**
 * Seeds three `product-collections` and returns them for `products.ts`. Only
 * `Local Guides` gets products; the other two stay empty, since no
 * seeded product belongs in them.
 */
export async function seedProductCollections(payload: Payload) {
  const [localGuides, seasonal, madeLocally] = await Promise.all([
    payload.create({
      collection: 'product-collections',
      context: SEED_CONTEXT,
      data: {
        description:
          'Guides to the neighborhood and the garden - individual volumes and complete sets.',
        slug: 'local-guides',
        title: 'Local Guides',
      },
      overrideAccess: true,
    }),
    payload.create({
      collection: 'product-collections',
      context: SEED_CONTEXT,
      data: {
        slug: 'seasonal',
        title: 'Seasonal',
      },
      overrideAccess: true,
    }),
    payload.create({
      collection: 'product-collections',
      context: SEED_CONTEXT,
      data: { slug: 'made-locally', title: 'Made Locally' },
      overrideAccess: true,
    }),
  ])

  return { localGuides, madeLocally, seasonal }
}
