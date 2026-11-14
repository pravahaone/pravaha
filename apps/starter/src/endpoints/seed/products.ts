import type { Media } from '@/payload-types'
import type { Payload, RequiredDataFromCollectionSlug } from 'payload'

import type { Markdown } from './markdown'
import type {
  seedProductCategories,
  seedProductCollections,
} from './product-categories'

/** A product's description, as its field types it. */
type Description = RequiredDataFromCollectionSlug<'products'>['description']

const SEED_CONTEXT = { disableAutoTranslate: true, disableRevalidate: true }

// Products and variants keep drafts, so a create without `_status` stays a
// draft the storefront never shows.
const PUBLISHED = { _status: 'published' as const }

const productImage = (media: Media, isPrimary = true) => ({
  isPrimary,
  media: media.id,
})

/**
 * Seeds the shop: volumes that are also components of a "Full Set" bundle, a
 * T-shirt with size and color variants, and a bundle of unrelated items.
 * Creates run in order, since a bundle and a variant name a product by id.
 */
export async function seedProducts({
  categories,
  collections,
  images,
  markdown,
  payload,
}: {
  categories: Awaited<ReturnType<typeof seedProductCategories>>
  collections: Awaited<ReturnType<typeof seedProductCollections>>
  images: { book: Media; calendar: Media; shirt: Media }
  /** The reader that turns a description's Markdown into rich text. */
  markdown: Markdown
  payload: Payload
}): Promise<void> {
  payload.logger.info(`Seeding variant types/options...`)

  // Stock goes to an existing `offersPickup` location; the seed never creates
  // or clears `locations`, which staff curate. Without one, a product has no
  // `inventoryByLocation` rows, which means its stock is not tracked.
  const pickupLocation = (
    await payload.find({
      collection: 'locations',
      where: { offersPickup: { equals: true } },
      limit: 1,
      overrideAccess: true,
    })
  ).docs[0]

  const stockRows = (quantity: number) =>
    pickupLocation ? [{ location: pickupLocation.id, quantity }] : undefined

  const sizeType = await payload.create({
    collection: 'variantTypes',
    context: SEED_CONTEXT,
    data: { label: 'Size', name: 'size' },
    overrideAccess: true,
  })
  const colorType = await payload.create({
    collection: 'variantTypes',
    context: SEED_CONTEXT,
    data: { label: 'Color', name: 'color' },
    overrideAccess: true,
  })

  const [small, medium, large] = await Promise.all([
    payload.create({
      collection: 'variantOptions',
      context: SEED_CONTEXT,
      data: { label: 'Small', value: 's', variantType: sizeType.id },
      overrideAccess: true,
    }),
    payload.create({
      collection: 'variantOptions',
      context: SEED_CONTEXT,
      data: { label: 'Medium', value: 'm', variantType: sizeType.id },
      overrideAccess: true,
    }),
    payload.create({
      collection: 'variantOptions',
      context: SEED_CONTEXT,
      data: { label: 'Large', value: 'l', variantType: sizeType.id },
      overrideAccess: true,
    }),
  ])
  const [white, navy] = await Promise.all([
    payload.create({
      collection: 'variantOptions',
      context: SEED_CONTEXT,
      data: { label: 'White', value: 'white', variantType: colorType.id },
      overrideAccess: true,
    }),
    payload.create({
      collection: 'variantOptions',
      context: SEED_CONTEXT,
      data: { label: 'Navy', value: 'navy', variantType: colorType.id },
      overrideAccess: true,
    }),
  ])

  payload.logger.info(`Seeding the T-shirt (with variants)...`)

  const tshirt = await payload.create({
    collection: 'products',
    context: SEED_CONTEXT,
    data: {
      ...PUBLISHED,
      categories: [categories.apparel.id],
      description: markdown<Description>(
        'A soft, breathable cotton T-shirt with the logo printed on the front. Choose a size and color below.',
      ),
      enableVariants: true,
      images: [productImage(images.shirt)],
      slug: 'logo-t-shirt',
      weight: 180,
      title: 'Logo T-Shirt',
      variantTypes: [sizeType.id, colorType.id],
    },
    overrideAccess: true,
  })

  const teeCombinations = [
    [small, white],
    [small, navy],
    [medium, white],
    [medium, navy],
    [large, white],
    [large, navy],
  ] as const

  for (const [size, color] of teeCombinations) {
    await payload.create({
      collection: 'variants',
      context: SEED_CONTEXT,
      data: {
        ...PUBLISHED,
        inventoryByLocation: stockRows(15),
        options: [size.id, color.id],
        priceInUSD: 2200,
        priceInUSDEnabled: true,
        product: tshirt.id,
      },
      depth: 0,
      overrideAccess: true,
    })
  }

  payload.logger.info(`Seeding "Morning Walks"...`)

  const morningWalksVolumes: { id: string }[] = []
  for (let volume = 1; volume <= 10; volume++) {
    const doc = await payload.create({
      collection: 'products',
      context: SEED_CONTEXT,
      data: {
        ...PUBLISHED,
        categories: [categories.guides.id],
        collections: [collections.localGuides.id],
        description: markdown<Description>(
          `Volume ${volume} of Morning Walks - short routes around the town, with maps and notes on what to look for.`,
        ),
        identifiers: [
          { type: 'isbn' as const, value: `978-1-00000-${300 + volume}-1` },
        ],
        images: [productImage(images.book)],
        inventoryByLocation: stockRows(40),
        priceInUSD: 1500,
        priceInUSDEnabled: true,
        slug: `morning-walks-vol-${volume}`,
        weight: 650,
        title: `Morning Walks, Vol. ${volume}`,
      },
      overrideAccess: true,
    })
    morningWalksVolumes.push(doc)
  }

  await payload.create({
    collection: 'products',
    context: SEED_CONTEXT,
    data: {
      ...PUBLISHED,
      bundleItems: morningWalksVolumes.map((volume) => ({
        product: volume.id,
        quantity: 1,
      })),
      categories: [categories.guides.id],
      collections: [collections.localGuides.id],
      description: markdown<Description>(
        'All ten volumes of Morning Walks, boxed as a single set - the same price as buying eight volumes separately.',
      ),
      images: [productImage(images.book)],
      inventoryByLocation: stockRows(10),
      isBundle: true,
      priceInUSD: 13000,
      priceInUSDEnabled: true,
      slug: 'morning-walks-full-set',
      weight: 6500,
      title: 'Morning Walks: Full Set',
    },
    depth: 0,
    overrideAccess: true,
  })

  payload.logger.info(`Seeding "A Year in the Garden"...`)

  const yearInTheGardenVolumes: { id: string }[] = []
  for (let volume = 1; volume <= 3; volume++) {
    const doc = await payload.create({
      collection: 'products',
      context: SEED_CONTEXT,
      data: {
        ...PUBLISHED,
        categories: [categories.guides.id],
        collections: [collections.localGuides.id],
        description: markdown<Description>(
          `Volume ${volume} of A Year in the Garden, a month-by-month growing guide - sold individually or as the complete three-volume set.`,
        ),
        identifiers: [
          { type: 'isbn' as const, value: `978-1-00000-${400 + volume}-2` },
        ],
        images: [productImage(images.book)],
        inventoryByLocation: stockRows(30),
        priceInUSD: 1800,
        priceInUSDEnabled: true,
        slug: `a-year-in-the-garden-vol-${volume}`,
        weight: 900,
        title: `A Year in the Garden, Vol. ${volume}`,
      },
      overrideAccess: true,
    })
    yearInTheGardenVolumes.push(doc)
  }

  await payload.create({
    collection: 'products',
    context: SEED_CONTEXT,
    data: {
      ...PUBLISHED,
      bundleItems: yearInTheGardenVolumes.map((volume) => ({
        product: volume.id,
        quantity: 1,
      })),
      categories: [categories.guides.id],
      collections: [collections.localGuides.id],
      description: markdown<Description>(
        'The complete three-volume A Year in the Garden, boxed as a single set.',
      ),
      images: [productImage(images.book)],
      inventoryByLocation: stockRows(10),
      isBundle: true,
      priceInUSD: 4800,
      priceInUSDEnabled: true,
      slug: 'a-year-in-the-garden-complete-set',
      weight: 2700,
      title: 'A Year in the Garden: Complete Set',
    },
    depth: 0,
    overrideAccess: true,
  })

  payload.logger.info(`Seeding the wall calendar and New Year bundle...`)

  const calendar = await payload.create({
    collection: 'products',
    context: SEED_CONTEXT,
    data: {
      ...PUBLISHED,
      categories: [categories.apparel.id],
      description: markdown<Description>(
        'A twelve-month wall calendar featuring photographs of the river throughout the year.',
      ),
      images: [productImage(images.calendar)],
      inventoryByLocation: stockRows(50),
      priceInUSD: 1200,
      priceInUSDEnabled: true,
      slug: '2027-wall-calendar',
      weight: 250,
      title: '2027 Wall Calendar',
    },
    overrideAccess: true,
  })

  // No `categories` or `collections`: no one entry describes a calendar, a
  // book and a T-shirt.
  await payload.create({
    collection: 'products',
    context: SEED_CONTEXT,
    data: {
      ...PUBLISHED,
      bundleItems: [
        { product: calendar.id, quantity: 1 },
        { product: morningWalksVolumes[0]!.id, quantity: 1 },
        { product: tshirt.id, quantity: 1 },
      ],
      description: markdown<Description>(
        'A calendar, the first volume of Morning Walks, and a Logo T-shirt - a ready-made gift for the new year.',
      ),
      images: [productImage(images.calendar)],
      inventoryByLocation: stockRows(10),
      isBundle: true,
      priceInUSD: 4500,
      priceInUSDEnabled: true,
      slug: 'new-year-bundle',
      weight: 1080,
      title: 'New Year Bundle',
    },
    depth: 0,
    overrideAccess: true,
  })

  payload.logger.info(
    `Seeded ${2 + morningWalksVolumes.length + yearInTheGardenVolumes.length + 4} products (${teeCombinations.length} T-shirt variants).`,
  )
}
