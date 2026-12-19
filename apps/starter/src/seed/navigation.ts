import type { Footer, Header, Media, Page } from '@/payload-types'

import { DONATION_SEGMENT } from '@pravahaone/payload-donation'

import type { Markdown } from './markdown'
import { PAGE_SPECS, type PageSection } from './site-pages'

type PageLike = Pick<Page, 'id'>

const reference = (page: PageLike) => ({
  type: 'reference' as const,
  reference: {
    relationTo: 'pages' as const,
    value: page.id,
  },
})

/**
 * Returns a section's panel columns, grouped by each spec's `group` in
 * `PAGE_SPECS` order. Throws for a spec with no created page, so the menu is
 * never silently short.
 */
const columnsFor = (section: PageSection, pages: Map<string, PageLike>) => {
  // A column comes where its first member is in `PAGE_SPECS`.
  const columns = new Map<string, ReturnType<typeof row>[]>()

  const row = (spec: (typeof PAGE_SPECS)[number], page: PageLike) => ({
    description: spec.blurb,
    icon: spec.icon,
    link: {
      ...reference(page),
      label: spec.title,
    },
  })

  for (const spec of PAGE_SPECS) {
    if (spec.section !== section) continue

    const page = pages.get(spec.slug)

    if (!page) {
      throw new Error(
        `Seed navigation: no page was created for "${spec.slug}". ` +
          `PAGE_SPECS and the created pages have diverged.`,
      )
    }

    const existing = columns.get(spec.group) ?? []
    existing.push(row(spec, page))
    columns.set(spec.group, existing)
  }

  return [...columns.entries()].map(([label, items]) => ({ items, label }))
}

/**
 * Builds the seeded header, whose five items cover every panel layout and
 * top-level shape, so a look at the seeded site checks the header. Its rows
 * come from `PAGE_SPECS`, so a link exists only for a page that does, and
 * `Pick<Header, …>` catches a wrong shape before the seed runs.
 */
export const buildSeedHeader = (
  pages: Map<string, PageLike>,
  promoImage: Media,
  markdown: Markdown,
): Pick<Header, 'ctas' | 'navItems' | 'notifications'> => {
  const about = columnsFor('about', pages)
  const visit = columnsFor('visit', pages)
  const programs = columnsFor('programs', pages)
  const involved = columnsFor('get-involved', pages)

  const donatePage = pages.get(DONATION_SEGMENT)

  return {
    navItems: [
      /* 1. Panel with NO top-level link; plain columns. */
      {
        label: 'About',
        panel: {
          layout: 'links',
          heading: 'About us',
          intro:
            'Who we are, who we answer to, and how we account for what we do.',
          groups: about,
          cta: {
            link: {
              type: 'custom',
              label: 'Everything about us',
              url: '/our-story',
            },
          },
        },
      },

      /* 2. Link AND panel: two tab stops. */
      {
        label: 'Visit',
        link: pages.get('plan-your-visit')
          ? reference(pages.get('plan-your-visit')!)
          : undefined,
        panel: {
          layout: 'tiles',
          heading: 'Visiting us',
          intro:
            'Everything a first-time visitor needs, including the things people are reluctant to ring up and ask.',
          // Tiles: one row, every visit page a tile.
          groups: [{ items: visit.flatMap((column) => column.items) }],
          // A query widget: what is current, read when the header is built.
          widget: [
            {
              blockType: 'listing',
              populateBy: 'collection',
              collection: 'posts',
              filters: { posts: { kind: ['announcement'] } },
              limit: 3,
              sort: 'newest',
              view: 'list',
            },
          ],
        },
      },

      /* 3. Four columns, the widest panel, plus a promo card. */
      {
        label: 'Programs',
        panel: {
          layout: 'feature',
          heading: 'What we run',
          intro: 'Regular sessions, courses, events and direct service work.',
          groups: programs,
          widget: [
            {
              blockType: 'navPromo',
              eyebrow: 'This season',
              heading: 'A featured program',
              body: 'The widget slot: a promo card here, a listing of what is current beside the Visit tiles.',
              image: promoImage.id,
              link: {
                type: 'custom',
                label: 'See the calendar',
                url: '/events',
              },
            },
          ],
        },
      },

      /* 4. Two described columns and a CTA. */
      {
        label: 'Get involved',
        panel: {
          layout: 'described',
          heading: 'Support the work',
          intro: 'Donate money, give time, or join as a member.',
          groups: involved,
          cta: donatePage
            ? {
                link: {
                  ...reference(donatePage),
                  label: 'Ways to donate',
                },
              }
            : undefined,
        },
      },

      /* 5. Plain link: no panel, so no chevron. */
      {
        label: 'News',
        link: {
          type: 'custom',
          url: '/posts',
        },
      },
    ],

    // Two CTAs, one filled: the primary action and its alternative.
    ctas: [
      {
        appearance: 'default',
        link: donatePage
          ? { ...reference(donatePage), label: 'Donate' }
          : { type: 'custom', label: 'Donate', url: `/${DONATION_SEGMENT}` },
      },
      {
        appearance: 'outline',
        link: pages.get('volunteer')
          ? { ...reference(pages.get('volunteer')!), label: 'Volunteer' }
          : { type: 'custom', label: 'Volunteer', url: '/volunteer' },
      },
    ],

    // Two notices, so their order, dismissal and tones are all seeded.
    notifications: [
      {
        dismissible: true,
        message: markdown(
          'Seeded notice: dismiss it, reload, and it stays gone. Edit the message and it returns, because dismissal is keyed on the text. [Plan your visit](/plan-your-visit)',
        ),
        tone: 'info',
      },
      {
        // Not dismissible, so it paints first time with nothing stored to read.
        dismissible: false,
        message: markdown(
          '**Urgent tone example.** Heavier and marked rather than red-on-white. See the design system on why color alone is not the signal.',
        ),
        tone: 'urgent',
      },
    ],
  }
}

/**
 * Builds the seeded footer: how to donate, how to visit and who the
 * organization is.
 */
export const buildSeedFooter = (
  pages: Map<string, PageLike>,
  _siteName: string,
  markdown: Markdown,
): Pick<
  Footer,
  'contentColumns' | 'navigationGroups' | 'socialLinks' | 'utilityLinks'
> => {
  const linkTo = (slug: string, label: string) => {
    const page = pages.get(slug)

    return {
      link: page
        ? { ...reference(page), label }
        : { type: 'custom' as const, label, url: `/${slug}` },
    }
  }

  return {
    // The site's name and description come from `site-identity`; a column
    // holds what that global does not, beside the brand in the shared grid.
    contentColumns: [
      {
        size: 'oneThird',
        richText: markdown(`### Opening times

Tuesday to Sunday, 10am until 5pm. Closed on public holidays. Replace this column in the Footer global, or delete it. The site name and description above come from Site Identity and are not editable here.`),
      },
    ],
    navigationGroups: [
      {
        label: 'Support us',
        navigationLinks: [
          linkTo(DONATION_SEGMENT, 'Donate'),
          linkTo('volunteer', 'Volunteer'),
          linkTo('membership', 'Membership'),
          linkTo('other-ways-to-donate', 'Other ways to donate'),
        ],
      },
      {
        label: 'Visit',
        navigationLinks: [
          linkTo('plan-your-visit', 'Plan your visit'),
          linkTo('locations', 'Locations'),
          linkTo('accessibility', 'Accessibility'),
        ],
      },
      {
        label: 'About',
        navigationLinks: [
          linkTo('our-story', 'Our story'),
          linkTo('leadership', 'Leadership'),
          linkTo('annual-reports', 'Reports and accounts'),
          linkTo('work-with-us', 'Work with us'),
        ],
      },
    ],

    // Never the legal documents: the footer adds those from their collection,
    // so a required link cannot be removed.
    utilityLinks: [
      {
        link: { type: 'custom', label: 'Accessibility', url: '/accessibility' },
      },
      { link: { type: 'custom', label: 'Contact', url: '/contact' } },
    ],

    // Placeholder handles on the real networks' domains.
    socialLinks: [
      {
        link: {
          label: 'Facebook',
          network: 'facebook',
          url: 'https://www.facebook.com/',
        },
      },
      {
        link: {
          label: 'Instagram',
          network: 'instagram',
          url: 'https://www.instagram.com/',
        },
      },
      {
        link: {
          label: 'YouTube',
          network: 'youtube',
          url: 'https://www.youtube.com/',
        },
      },
      {
        // No icon set ships a LinkedIn mark, so this seeds the fallback icon.
        link: {
          label: 'LinkedIn',
          network: 'linkedin',
          url: 'https://www.linkedin.com/',
        },
      },
    ],
  }
}
