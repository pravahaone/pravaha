import { readFile } from 'node:fs/promises'

import type {
  BasePayload,
  CollectionSlug,
  File,
  Payload,
  PayloadRequest,
  TypedLocale,
} from 'payload'

import { getPravahaConfig } from '@pravahaone/core/plugin'
import { getMainLocation } from '@pravahaone/payload-location'
import { getAuth } from '@pravahaone/payload-profile/auth'

import { buildContactForm as contactFormData } from './build-contact-form'
import { buildHomePage } from './build-home-page'
import { buildContactPage as contactPageData } from './contact-page'
import { image1 } from './image-1'
import { image2 } from './image-2'
import { imageHero1 } from './image-hero-1'
import { buildLegalDocuments } from './legal/build-legal-documents'
import { createMarkdownReader } from './markdown'
import { buildSeedFooter, buildSeedHeader } from './navigation'
import { buildPost1 } from './post-1'
import { buildPost2 } from './post-2'
import { buildPost3 } from './post-3'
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
  // Never `users`, `suppressions`, `donations` or `recurring-donations`, which
  // hold real people's records; the seed deletes its own fixtures one by one.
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
  // `variantOptions` before `variantTypes`: an option's `variant_type_id` is
  // `NOT NULL` under an `ON DELETE SET NULL` key, so deleting a type fails.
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
 * site. Every write but those of the accounts, media, donations and contact
 * form passes `disableSideEffects`, so a reseed calls no translation API,
 * mails no subscriber and purges no cache, which outside a request would
 * throw from an `afterChange` hook and fail the write.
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
  // The contact address is the site configuration's.
  const { contactEmail } = getPravahaConfig(payload).site
  const markdown = createMarkdownReader(payload.config)

  payload.logger.info(`Clearing collections and globals...`)

  // One at a time: collections share tables, and parallel `deleteMany` calls
  // deadlock on Postgres. Globals need no clear; the writes below replace them.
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

  // A donation with no location is the main location's, so a placeholder main
  // location is added where there is none; a reseed never clears locations.
  let mainLocation = await getMainLocation(payload)
  if (!mainLocation) {
    payload.logger.info(`Seeding the main location (there was none)...`)
    mainLocation = await payload.create({
      collection: 'locations',
      context: { disableSideEffects: true },
      data: { active: true, main: true, name: 'Main location', slug: 'main' },
      overrideAccess: true,
    })
  }

  payload.logger.info(`Seeding donor account and donations...`)

  // Through Better Auth's sign-up, since `payload.create` cannot write
  // `accounts`; `example.com` is reserved, so no mail goes out.
  await payload.delete({
    collection: 'users',
    depth: 0,
    where: { email: { equals: 'demo-donor@example.com' } },
    overrideAccess: true,
  })

  const auth = getAuth(payload as BasePayload)

  await auth.api.signUpEmail({
    body: {
      email: 'demo-donor@example.com',
      name: 'Demo Donor',
      // Not a secret, nor shaped like one: it lives only in a seed database.
      password: 'seed-fixture-password-not-real',
    },
  })

  const demoDonor = await payload.findOne({
    collection: 'users',
    depth: 0,
    overrideAccess: true,
    where: { email: { equals: 'demo-donor@example.com' } },
  })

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
    context: { disableSideEffects: true },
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
    context: { disableSideEffects: true },
    data: buildPost1({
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
    context: { disableSideEffects: true },
    data: buildPost2({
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
    context: { disableSideEffects: true },
    data: buildPost3({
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
    context: { disableSideEffects: true },
    data: {
      relatedPosts: [post2Doc.id, post3Doc.id],
    },
    depth: 0,
    overrideAccess: true,
  })
  await payload.update({
    id: post2Doc.id,
    collection: 'posts',
    context: { disableSideEffects: true },
    data: {
      relatedPosts: [post1Doc.id, post3Doc.id],
    },
    depth: 0,
    overrideAccess: true,
  })
  await payload.update({
    id: post3Doc.id,
    collection: 'posts',
    context: { disableSideEffects: true },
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
    context: { disableSideEffects: true },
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
        context: { disableSideEffects: true },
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
    context: { disableSideEffects: true },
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
  const legalContext = { disableSideEffects: true }
  for (const { data, locale, translations } of await buildLegalDocuments(
    payload,
    {
      name: siteName,
      shortName: siteNameShort,
    },
  )) {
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
    context: { disableSideEffects: true },
    data: buildHomePage({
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
    context: { disableSideEffects: true },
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
      context: { disableSideEffects: true },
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
      },
      context: { disableSideEffects: true },
      depth: 0,
      overrideAccess: true,
    }),
    payload.updateGlobal({
      slug: 'header',
      // Derived from the created pages, so a menu link is never a 404.
      data: buildSeedHeader(sitePages, image3Doc, markdown),
      context: { disableSideEffects: true },
      depth: 0,
      overrideAccess: true,
    }),
    payload.updateGlobal({
      slug: 'footer',
      data: buildSeedFooter(sitePages, siteName, markdown),
      context: { disableSideEffects: true },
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
