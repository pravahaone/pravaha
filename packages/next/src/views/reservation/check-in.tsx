import type { Metadata } from 'next'
import { notFound, redirect } from 'next/navigation'

import { dayInZone } from '@pravahaone/core/lib'
import {
  CheckInHome,
  CheckInList,
  CheckInScreen,
  HouseDayView,
  StayCheckInHome,
  HouseStaySheet,
  Ticket,
} from '@pravahaone/next/reservation'
import { localizeHref } from '@pravahaone/payload-content/lib'
import { giftRecorderOf } from '@pravahaone/payload-payment'
import { reservationOptions } from '@pravahaone/payload-reservation'
import {
  checkInPath,
  eventCheckInPath,
  houseDayPath,
  stayCheckInPath,
  houseStayPath,
  REGISTRATIONS_PATH,
  TICKET_CANCEL_PARAM,
  TICKET_LINK_PARAM,
  ticketPath,
} from '@pravahaone/payload-reservation/lib'
import {
  checkInOf,
  checkInEventsOf,
  houseDay,
  housesOf,
  houseStay,
} from '@pravahaone/payload-reservation/server'

import type { ViewArgs } from '../shared/args'
import { asCheckInPage, checkInRequest } from '../shared/check-in'
import { localeIn, pravahaOf, searchParam } from '../shared/site'

/** A desk page is for staff: never indexed. */
export const staffMetadata: Metadata = {
  robots: { follow: false, index: false },
}

/**
 * A ticket and the desk's screens: never indexed, and a link followed from
 * one never carries its key on.
 */
export const checkInMetadata: Metadata = {
  referrer: 'no-referrer',
  robots: { follow: false, index: false },
}

/**
 * The event desk's front page: for staff, the
 * events on or coming whose desk they work and a box for a ticket code;
 * anyone else gets nothing, as the ticket route does.
 */
export async function CheckInHomePage({ config, params }: ViewArgs) {
  const locale = await localeIn(config, (await params).locale)
  const req = await checkInRequest(config, locale)
  const events = await asCheckInPage(checkInEventsOf(req), {
    here: checkInPath(locale),
    req,
  })
  const { site } = await pravahaOf(config)
  return <CheckInHome country={site.country} events={events} locale={locale} />
}

/**
 * What a segment under `/events/check-in` opens: an event's desk list, a
 * registration's desk screen, or its ticket.
 */
export async function CheckInPage({
  config,
  params,
  searchParams,
}: ViewArgs<{ code: string; locale: string }>) {
  const { code, locale: raw } = await params
  const query = (await searchParams) ?? {}
  const key = searchParam(query[TICKET_LINK_PARAM]) ?? undefined
  // Only the guest's own mail carries the key that cancels.
  const cancelKey = searchParam(query[TICKET_CANCEL_PARAM]) ?? undefined
  const view = searchParam(query.view) ?? undefined
  const locale = await localeIn(config, raw)
  const req = await checkInRequest(config, locale)
  // A visitor sent to sign in comes back without the key that failed.
  const here = `${ticketPath(locale, code)}${view ? `?${new URLSearchParams({ view })}` : ''}`
  const opened = await asCheckInPage(checkInOf(req, { code, key, view }), {
    here,
    req,
  })
  const { currency, links } = reservationOptions(req.payload)
  if (opened.kind === 'event') {
    const { event, largestParty, rows } = opened
    return (
      <CheckInList
        {...{ currency, event, largestParty, locale, rows }}
        checkInHref={checkInPath(locale)}
      />
    )
  }
  if (opened.kind === 'checkIn') {
    return (
      <CheckInScreen
        eventCheckInHref={eventCheckInPath(locale, opened.eventId)}
        locale={locale}
        registration={opened.registration}
        ticketHref={`${ticketPath(locale, code)}?view=ticket`}
      />
    )
  }
  const { location, owner, registration, waiver, wallet } = opened
  const { site } = await pravahaOf(config)
  return (
    <Ticket
      {...{ code, currency, locale, location, registration, waiver, wallet }}
      country={site.country}
      changeHref={owner ? `/${locale}${REGISTRATIONS_PATH}` : undefined}
      // Whoever came with the ticket's key pays by it, before an account
      // claims the registration and after; its owner pays as the account.
      payKey={owner ? undefined : key}
      cancelKey={owner ? undefined : cancelKey}
      // Where to donate is the site's to name in the plugin's links; the
      // reservation module does not depend on the donation module.
      donateHref={localizeHref(
        site.locales.map(({ code }) => code),
        links.donate,
        locale,
      )}
    />
  )
}

/**
 * The house desk's front page: the houses whose
 * desk the reader works; one house opens straight onto its day.
 */
export async function StayCheckInPage({ config, params }: ViewArgs) {
  const locale = await localeIn(config, (await params).locale)
  const req = await checkInRequest(config, locale)
  const houses = await asCheckInPage(housesOf(req), {
    here: stayCheckInPath(locale),
    req,
  })
  if (houses.length === 1) redirect(houseDayPath(locale, houses[0]!.id))
  return (
    <StayCheckInHome
      houses={houses.map(({ id, name }) => ({ id, name }))}
      locale={locale}
    />
  )
}

/**
 * One house's day at its desk: `?day=YYYY-MM-DD`,
 * else today on the house's clock.
 */
export async function HouseDayPage({
  config,
  params,
  searchParams,
}: ViewArgs<{ house: string; locale: string }>) {
  const { house, locale: raw } = await params
  const day = searchParam((await searchParams)?.day) ?? undefined
  const locale = await localeIn(config, raw)
  const req = await checkInRequest(config, locale)
  const shown = await asCheckInPage(houseDay({ day, houseId: house, req }), {
    here: houseDayPath(locale, house),
    req,
  })
  return (
    <HouseDayView
      day={shown}
      checkInHref={stayCheckInPath(locale)}
      locale={locale}
      today={dayInZone(new Date(), shown.house.timeZone)}
    />
  )
}

/**
 * One stay's sheet at its house's desk. A stay at
 * another house than the path names is a 404, as one the reader does not
 * work the desk of is.
 */
export async function HouseStayPage({
  config,
  params,
}: ViewArgs<{ house: string; locale: string; stay: string }>) {
  const { house, locale: raw, stay: stayId } = await params
  const locale = await localeIn(config, raw)
  const req = await checkInRequest(config, locale)
  const stay = await asCheckInPage(houseStay(req, stayId), {
    here: houseStayPath(locale, house, stayId),
    req,
  })
  if (stay.house.id !== house) notFound()
  return (
    <HouseStaySheet
      dayHref={houseDayPath(locale, house)}
      giftsRecorded={Boolean(giftRecorderOf(req.payload))}
      locale={locale}
      stay={stay}
    />
  )
}
