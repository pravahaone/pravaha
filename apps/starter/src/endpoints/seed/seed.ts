import { readFile } from 'node:fs/promises'

import type {
  BasePayload,
  CollectionSlug,
  File,
  Payload,
  PayloadRequest,
  TypedLocale,
} from 'payload'

import { mainLocationOf } from '@pravahaone/payload-location'
import { authOf } from '@pravahaone/payload-profile/auth'

import { contactForm as contactFormData } from './contact-form'
import { contact as contactPageData } from './contact-page'
import { home } from './home'
import { image1 } from './image-1'
import { image2 } from './image-2'
import { imageHero1 } from './image-hero-1'
import { legalDocuments } from './legal/legal-documents'
import { markdownReader } from './markdown'
import { seededFooter, seededHeader } from './navigation'
import { post1 } from './post-1'
import { post2 } from './post-2'
import { post3 } from './post-3'
import {
  seedProductCategories,
  seedProductCollections,
} from './product-categories'
import { seedProducts } from './products'
import { buildPage, PAGE_SPECS } from './site-pages'
import { seedTags } from './tags'

const collections: CollectionSlug[] = [
  'tags',
  // Cleared like any content, which holds while the seeded text is a
  // placeholder.
  'legal-documents',
  // Never `users`, `suppressions`, `donations` or `recurring-donations`: they
  // hold real members, consent and donations. The seed deletes its own fixtures
  // among them one by one.
  'media',
  // The demo album's photos before the album they point at.
  'album-photos',
  'albums',
  'pages',
  'posts',
  // The demo posts' byline: editorial content, reseeded with them.
  'biographies',
  'forms',
  'form-submissions',
  'search',
  // So no old job points at a document this reset deleted.
  'payload-jobs',
  // The catalog, variant types and options with it. `variantOptions` before
  // `variantTypes`: an option's `variant_type_id` is `NOT NULL` under a
  // foreign key that sets null on delete, so deleting a named type fails.
  'categories',
  'product-collections',
  'products',
  'variantOptions',
  'variantTypes',
  'variants',
]

/**
 * Clears the demo collections and seeds them afresh. Only the `payload seed`
 * command calls it, never a route, since whoever can call it can wipe the
 * site. Every write passes `disableAutoTranslate`, so a reseed calls no
 * translation API, and `disableRevalidate`, since outside a request
 * `revalidateTag` throws from an `afterChange` hook and fails the write.
 */
export const seed = async ({
  payload,
  req,
}: {
  payload: Payload
  req: PayloadRequest
}): Promise<void> => {
  payload.logger.info('Seeding database...')

  // Placeholder site identity, for the `meta` global and the seed's own copy;
  // replaced in the panel.
  const siteName = 'Your Site Full Name'
  const siteNameShort = 'Your Site Short Name'
  const siteDescription =
    'An open-source website built with Payload and Next.js.'
  const siteTwitterHandle = '@Handle'
  const contactEmail = 'hello@example.com'
  const markdown = markdownReader(payload.config)

  payload.logger.info(`Clearing collections and globals...`)

  // Globals need no clear: replacing their array fields below drops every old
  // row. Sequential, since collections share block and relationship tables
  // and concurrent `deleteMany` calls deadlock on Postgres.
  for (const collection of collections) {
    await payload.db.deleteMany({ collection, req, where: {} })
  }

  for (const collection of collections) {
    if (!payload.collections[collection].config.versions) continue

    await payload.db.deleteVersions({ collection, req, where: {} })
  }

  payload.logger.info(`Seeding demo author and user...`)

  await payload.delete({
    collection: 'users',
    depth: 0,
    where: {
      email: {
        equals: 'demo-author@example.com',
      },
    },
    overrideAccess: true,
  })

  payload.logger.info(`Seeding media...`)

  // The three post images credit their photographer.
  const caption = markdown<NonNullable<(typeof image1)['caption']>>(
    'Photo by [Andrew Kliatskyi](https://unsplash.com/@kirp) on Unsplash.',
  )

  const [image1Buffer, image2Buffer, image3Buffer, hero1Buffer] =
    await Promise.all([
      seedImage('image-post1.webp'),
      seedImage('image-post2.webp'),
      seedImage('image-post3.webp'),
      seedImage('image-hero1.webp'),
    ])

  const [demoAuthor, image1Doc, image2Doc, image3Doc, imageHomeDoc] =
    await Promise.all([
      payload.create({
        collection: 'users',
        data: {
          givenName: 'Demo',
          familyName: 'Author',
          // Both required: a missing required field surfaces as TypeScript
          // asking for `draft: true`.
          name: 'Demo Author',
          email: 'demo-author@example.com',
          // Verified, with no credentials to verify by.
          emailVerified: true,
          // No credentials (Better Auth keeps them in `accounts`, which
          // `payload.create` cannot write): an author who cannot sign in.
          grants: [{ role: 'content:author', note: 'seed' }],
        },
        overrideAccess: true,
      }),
      payload.create({
        collection: 'media',
        data: { ...image1, caption },
        file: image1Buffer,
        overrideAccess: true,
      }),
      payload.create({
        collection: 'media',
        data: { ...image2, caption },
        file: image2Buffer,
        overrideAccess: true,
      }),
      payload.create({
        collection: 'media',
        data: {
          alt: 'Overlapping dark arcs with soft amber highlights',
          caption,
        },
        file: image3Buffer,
        overrideAccess: true,
      }),
      payload.create({
        collection: 'media',
        data: imageHero1,
        file: hero1Buffer,
        overrideAccess: true,
      }),
    ])

  // A donation is for a location, and one with none assigned is the main
  // location's, so a site that takes donations has a location before
  // it has a donation. Locations are staff-curated and a reseed never touches
  // them (see `products.ts`): this adds the first one only where there is
  // none, as a placeholder to rename, and the first location is the main one.
  let mainLocation = await mainLocationOf(payload)
  if (!mainLocation) {
    payload.logger.info(`Seeding the main location (there was none)...`)
    mainLocation = await payload.create({
      collection: 'locations',
      context: { disableAutoTranslate: true, disableRevalidate: true },
      data: { active: true, main: true, name: 'Main location', slug: 'main' },
      overrideAccess: true,
    })
  }

  payload.logger.info(`Seeding donor account and donations...`)

  // Through Better Auth's signup, since `payload.create` cannot write
  // `accounts`: the fixture that exercises `generateId: false` on a Better
  // Auth table. `example.com` is reserved, so no mail goes out.
  await payload.delete({
    collection: 'users',
    depth: 0,
    where: { email: { equals: 'demo-donor@example.com' } },
    overrideAccess: true,
  })

  const auth = authOf(payload as BasePayload)

  await auth.api.signUpEmail({
    body: {
      email: 'demo-donor@example.com',
      name: 'Demo Donor',
      // Not a secret, nor shaped like one: it lives only in a seed database.
      password: 'seed-fixture-password-not-real',
    },
  })

  const donorMatch = await payload.find({
    collection: 'users',
    depth: 0,
    limit: 1,
    overrideAccess: true,
    where: { email: { equals: 'demo-donor@example.com' } },
  })

  const demoDonor = donorMatch.docs[0]

  if (!demoDonor) {
    throw new Error('Seed: signUpEmail did not create demo-donor@example.com.')
  }

  // Verified directly: a data fixture, not a test of the verification flow.
  await payload.update({
    collection: 'users',
    id: demoDonor.id,
    data: { emailVerified: true },
    depth: 0,
    overrideAccess: true,
    req,
  })

  // Two donations this calendar year, so the annual letter lists more than
  // one; `externalReference` is the fixture's idempotency key.
  await payload.delete({
    collection: 'donations',
    depth: 0,
    where: {
      externalReference: {
        in: ['seed-fixture-donation-1', 'seed-fixture-donation-2'],
      },
    },
    overrideAccess: true,
  })

  await payload.create({
    collection: 'donations',
    data: {
      amount: 5000,
      currency: 'usd',
      donatedAt: new Date().toISOString(),
      donor: demoDonor.id,
      email: demoDonor.email,
      externalReference: 'seed-fixture-donation-1',
      location: mainLocation.id,
      method: 'check',
      status: 'completed',
    },
    depth: 0,
    req,
    overrideAccess: true,
  })

  await payload.create({
    collection: 'donations',
    data: {
      amount: 2500,
      currency: 'usd',
      donatedAt: new Date().toISOString(),
      donor: demoDonor.id,
      email: demoDonor.email,
      externalReference: 'seed-fixture-donation-2',
      location: mainLocation.id,
      method: 'zelle',
      status: 'completed',
    },
    depth: 0,
    req,
    overrideAccess: true,
  })

  payload.logger.info(`Seeding tags...`)

  const tags = await seedTags(payload)

  payload.logger.info(`Seeding posts...`)

  // The name the demo posts are shown under: a biography, never the
  // author's account.
  const demoByline = await payload.create({
    collection: 'biographies',
    context: { disableAutoTranslate: true, disableRevalidate: true },
    data: {
      name: 'Demo Author',
      slug: 'demo-author',
      role: 'Contributor',
      _status: 'published',
    },
    overrideAccess: true,
  })

  // In order, so a sort by `createdAt` or `publishedAt` is the expected one.
  const post1Doc = await payload.create({
    collection: 'posts',
    depth: 0,
    context: {
      disableRevalidate: true,
      disableAutoTranslate: true,
    },
    data: post1({
      byline: demoByline,
      heroImage: image1Doc,
      blockImage: image2Doc,
      author: demoAuthor,
      markdown,
      tags: [tags.technology.id, tags.innovation.id],
    }),
    overrideAccess: true,
  })

  const post2Doc = await payload.create({
    collection: 'posts',
    depth: 0,
    context: {
      disableRevalidate: true,
      disableAutoTranslate: true,
    },
    data: post2({
      byline: demoByline,
      heroImage: image2Doc,
      blockImage: image3Doc,
      author: demoAuthor,
      markdown,
      tags: [tags.world.id, tags.culture.id],
    }),
    overrideAccess: true,
  })

  const post3Doc = await payload.create({
    collection: 'posts',
    depth: 0,
    context: {
      disableRevalidate: true,
      disableAutoTranslate: true,
    },
    data: post3({
      byline: demoByline,
      heroImage: image3Doc,
      blockImage: image1Doc,
      author: demoAuthor,
      markdown,
      tags: [tags.finance.id],
    }),
    overrideAccess: true,
  })

  await payload.update({
    id: post1Doc.id,
    collection: 'posts',
    context: {
      disableRevalidate: true,
      disableAutoTranslate: true,
    },
    data: {
      relatedPosts: [post2Doc.id, post3Doc.id],
    },
    depth: 0,
    overrideAccess: true,
  })
  await payload.update({
    id: post2Doc.id,
    collection: 'posts',
    context: {
      disableRevalidate: true,
      disableAutoTranslate: true,
    },
    data: {
      relatedPosts: [post1Doc.id, post3Doc.id],
    },
    depth: 0,
    overrideAccess: true,
  })
  await payload.update({
    id: post3Doc.id,
    collection: 'posts',
    context: {
      disableRevalidate: true,
      disableAutoTranslate: true,
    },
    data: {
      relatedPosts: [post1Doc.id, post2Doc.id],
    },
    depth: 0,
    overrideAccess: true,
  })

  payload.logger.info(`Seeding a photo album...`)

  // One public album of the demo images, created reviewed and published, so
  // the album pages have something to show.
  const album = await payload.create({
    collection: 'albums',
    context: { disableAutoTranslate: true, disableRevalidate: true },
    data: {
      access: 'public',
      date: '2026-06-14',
      description:
        'Three abstract studies from the demo images, to show what an album looks like.',
      slug: 'light-and-curves',
      title: 'Light and curves',
      tags: [tags.culture.id],
    },
    overrideAccess: true,
  })
  const albumPhotos = []
  for (const [file, alt] of [
    [
      image1Buffer,
      'Smooth dark-blue folds rising to a peak, lit amber along one edge',
    ],
    [
      image2Buffer,
      'A broad dark curve sweeping across the frame, edged in amber light',
    ],
    [image3Buffer, 'Overlapping dark arcs with soft amber highlights'],
  ] as const) {
    albumPhotos.push(
      await payload.create({
        collection: 'album-photos',
        context: { disableAutoTranslate: true, disableRevalidate: true },
        data: {
          access: 'public',
          album: album.id,
          alt,
          people: 'none',
          review: { status: 'approved' },
        },
        file,
        overrideAccess: true,
      }),
    )
  }
  await payload.update({
    collection: 'albums',
    context: { disableAutoTranslate: true, disableRevalidate: true },
    data: { _status: 'published', cover: albumPhotos[0]!.id },
    depth: 0,
    id: album.id,
    overrideAccess: true,
  })

  payload.logger.info(`Seeding product catalog...`)

  // Categories and collections first: every product names them.
  const productCategories = await seedProductCategories(payload)
  const productCollections = await seedProductCollections(payload)

  await seedProducts({
    categories: productCategories,
    collections: productCollections,
    images: { book: image1Doc, calendar: image3Doc, shirt: image2Doc },
    markdown,
    payload,
  })

  payload.logger.info(`Seeding legal documents...`)

  // Drafts, for a person to make the organization's and publish. One at a
  // time: the `type` validator reads the documents saved before it.
  const legalContext = { disableRevalidate: true, disableAutoTranslate: true }
  for (const { data, locale, translations } of await legalDocuments(payload, {
    contactEmail,
    name: siteName,
    shortName: siteNameShort,
  })) {
    const doc = await payload.create({
      collection: 'legal-documents',
      context: legalContext,
      data,
      depth: 0,
      draft: true,
      ...(locale ? { locale: locale as TypedLocale } : {}),
      overrideAccess: true,
    })
    for (const { body, locale: language, title } of translations) {
      await payload.update({
        collection: 'legal-documents',
        context: legalContext,
        data: { body, title },
        depth: 0,
        draft: true,
        id: doc.id,
        locale: language as TypedLocale,
        overrideAccess: true,
      })
    }
  }

  payload.logger.info(`Seeding contact form...`)

  const contactForm = await payload.create({
    collection: 'forms',
    depth: 0,
    data: contactFormData({ siteName, contactEmail, markdown }),
    overrideAccess: true,
  })

  payload.logger.info(`Seeding pages...`)

  // Sequential, as the clearing is: page creates share block tables and the
  // search plugin's hook.
  await payload.create({
    collection: 'pages',
    depth: 0,
    context: {
      disableRevalidate: true,
      disableAutoTranslate: true,
    },
    data: home({
      demoByline,
      galleryImages: [image1Doc, image2Doc, image3Doc],
      heroImage: imageHomeDoc,
      markdown,
      metaImage: image2Doc,
      siteName,
      siteDescription,
      // Technology, the first post's parent tag.
      listingTagId: tags.technology.id,
    }),
    overrideAccess: true,
  })

  await payload.create({
    collection: 'pages',
    depth: 0,
    context: {
      disableRevalidate: true,
      disableAutoTranslate: true,
    },
    data: contactPageData({ contactForm, markdown }),
    overrideAccess: true,
  })

  payload.logger.info(`Seeding the site page tree...`)

  // Sequential, as above; the hero image rotates, so a sizing problem shows.
  const heroImages = [image1Doc, image2Doc, image3Doc, imageHomeDoc]
  const sitePages = new Map<string, { id: string }>()

  for (const [index, spec] of PAGE_SPECS.entries()) {
    const created = await payload.create({
      collection: 'pages',
      depth: 0,
      context: {
        disableRevalidate: true,
        disableAutoTranslate: true,
      },
      data: buildPage(
        spec,
        index,
        heroImages[index % heroImages.length]!,
        markdown,
      ),
      overrideAccess: true,
    })

    sitePages.set(spec.slug, { id: created.id })
  }

  payload.logger.info(
    `Seeded ${sitePages.size} section pages plus home and contact.`,
  )

  payload.logger.info(`Seeding globals...`)

  await Promise.all([
    payload.updateGlobal({
      slug: 'meta',
      data: {
        siteName,
        siteNameShort,
        siteDescription,
        siteTwitterHandle,
        contactEmail,
      },
      context: {
        disableRevalidate: true,
        disableAutoTranslate: true,
      },
      depth: 0,
      overrideAccess: true,
    }),
    payload.updateGlobal({
      slug: 'header',
      // Derived from the created pages, so a menu link is never a 404.
      data: seededHeader(sitePages, image3Doc, markdown),
      context: {
        disableRevalidate: true,
        disableAutoTranslate: true,
      },
      depth: 0,
      overrideAccess: true,
    }),
    payload.updateGlobal({
      slug: 'footer',
      data: seededFooter(sitePages, siteName, markdown),
      context: {
        disableRevalidate: true,
        disableAutoTranslate: true,
      },
      depth: 0,
      overrideAccess: true,
    }),
  ])

  payload.logger.info('Seeded database successfully!')

  payload.logger.warn(
    '⚠ Restart the dev server and clear its cache, or the site will render ' +
      'STALE data: `rm -rf .next && pnpm dev`. Seed writes cannot revalidate ' +
      '(no request context), so nothing purged the cache.',
  )
}

/** Reads an image committed beside the seed, so seeding needs no network. */
async function seedImage(name: string): Promise<File> {
  const data = await readFile(new URL(`./${name}`, import.meta.url))
  return { data, mimetype: 'image/webp', name, size: data.byteLength }
}
