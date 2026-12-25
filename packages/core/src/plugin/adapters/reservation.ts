import type { Config } from 'payload'

import { extractPlainText, localizeHref } from '@pravahaone/payload-content/lib'
import {
  addListableFilters,
  registerAfterPlugins,
  registerListable,
  registerSearchable,
  type ListableEntry,
  type ListableFilter,
  type SearchableEntry,
} from '@pravahaone/payload-content/registries'
import { getRelatedPeople } from '@pravahaone/payload-profile/account'
import {
  buildCalendarPath,
  CHECK_IN_SEGMENT,
  EVENTS_SEGMENT,
  STAY_CHECK_IN_SEGMENT,
  RESERVATION_PATHS,
  RESERVATIONS_PATH,
  REGISTRATIONS_PATH,
  STAYS_SEGMENT,
} from '@pravahaone/payload-reservation/lib'
import {
  getReservationOptions,
  STAYS_ONLY_PERMISSIONS,
} from '@pravahaone/payload-reservation/options'
import { RESERVATION_PERMISSIONS } from '@pravahaone/payload-reservation/roles'

import {
  MEDIA_UPLOAD_CAPABILITY,
  PANEL_CAPABILITY,
  type CapabilityDeclaration,
  type RoleInput,
} from '../../access/capabilities'
import {
  describeAppleWallet,
  describeDeadlines,
  describeGoogleWallet,
} from '../../env/reservation'
import {
  buildStaticLabel,
  createTranslatedLabel,
} from '../../translations/labels'
import type { PluginDefaultTranslationsObject } from '../../translations/types'
import { registerCapabilities, registerRoles } from '../access'
import { registerDefaultAccess } from '../default-access'
import { registerPolicy } from '../policy'
import { requirePravahaRegistry } from '../registry'
import {
  registerAccountNav,
  reservePaths,
  type AccountNavEntry,
} from '../routes'
import { createCapabilityDeclaration, declareAccess } from './declare-access'

const {
  manageBookings: MANAGE_BOOKINGS,
  confirmStays: CONFIRM_STAYS,
  coordinateEventsAt: COORDINATE_EVENTS_AT,
  coordinateStaysAt: COORDINATE_STAYS_AT,
  manageEvents: MANAGE_EVENTS,
  manageStaySetup: MANAGE_STAY_SETUP,
  stayWithoutCharge: STAY_WITHOUT_CHARGE,
  checkInGuestsAt: CHECK_IN_GUESTS_AT,
} = RESERVATION_PERMISSIONS

type CoreKey = keyof PluginDefaultTranslationsObject['core']
const inEveryLanguage = (key: CoreKey) =>
  buildStaticLabel((file) => file.core[key])

const PER_LOCATION = new Set<string>([
  COORDINATE_EVENTS_AT,
  COORDINATE_STAYS_AT,
  CHECK_IN_GUESTS_AT,
])

const CAPABILITIES: readonly CapabilityDeclaration[] = (
  [
    [CHECK_IN_GUESTS_AT, 'checkInGuestsAt'],
    [MANAGE_BOOKINGS, 'manageBookings'],
    [COORDINATE_EVENTS_AT, 'coordinateEventsAt'],
    [COORDINATE_STAYS_AT, 'coordinateStaysAt'],
    [CONFIRM_STAYS, 'confirmStays'],
    [MANAGE_EVENTS, 'manageEvents'],
    [MANAGE_STAY_SETUP, 'manageStaySetup'],
    [STAY_WITHOUT_CHARGE, 'stayWithoutCharge'],
  ] as const
).map(([key, name]) => ({
  key,
  description: inEveryLanguage(`reservation.capabilities.${name}`),
  // The module's checks ask where these hold.
  ...(PER_LOCATION.has(key) ? { scope: 'location' as const } : {}),
}))

// The profile module's capability, named rather than imported: a booking's
// account is optional.
const FIND_USERS = 'profile.find'

const CONTENT_PLUGIN_SLUG = '@pravahaone/payload-content'
const PROFILE_PLUGIN_SLUG = '@pravahaone/payload-profile'
const RESERVATION_PLUGIN_SLUG = '@pravahaone/payload-reservation'

/**
 * The module's roles granted per location, each grant naming where they
 * apply. They are this module's, not the location module's, because what
 * they may do is this module's act.
 */
const PER_LOCATION_ROLES = new Set([
  'check-in',
  'event-coordinator',
  'stay-coordinator',
])

/**
 * The module's preset roles. `check-in` opens no admin panel, since check-in
 * is a site page. The event coordinator's role includes the desk: it works
 * its locations' event desks, whatever an event's `checkInStaff` says.
 * Whoever looks after bookings in the admin panel finds people (a guest's
 * name, email and phone); the desk does not, since its pages are served
 * what the desk needs and no more.
 */
const ROLES = (
  [
    [
      'administrator',
      [
        PANEL_CAPABILITY,
        // An event has a picture.
        MEDIA_UPLOAD_CAPABILITY,
        FIND_USERS,
        CHECK_IN_GUESTS_AT,
        MANAGE_BOOKINGS,
        COORDINATE_EVENTS_AT,
        COORDINATE_STAYS_AT,
        CONFIRM_STAYS,
        MANAGE_EVENTS,
        MANAGE_STAY_SETUP,
      ],
    ],
    [
      'bookings',
      [PANEL_CAPABILITY, FIND_USERS, CHECK_IN_GUESTS_AT, MANAGE_BOOKINGS],
    ],
    ['check-in', [CHECK_IN_GUESTS_AT]],
    [
      'event-coordinator',
      [PANEL_CAPABILITY, FIND_USERS, COORDINATE_EVENTS_AT, CHECK_IN_GUESTS_AT],
    ],
    ['free-stay', [STAY_WITHOUT_CHARGE]],
    ['stay-coordinator', [PANEL_CAPABILITY, FIND_USERS, COORDINATE_STAYS_AT]],
  ] as const
).map(([key, grants]) => ({
  key,
  label: inEveryLanguage(`reservation.roles.${key}.label`),
  description: inEveryLanguage(`reservation.roles.${key}.description`),
  grants: [...grants] as string[],
  ...(PER_LOCATION_ROLES.has(key) ? { scope: 'location' as const } : {}),
  // A member's perk, not staff's: held without two-step verification.
  ...(key === 'free-stay' ? { requires: { twoFactor: false } } : {}),
})) satisfies RoleInput[]

/**
 * The module the free-stay perk is registered under: not the module's own,
 * so deny-by-default access does not take its holder for the module's
 * staff on every collection of it.
 */
const PERKS_MODULE = 'reservation-perks'

/** The capabilities only stays ask for. */
const STAYS_CAPABILITIES = new Set<string>(
  STAYS_ONLY_PERMISSIONS.map((name) => RESERVATION_PERMISSIONS[name]),
)

/**
 * What a site without stays declares: no capability only stays ask for,
 * and no role left holding none of the module's.
 */
const WITHOUT_STAYS = {
  capabilities: CAPABILITIES.filter(({ key }) => !STAYS_CAPABILITIES.has(key)),
  roles: ROLES.map((role) => ({
    ...role,
    grants: role.grants.filter((grant) => !STAYS_CAPABILITIES.has(grant)),
  })).filter(({ grants }) =>
    grants.some((grant) => grant.startsWith('reservation.')),
  ),
}

/** The module's entries in the account navigation. */
const ACCOUNT_NAV: readonly AccountNavEntry[] = [
  {
    href: RESERVATIONS_PATH,
    label: 'reservation.nav.reservations',
    icon: 'bed',
    placement: ['account'],
    order: 60,
  },
  {
    href: REGISTRATIONS_PATH,
    label: 'reservation.nav.events',
    icon: 'calendar-check',
    placement: ['account'],
    order: 70,
  },
  // The front desk is a site page, and the role that
  // works it opens no admin panel: this is its way in.
  {
    capability: CHECK_IN_GUESTS_AT,
    href: `/${EVENTS_SEGMENT}/${CHECK_IN_SEGMENT}`,
    label: 'reservation.checkIn.home',
    icon: 'clipboard-check',
    placement: ['avatar'],
    order: 80,
  },
  // A house's desk is a site page too: for its
  // coordinators, and for whoever looks after bookings.
  {
    capability: [COORDINATE_STAYS_AT, MANAGE_BOOKINGS],
    href: `/${STAYS_SEGMENT}/${STAY_CHECK_IN_SEGMENT}`,
    label: 'reservation.stayCheckIn.home',
    icon: 'bed-double',
    placement: ['avatar'],
    order: 85,
  },
]

/** Returns an event's page, in the reader's language. */
const localizeEventHref = (
  locales: readonly string[],
  slug: string,
  locale: string,
) => localizeHref(locales, `/${EVENTS_SEGMENT}/${slug}`, locale)

/**
 * What the site's search covers of the module: published events by slug,
 * indexing the description.
 */
const EVENTS_SEARCHABLE: SearchableEntry = {
  collection: 'events',
  href: localizeEventHref,
  label: 'reservation.search.group',
  priority: 15,
  toRow: (document) => ({ bodyText: extractPlainText(document.description) }),
}

/**
 * Returns the slug of the one location a listing is narrowed to, as the block
 * holds it, read to the page's depth; none for no location, several, or
 * one not read.
 */
const oneSlug = (value: unknown): string | undefined => {
  const picked = Array.isArray(value) ? value : value ? [value] : []
  const [only] = picked
  return picked.length === 1 &&
    only &&
    typeof only === 'object' &&
    typeof (only as { slug?: unknown }).slug === 'string'
    ? (only as { slug: string }).slug
    : undefined
}

/** Returns whether a relationship filter names anything. */
const isChosen = (value: unknown): boolean =>
  Array.isArray(value) ? value.length > 0 : Boolean(value)

/**
 * Returns what the listing block may show of the module:
 * published events, sorted and windowed by the span of their sessions, and
 * narrowed by the location they are held at where the site has places,
 * which is how a location's page lists them.
 */
const eventsListable = (places: boolean): ListableEntry => ({
  collection: 'events',
  fields: {
    date: 'startTime',
    image: 'heroImage',
    // Where it is held: the venue in words, else its location.
    location: ['venue', 'location.name'],
    schedule: { allDay: 'allDay', end: 'endTime', start: 'startTime' },
    // A session's clock is its venue's.
    timezone: 'location.timezone',
    title: 'title',
  },
  ...(places
    ? {
        filters: [
          {
            // The location module's own word, there wherever a location is.
            label: ({ t }) => t('location:locationLabel' as never),
            name: 'location',
            relationTo: 'locations',
            type: 'relationship',
          },
        ],
      }
    : {}),
  // One location's calendar where the listing is narrowed to one location.
  // No feed holds two, so a listing of several offers none: the site's would
  // bring every other location's events.
  calendarHref: (_locales, locale, filters) => {
    const slug = oneSlug(filters?.location)
    return slug || !isChosen(filters?.location)
      ? buildCalendarPath(locale, slug)
      : undefined
  },
  href: localizeEventHref,
  label: 'reservation.listing.group',
  sort: 'startTime',
})

/** The event a post or an album names, as a listing's filter. */
const EVENT_FILTER: ListableFilter = {
  hasMany: false,
  label: ({ t }) => t('reservation:eventField.label' as never),
  name: 'event',
  relationTo: 'events',
  type: 'relationship',
}

const NOBODY = { kind: 'nobody' } as const
const SET_UP = {
  create: createCapabilityDeclaration(MANAGE_STAY_SETUP),
  delete: createCapabilityDeclaration(MANAGE_STAY_SETUP),
  read: createCapabilityDeclaration(
    MANAGE_BOOKINGS,
    COORDINATE_STAYS_AT,
    MANAGE_STAY_SETUP,
  ),
  update: createCapabilityDeclaration(MANAGE_STAY_SETUP),
}

/**
 * Registers what the platform knows of the reservation module: its capabilities
 * and roles, the stays' only where the site offers stays, its policy, whose
 * answers read the options when asked, and, where the site runs content, its
 * events in the site's search and listings; `pravaha()` calls it where the
 * plugin is installed. A disabled plugin takes no booking and offers no ticket,
 * so the policy's features read off, as its self-service hours do; it still
 * clears a hosted guest's contact details.
 */
export const registerReservation = (
  config: Config,
  plugins: Record<string, unknown>,
  disabled: boolean,
): void => {
  // The plugin has not resolved its options yet: read as the site gave it.
  const plugin = plugins[RESERVATION_PLUGIN_SLUG] as {
    options?: { relatedPeople?: unknown; stays?: boolean }
  }
  const { options } = plugin
  // A member adds the people the profile records as related to them by
  // their account, unless the site passed its own list.
  if (plugins[PROFILE_PLUGIN_SLUG] && !options?.relatedPeople) {
    plugin.options = { ...options, relatedPeople: getRelatedPeople }
  }
  const { capabilities, roles } =
    options?.stays === true
      ? { capabilities: CAPABILITIES, roles: ROLES }
      : WITHOUT_STAYS
  registerCapabilities(
    config,
    'reservation',
    capabilities.filter(({ key }) => key !== STAY_WITHOUT_CHARGE),
  )
  registerCapabilities(
    config,
    PERKS_MODULE,
    capabilities.filter(({ key }) => key === STAY_WITHOUT_CHARGE),
  )
  registerRoles(config, 'reservation', roles)
  registerDefaultAccess(config, 'reservation', {
    collections: {
      events: 'public-read',
      reservations: 'account-owned',
      registrations: 'account-owned',
      schedules: 'staff',
      'stay-rooms': 'staff',
      'stay-types': 'staff',
      'waiver-snapshots': 'staff',
    },
  })
  // Before content reads the features its legal documents may name; each
  // answers from the options the plugin resolves later.
  registerPolicy(config, {
    features: {
      appleWallet: {
        label: createTranslatedLabel('core:reservation.policy.appleWallet'),
        on: (payload) =>
          !disabled && Boolean(getReservationOptions(payload).wallet.apple),
      },
      googleWallet: {
        label: createTranslatedLabel('core:reservation.policy.googleWallet'),
        on: (payload) =>
          !disabled && Boolean(getReservationOptions(payload).wallet.google),
      },
      events: {
        label: createTranslatedLabel('core:reservation.policy.events'),
        on: () => !disabled,
      },
      stays: {
        label: createTranslatedLabel('core:reservation.policy.stays'),
        on: (payload) => !disabled && getReservationOptions(payload).stays,
      },
    },
    values: {
      hostedGuestContactDays: {
        label: createTranslatedLabel(
          'core:reservation.policy.hostedGuestContactDays',
        ),
        read: (payload) => {
          const days =
            getReservationOptions(payload).retention.hostedGuestContactDays
          return days === false ? null : String(days)
        },
      },
      selfServiceHours: {
        label: createTranslatedLabel(
          'core:reservation.policy.selfServiceHours',
        ),
        read: (payload) =>
          disabled
            ? null
            : String(getReservationOptions(payload).deadlines.selfServiceHours),
      },
    },
  })
  if (!plugins[CONTENT_PLUGIN_SLUG]) return
  registerSearchable(config, [EVENTS_SEARCHABLE])
  // Once the plugin has resolved its options and content its listings: the
  // location filter where the site has places, and the posts and albums
  // the plugin let name an event.
  registerAfterPlugins(config, (closing) => {
    const { places, slugMap: slugs } = getReservationOptions(closing)
    registerListable(closing, [eventsListable(places)])
    for (const named of [slugs.posts, slugs.albums]) {
      addListableFilters(closing, named, [EVENT_FILTER])
    }
  })
}

/**
 * Registers the reservation module's part once every plugin has run: its paths,
 * and its navigation and report unless the plugin is disabled, the stays' and
 * the house desk's only where the site offers stays, and its collections
 * declared to the access audit. `pravaha()`'s closing plugin calls it before
 * the survey.
 */
export const finalizeReservation = (
  config: Config,
  disabled: boolean,
): void => {
  const resolved = getReservationOptions(config)
  const offered = (path: string) =>
    resolved.stays ||
    (path !== RESERVATIONS_PATH && !path.startsWith(`/${STAYS_SEGMENT}/`))
  reservePaths(config, 'reservation', RESERVATION_PATHS.filter(offered))
  if (!disabled) {
    registerAccountNav(
      config,
      'reservation',
      ACCOUNT_NAV.filter((entry) => offered(entry.href)),
    )
    requirePravahaRegistry(config).describers.push(
      describeDeadlines(resolved),
      describeAppleWallet(resolved),
      describeGoogleWallet(resolved),
    )
  }
  declareAccess(config, {
    collections: {
      events: {
        create: createCapabilityDeclaration(MANAGE_EVENTS),
        delete: createCapabilityDeclaration(MANAGE_EVENTS),
        read: {
          capabilities: [MANAGE_EVENTS, MANAGE_BOOKINGS, CHECK_IN_GUESTS_AT],
          kind: 'published',
        },
        update: createCapabilityDeclaration(MANAGE_EVENTS),
      },
      reservations: {
        create: createCapabilityDeclaration(
          MANAGE_BOOKINGS,
          COORDINATE_STAYS_AT,
        ),
        delete: createCapabilityDeclaration(MANAGE_BOOKINGS),
        read: {
          capabilities: [MANAGE_BOOKINGS, COORDINATE_STAYS_AT],
          kind: 'owner',
        },
        update: {
          capabilities: [MANAGE_BOOKINGS, COORDINATE_STAYS_AT],
          kind: 'owner',
        },
      },
      registrations: {
        create: createCapabilityDeclaration(MANAGE_BOOKINGS),
        delete: createCapabilityDeclaration(MANAGE_BOOKINGS),
        read: {
          capabilities: [MANAGE_BOOKINGS, COORDINATE_EVENTS_AT],
          kind: 'owner',
        },
        update: { capabilities: [MANAGE_BOOKINGS], kind: 'owner' },
      },
      schedules: SET_UP,
      'stay-rooms': SET_UP,
      'stay-types': SET_UP,
      'waiver-snapshots': {
        create: NOBODY,
        delete: NOBODY,
        read: createCapabilityDeclaration(MANAGE_BOOKINGS, MANAGE_EVENTS),
        update: NOBODY,
      },
    },
  })
}
