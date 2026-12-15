import type { Media } from '@/payload-types'
import type { RequiredDataFromCollectionSlug } from 'payload'

import type { NavIconName } from '@pravahaone/payload-content/lib'
import { DONATION_SEGMENT } from '@pravahaone/payload-donation'

import type { Markdown } from './markdown'

/** The navigation panel a page sits in. */
export type PageSection =
  | 'about'
  | 'get-involved'
  | 'programs'
  | 'standalone'
  | 'visit'

/** One seeded page. */
export type PageSpec = {
  /** The panel row's description, one line. */
  blurb: string
  /** The closing call to action, in place of the default "Get in touch". */
  cta?: { label: string; url: string }
  /** The heading of the panel column the page sits under. */
  group: string
  /** A curated icon name, so a typo is a type error. */
  icon: NavIconName
  intro: string
  points?: string[]
  section: PageSection
  slug: string
  title: string
}

/**
 * The demo site's page tree, by panel: enough pages that every navigation
 * link resolves. The copy is generic English of realistic length, never a
 * real organization's names, places or people, so it tests wrapping and the
 * type scale, and any site can overwrite it.
 */
export const PAGE_SPECS: readonly PageSpec[] = [
  /* ---------------------------------------------------------------- about */
  {
    blurb: 'How we began, and what we are for.',
    icon: 'BookOpen',
    intro:
      'Every organization has a founding question. This page is where you answer it: what problem you exist to work on, who asked you to, and what has changed since.',
    points: [
      'When and why the organization was founded',
      'The people and communities it was founded to serve',
      'What has changed, and what has stayed the same',
    ],
    group: 'The organization',
    section: 'about',
    slug: 'our-story',
    title: 'Our story',
  },
  {
    blurb: 'Who is responsible for what.',
    icon: 'Users',
    intro:
      'Names, roles and terms of office. Publishing this is not decoration: donors, grant-makers and regulators all look for it, and its absence is usually read as evasion rather than modesty.',
    group: 'The organization',
    section: 'about',
    slug: 'leadership',
    title: 'Leadership',
  },
  {
    blurb: 'Annual reports and financial statements.',
    icon: 'FileText',
    intro:
      'Published accounts, annual reviews and impact reporting. Keep the most recent at the top and never remove the older ones. A gap in the sequence invites more questions than a bad year does.',
    group: 'Accountability',
    section: 'about',
    // Not `reports`: that segment is the reports kind of post's.
    slug: 'annual-reports',
    title: 'Reports and accounts',
  },
  {
    blurb: 'Open roles and how to apply.',
    icon: 'Handshake',
    intro:
      'Paid roles, trustee vacancies and how the process works. Say what the pay is; a listing that does not is quietly filtering out the people who cannot afford to ask.',
    group: 'Accountability',
    section: 'about',
    slug: 'work-with-us',
    title: 'Work with us',
  },

  /* ---------------------------------------------------------------- visit */
  {
    blurb: 'Times, directions and what to expect.',
    icon: 'MapPin',
    intro:
      'Someone reading this has probably never been before and does not want to ask. Opening times, the nearest transport, where the entrance actually is, and what happens when they walk in.',
    points: [
      'Opening times, including the days you are closed',
      'Directions by public transport, on foot, and by car',
      'What to expect on a first visit, and what to wear or bring',
    ],
    group: 'Before you come',
    section: 'visit',
    slug: 'plan-your-visit',
    title: 'Plan your visit',
  },
  {
    blurb: 'Step-free routes, seating and assistance.',
    icon: 'Accessibility',
    intro:
      'Be specific and be honest. "Wheelchair accessible" tells a wheelchair user almost nothing; a step count, a door width and a named person to contact tells them whether they can come.',
    group: 'Before you come',
    section: 'visit',
    slug: 'accessibility',
    title: 'Accessibility',
  },
  {
    blurb: 'Where to find us, and parking.',
    icon: 'Compass',
    intro:
      'Addresses, maps and parking for each site. If there is more than one location, say plainly which one hosts what. The commonest complaint about a multi-site organization is people arriving at the wrong building.',
    group: 'Finding us',
    section: 'visit',
    slug: 'locations',
    title: 'Locations',
  },

  /* ----------------------------------------------------------- programs */
  {
    blurb: 'Regular sessions, open to all.',
    icon: 'CalendarDays',
    intro:
      'The recurring things anyone can turn up to. State whether booking is needed, whether there is a cost, and whether a first-timer will be conspicuous: that last one keeps more people away than either of the others.',
    group: 'Every week',
    section: 'programs',
    slug: 'weekly-programs',
    title: 'Weekly programs',
  },
  {
    blurb: 'Courses and study groups.',
    icon: 'GraduationCap',
    intro:
      'Structured learning with a beginning and an end. Term dates, what is expected of a participant, and what they will be able to do afterwards.',
    group: 'Learning',
    section: 'programs',
    slug: 'courses',
    title: 'Courses and study',
  },
  {
    blurb: 'Talks, festivals and one-off events.',
    icon: 'Ticket',
    intro:
      'The calendar of things happening once. Each event is a document in the Events collection, with its own dates, sessions and registration; this page is for what holds for all of them: who may come, what it costs, and whom to ask.',
    group: 'Coming up',
    section: 'programs',
    slug: 'events',
    title: 'Events',
  },
  {
    blurb: 'Meals, welfare and practical help.',
    icon: 'Soup',
    intro:
      'Direct service work. Say who is eligible, how to ask, and how long it usually takes. A service page that reads like an advertisement rather than instructions helps nobody who needs it.',
    group: 'Every week',
    section: 'programs',
    slug: 'community-service',
    title: 'Community service',
  },
  {
    blurb: 'Books, tools and equipment to borrow.',
    icon: 'Library',
    intro:
      'Opening hours, what can be borrowed and for how long, and whether anyone can walk in. A lending library is one of the few things an organization offers that costs a visitor nothing and asks nothing of them.',
    group: 'Learning',
    section: 'programs',
    slug: 'lending-library',
    title: 'Lending library',
  },
  {
    blurb: 'Weekend and holiday sessions for children.',
    icon: 'Sprout',
    intro:
      'Ages, timings, and what a parent needs to know before dropping someone off. Safeguarding policy belongs here too, as a link, prominently, not buried on a policies page.',
    group: 'For everyone',
    section: 'programs',
    slug: 'youth-activities',
    title: 'Youth activities',
  },
  {
    blurb: 'Day trips and weekends away.',
    icon: 'Tent',
    intro:
      'Dates, what is provided, what to bring, and the cost including any concession. Say what the day actually looks like hour by hour. This is the page where vagueness reads as something being hidden.',
    group: 'Coming up',
    section: 'programs',
    slug: 'trips',
    title: 'Trips and weekends away',
  },
  {
    blurb: 'Choir, recitals and exhibitions.',
    icon: 'Music',
    intro:
      'The cultural program. Whether audiences need tickets, whether performers need to audition, and who to ask about either.',
    group: 'For everyone',
    section: 'programs',
    slug: 'music-and-arts',
    title: 'Music and arts',
  },

  /* --------------------------------------------------------- get-involved */
  {
    blurb: 'One-off and regular donations.',
    // The donation module's segment, never a literal.
    cta: { label: 'Donate now', url: `/${DONATION_SEGMENT}/donate` },
    icon: 'HandCoins',
    intro:
      'Where the donation button goes. Say what a given amount actually pays for, and what proportion reaches the work: vagueness on both is the reason most first-time donors do not become second-time donors.',
    group: 'Donations',
    section: 'get-involved',
    slug: DONATION_SEGMENT,
    title: 'Donate',
  },
  {
    blurb: 'Give time rather than money.',
    icon: 'HeartHandshake',
    intro:
      'What volunteers actually do, how much time it takes, and what happens after someone gets in touch. The most common failure here is not recruitment: it is going quiet on people who volunteered.',
    group: 'Joining in',
    section: 'get-involved',
    slug: 'volunteer',
    title: 'Volunteer',
  },
  {
    blurb: 'Membership and how it works.',
    icon: 'Users',
    intro:
      'What membership costs, what it entitles someone to, and what it does not. Be clear whether it is a supporter scheme or a governance role, because people reasonably assume the second.',
    group: 'Joining in',
    section: 'get-involved',
    slug: 'membership',
    title: 'Membership',
  },
  {
    blurb: 'Donations in kind, legacies and partnerships.',
    icon: 'Gift',
    intro:
      'The other ways to donate: goods, bequests, corporate partnership, matched donations. Name a person to talk to. This is the page where a form is a worse answer than an email address.',
    group: 'Donations',
    section: 'get-involved',
    slug: 'other-ways-to-donate',
    title: 'Other ways to donate',
  },
]

/**
 * Builds a page document from a spec. The hero type rotates by position, so
 * every hero layout is seeded, the same way on every run.
 */
export const buildPage = (
  spec: PageSpec,
  index: number,
  image: Media,
  markdown: Markdown,
): RequiredDataFromCollectionSlug<'pages'> => {
  const heroTypes = ['lowImpact', 'mediumImpact', 'none'] as const
  const heroType = heroTypes[index % heroTypes.length]!
  // The title heads the body where there is no hero to carry it.
  const body = [
    ...(heroType === 'none' ? [`## ${spec.title}`] : []),
    spec.intro,
    ...(spec.points
      ? [spec.points.map((point) => `- ${point}`).join('\n')]
      : []),
  ].join('\n\n')

  return {
    slug: spec.slug,
    _status: 'published',
    hero:
      heroType === 'none'
        ? { type: 'none' }
        : {
            type: heroType,
            media: heroType === 'mediumImpact' ? image.id : undefined,
            richText: markdown(`## ${spec.title}\n\n${spec.blurb}`),
          },
    layout: [
      {
        blockType: 'content',
        columns: [
          {
            size: 'twoThirds',
            enableLink: false,
            richText: markdown(body),
          },
        ],
      },
      {
        blockType: 'cta',
        links: [
          {
            link: {
              type: 'custom',
              appearance: 'default',
              label: spec.cta?.label ?? 'Get in touch',
              url: spec.cta?.url ?? '/contact',
            },
          },
        ],
        richText: markdown(
          spec.cta
            ? `### ${spec.cta.label}`
            : `### Questions about this?

A call to action on every page is a template decision, not an editorial one, which is why it is here on all of them. Remove it from the ones where it is noise.`,
        ),
      },
    ],
    meta: {
      description: spec.intro.slice(0, 155),
      image: image.id,
      title: spec.title,
    },
    title: spec.title,
  }
}
