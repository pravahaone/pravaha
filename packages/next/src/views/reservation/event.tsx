import { cache } from 'react'
import type { Metadata } from 'next'
import { notFound } from 'next/navigation'

import { serializeJsonLd, getSiteCountry } from '@pravahaone/core/lib'
import { EventDetail } from '@pravahaone/next/reservation'
import { getListableEntry } from '@pravahaone/payload-content/registries'
import { getImageURL } from '@pravahaone/payload-content/server'
import { getCollectionListingItems } from '@pravahaone/payload-content/server/listing'
import { buildLocationPath } from '@pravahaone/payload-location'
import { buildPlaceJsonLd } from '@pravahaone/payload-location/lib'
import { createLocationServer } from '@pravahaone/payload-location/server'
import { getMemberPolicy } from '@pravahaone/payload-profile/account'
import {
  getReservationGenderOptions,
  getReservationOptions,
} from '@pravahaone/payload-reservation'
import {
  buildEventJsonLd,
  buildEventPath,
  getEventVenue,
  getSessionDays,
} from '@pravahaone/payload-reservation/lib'
import {
  createEventServer,
  getHeldSeats,
} from '@pravahaone/payload-reservation/server'
import type { Event, EventPost } from '@pravahaone/payload-reservation/types'

import { getSeatsLeft } from '../../reservation/seats-left'
import type { ConfigArg, ViewArgs } from '../shared/args'
import { getRouteParams } from '../shared/route-params'
import {
  bindModuleServer,
  getContentServer,
  requireLocale,
  loadPayload,
} from '../shared/site'

type EventArgs = ViewArgs<{ locale: string; slug?: string }>

const getEventServer = (config: ConfigArg) =>
  bindModuleServer(config, createEventServer)

/** Reads an event once per request, for its page and its metadata. */
const getCachedEvent = cache(
  async (config: ConfigArg, slug: string, locale: string) =>
    getEventServer(config).getEventBySlug({ locale, slug }),
)

/**
 * Returns the published documents of a collection that name the event,
 * newest first, through its listing as a visitor reads it: nothing for a
 * collection listed without the event's filter.
 */
const getEventPosts = async (
  config: ConfigArg,
  collection: string,
  event: Pick<Event, 'id'>,
  locale: string,
): Promise<EventPost[]> => {
  const payload = await loadPayload(config)
  const entry = getListableEntry(payload, collection)
  if (!entry?.filters?.some((filter) => filter.name === 'event')) return []
  const items = await getCollectionListingItems(payload, entry, {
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
  const { locale: raw, slug = '' } = await getRouteParams(params)
  const locale = await requireLocale(config, raw)
  const event = await getCachedEvent(config, slug, locale)
  if (!event) notFound()

  const payload = await loadPayload(config)
  const { albums: albumsSlug, posts: postsSlug } =
    getReservationOptions(payload).slugMap
  const [held, posts, albums, locations] = await Promise.all([
    getHeldSeats({ event, payload }),
    getEventPosts(config, postsSlug, event, locale),
    getEventPosts(config, albumsSlug, event, locale),
    bindModuleServer(config, createLocationServer).getCachedLocations(locale)(),
  ])
  const seatsLeft = getSeatsLeft(event, held)

  const origin = payload.config.serverURL
  const place = typeof event.location === 'object' ? event.location : null
  const placeHasPage = locations.some(
    (row) => row.hasPage && row.slug === place?.slug,
  )
  const placeUrl =
    place && placeHasPage
      ? `${origin}${buildLocationPath(locale, place.slug ?? '')}`
      : null
  const { heldAt, organizer } = getEventVenue(event)
  // Plain dates where every session is all-day.
  const days = getSessionDays(event.sessions ?? [])
  const structured = buildEventJsonLd({
    cancelled: event.cancelled,
    endDate: days?.last ?? event.endTime,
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
        ? buildPlaceJsonLd({ ...place, url: placeUrl })
        : heldAt
          ? { '@type': 'Place', name: heldAt }
          : null,
    name: event.title,
    startDate: days?.first ?? event.startTime,
    url: `${origin}${buildEventPath(locale, event.slug)}`,
  })

  return (
    <>
      {structured ? (
        <script
          dangerouslySetInnerHTML={{ __html: serializeJsonLd(structured) }}
          type="application/ld+json"
        />
      ) : null}
      <EventDetail
        albums={albums}
        country={getSiteCountry(payload)}
        currency={getReservationOptions(payload).currency}
        event={event}
        genders={getReservationGenderOptions(payload, locale)}
        locale={locale}
        ageOfMajority={getMemberPolicy(payload).ageOfMajority}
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
  const { locale: raw, slug = '' } = await getRouteParams(params)
  const locale = await requireLocale(config, raw)
  const event = await getCachedEvent(config, slug, locale)
  if (!event) return {}
  return getContentServer(config).generateMeta({
    collection: 'events',
    doc: event as never,
    locale,
  })
}
