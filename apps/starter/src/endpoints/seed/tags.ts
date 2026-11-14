import type { Payload } from 'payload'

const SEED_CONTEXT = { disableAutoTranslate: true, disableRevalidate: true }

/**
 * Seeds the posts' `tags`: Technology with Innovation, World with Culture,
 * and Finance at the top level, one subject for each seeded post. A child's
 * `parent` takes its parent's id, so each parent is created first.
 */
export async function seedTags(payload: Payload) {
  const technology = await payload.create({
    collection: 'tags',
    context: SEED_CONTEXT,
    data: { slug: 'technology', title: 'Technology' },
    overrideAccess: true,
  })

  const world = await payload.create({
    collection: 'tags',
    context: SEED_CONTEXT,
    data: { slug: 'world', title: 'World' },
    overrideAccess: true,
  })

  const [innovation, culture] = await Promise.all([
    payload.create({
      collection: 'tags',
      context: SEED_CONTEXT,
      data: { parent: technology.id, slug: 'innovation', title: 'Innovation' },
      overrideAccess: true,
    }),
    payload.create({
      collection: 'tags',
      context: SEED_CONTEXT,
      data: { parent: world.id, slug: 'culture', title: 'Culture' },
      overrideAccess: true,
    }),
  ])

  // At the top level, beside the two subtrees.
  const finance = await payload.create({
    collection: 'tags',
    context: SEED_CONTEXT,
    data: { slug: 'finance', title: 'Finance' },
    overrideAccess: true,
  })

  return { culture, finance, innovation, technology, world }
}
