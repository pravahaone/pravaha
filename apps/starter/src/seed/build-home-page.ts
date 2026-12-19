import type { Media } from '@/payload-types'
import type { RequiredDataFromCollectionSlug } from 'payload'

import { ADMIN_ROUTE } from '@/routes'
import type { Markdown } from './markdown'

type HomeArgs = {
  /** Who the seeded quote is from. */
  demoByline: { id: string }
  heroImage: Media
  /** Pictures for the seeded gallery. */
  galleryImages: Media[]
  /** The reader that turns the page's Markdown into rich text. */
  markdown: Markdown
  metaImage: Media
  siteName: string
  siteDescription: string
  /** The tag the Listing block filters by, so a tag view is seeded. */
  listingTagId: string
}

/** Builds the seeded home page. */
export const buildHomePage: (
  args: HomeArgs,
) => RequiredDataFromCollectionSlug<'pages'> = ({
  demoByline,
  galleryImages,
  heroImage,
  markdown,
  metaImage,
  siteName,
  siteDescription,
  listingTagId,
}) => ({
  slug: 'home',
  _status: 'published',
  hero: {
    type: 'highImpact',
    links: [
      {
        link: {
          type: 'custom',
          appearance: 'default',
          label: 'All posts',
          url: '/posts',
        },
      },
      {
        link: {
          type: 'custom',
          appearance: 'outline',
          label: 'Contact',
          url: '/contact',
        },
      },
    ],
    media: heroImage.id,
    richText: markdown(
      `[Visit the admin dashboard](${ADMIN_ROUTE}) to begin managing this site's content. The code for this template is completely open-source and can be found [on our Github](https://github.com/payloadcms/payload/tree/main/templates/website).`,
    ),
  },
  layout: [
    {
      blockName: 'Content Block',
      blockType: 'content',
      columns: [
        {
          richText: markdown('## Core features'),
          size: 'full',
        },
        {
          enableLink: false,
          richText: markdown(`### Admin Dashboard

Manage this site's pages and posts from the [admin dashboard](${ADMIN_ROUTE}).`),
          size: 'oneThird',
        },
        {
          enableLink: false,
          richText: markdown(`### Preview

Using versions, drafts, and preview, editors can review and share their changes before publishing them.`),
          size: 'oneThird',
        },
        {
          enableLink: false,
          richText: markdown(`### Page Builder

Custom page builder allows you to create unique page, post, and project layouts for any type of content.`),
          size: 'oneThird',
        },
        {
          enableLink: false,
          richText: markdown(`### SEO

Editors have complete control over SEO data and site content directly from the [admin dashboard](${ADMIN_ROUTE}).`),
          size: 'oneThird',
        },
        {
          enableLink: false,
          richText: markdown(`### Dark Mode

Users will experience this site in their preferred color scheme and each block can be inverted.`),
          size: 'oneThird',
        },
      ],
    },
    {
      blockName: 'Media Block',
      blockType: 'mediaBlock',
      media: metaImage.id,
    },
    {
      blockName: 'Listing Block',
      blockType: 'listing',
      introContent: markdown(`### Recent posts

The posts below are shown by a "Listing" block, which shows any collection a module registers: a collection narrowed by a filter, a hand-picked selection, or the pages beneath this one, in the view and look an editor picks.`),
      populateBy: 'collection',
      collection: 'posts',
      filters: { posts: { tags: [listingTagId] } },
      limit: 6,
      sort: 'newest',
      view: 'cards',
    },
    /* Three blocks an editor types beyond a paragraph. */
    {
      blockName: 'Quote',
      blockType: 'quote',
      attribution: 'The demo site’s founding note',
      source: demoByline.id,
      text: 'A site is not a brochure. It is the front desk, open at three in the morning to someone who could not sleep and wanted to know when the doors open.',
    },
    {
      blockName: 'Gallery',
      blockType: 'gallery',
      columns: '3',
      pictures: galleryImages.map((image, index) => ({
        caption: `A seeded picture, ${index + 1} of ${galleryImages.length}.`,
        image: image.id,
      })),
    },
    {
      blockName: 'Documents',
      blockType: 'documents',
      heading: 'Seeded documents',
      items: [
        {
          date: '2026-01-01T00:00:00.000Z',
          file: metaImage.id,
          label: 'A file with a label and a date',
        },
      ],
    },
    {
      blockName: 'CTA',
      blockType: 'cta',
      links: [
        {
          link: {
            type: 'custom',
            appearance: 'default',
            label: 'All posts',
            url: '/posts',
          },
        },
      ],
      richText: markdown(`### This is a call to action

This is a custom layout building block [configured in the admin dashboard](${ADMIN_ROUTE}).`),
    },
  ],
  meta: {
    description: siteDescription,
    image: heroImage.id,
    title: siteName,
  },
  title: siteName,
})
