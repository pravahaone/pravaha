import { cache } from 'react'
import type { Metadata } from 'next'
import { notFound } from 'next/navigation'

import { jsonLdScript, siteCountryOf } from '@pravahaone/core/lib'
import { EventDetail } from '@pravahaone/next/reservation'
import { listableEntry } from '@pravahaone/payload-content/registries'
import { getImageURL } from '@pravahaone/payload-content/server'
import { listingItemsOf } from '@pravahaone/payload-content/server/listing'
import { locationPath } from '@pravahaone/payload-location'
import { placeJsonLd } from '@pravahaone/payload-location/lib'
import { locationServer } from '@pravahaone/payload-location/server'
import { memberPolicy } from '@pravahaone/payload-profile/account'
import {
  reservationGendersOf,
  reservationOptions,
} from '@pravahaone/payload-reservation'
import {
  eventJsonLd,
  eventPath,
  eventPlace,
} from '@pravahaone/payload-reservation/lib'
import { eventServer, heldSeats } from '@pravahaone/payload-reservation/server'
import type { Event, EventPost } from '@pravahaone/payload-reservation/types'

import { seatsLeftOf } from '../../reservation/seats-left'
import type { ConfigArg, ViewArgs } from '../shared/args'
import { bound, contentOf, localeIn, payloadOf } from '../shared/site'

type EventArgs = ViewArgs<{ locale: string; slug?: string }>

const eventsOf = (config: ConfigArg) => bound(config, eventServer)

/** One read per request for the event's page and its metadata. */
const eventOf = cache(async (config: ConfigArg, slug: string, locale: string) =>
  eventsOf(config).getEventBySlug({ locale, slug }),
)

/**
 * The published documents of a collection that name the event, newest
 * first, through its listing as a visitor reads it:
 * nothing for a collection listed without the event's filter.
 */
const findNaming = async (
  config: ConfigArg,
  collection: string,
  event: Pick<Event, 'id'>,
  locale: string,
): Promise<EventPost[]> => {
  const payload = await payloadOf(config)
  const entry = listableEntry(payload, collection)
  if (!entry?.filters?.some((filter) => filter.name === 'event')) return []
  const items = await listingItemsOf(payload, entry, {
    limit: 50,
    locale,
    sort: 'newest',
    where: { event: { equals: event.id } },
  })
  return items.flatMap(({ date, href, title }) =>
    href ? [{ date, href, title }] : [],
  )
}

/**
 * An event's page, rendered on request since the places left change with
 * every registration, with the event as structured data held at its
 * location, linked where the location has a page of its own.
 */
export async function EventPage({ config, params }: EventArgs) {
  const { locale: raw, slug = '' } = await params
  const locale = await localeIn(config, raw)
  const event = await eventOf(config, slug, locale)
  if (!event) notFound()

  const payload = await payloadOf(config)
  const { albums: albumsSlug, posts: postsSlug } =
    reservationOptions(payload).slugs
  const [held, posts, albums, locations] = await Promise.all([
    heldSeats({ event, payload }),
    findNaming(config, postsSlug, event, locale),
    findNaming(config, albumsSlug, event, locale),
    bound(config, locationServer).getCachedLocations(locale)(),
  ])
  const seatsLeft = seatsLeftOf(event, held)

  const origin = payload.config.serverURL
  const place = typeof event.location === 'object' ? event.location : null
  const placeHasPage = locations.some(
    (row) => row.hasPage && row.slug === place?.slug,
  )
  const placeUrl =
    place && placeHasPage
      ? `${origin}${locationPath(locale, place.slug ?? '')}`
      : null
  const { heldAt, organizer } = eventPlace(event)
  const structured = eventJsonLd({
    cancelled: event.cancelled,
    endDate: event.endTime,
    // `Event` is the plugin's fallback type in an app with `stays` off, so
    // `heroImage` needs the cast; the document holds the site's media.
    image: getImageURL(payload, event.heroImage as never),
    // Held at the venue the event names in words, organized by its
    // location; else at the location's own `Place`.
    organizer: organizer
      ? {
          '@type': 'Organization',
          name: organizer.name,
          ...(placeUrl ? { url: placeUrl } : {}),
        }
      : null,
    place: organizer
      ? { '@type': 'Place', name: heldAt }
      : place
        ? placeJsonLd({ ...place, url: placeUrl })
        : heldAt
          ? { '@type': 'Place', name: heldAt }
          : null,
    name: event.title,
    startDate: event.startTime,
    url: `${origin}${eventPath(locale, event.slug)}`,
  })

  return (
    <>
      {structured ? (
        <script
          dangerouslySetInnerHTML={{ __html: jsonLdScript(structured) }}
          type="application/ld+json"
        />
      ) : null}
      <EventDetail
        albums={albums}
        country={siteCountryOf(payload)}
        currency={reservationOptions(payload).currency}
        event={event}
        genders={reservationGendersOf(payload, locale)}
        locale={locale}
        ageOfMajority={memberPolicy(payload).ageOfMajority}
        posts={posts}
        seatsLeft={seatsLeft}
      />
    </>
  )
}

/** Returns an event's metadata, from its own fields. */
export async function generateEventMetadata({
  config,
  params,
}: EventArgs): Promise<Metadata> {
  const { locale: raw, slug = '' } = await params
  const locale = await localeIn(config, raw)
  const event = await eventOf(config, slug, locale)
  if (!event) return {}
  return contentOf(config).generateMeta({
    collection: 'events',
    doc: event as never,
    locale,
  })
}
