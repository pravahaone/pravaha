import Link from 'next/link'
import { getNow, getTimeZone, getTranslations } from 'next-intl/server'

import {
  getFormattingLocale,
  getId,
  buildDateTimeFormatOptions,
} from '@pravahaone/core/lib'
import {
  formatListingDate,
  getSiteFormatter,
  Media,
  RichText,
} from '@pravahaone/next/content'
import { buildLocationPath } from '@pravahaone/payload-location'
import { getLocationTimezone } from '@pravahaone/payload-location/lib'
import { formatAmount } from '@pravahaone/payload-payment/lib'
import { shouldAskPartyNames } from '@pravahaone/payload-reservation/api'
import {
  buildEventCalendarPath,
  getEventVenue,
  isWithinRegistrationWindow,
  REGISTRATIONS_PATH,
} from '@pravahaone/payload-reservation/lib'
import type { Event, EventPost } from '@pravahaone/payload-reservation/types'
import { PageHeader } from '@pravahaone/ui/components/layout/page-header'
import { Section } from '@pravahaone/ui/components/layout/section'

import { EventRegistration } from './event-registration'
import { formatSessionSpan } from './format-session-time'
import { ClosedRegistration } from './member-registration'

/** The `reservation.event` translator, handed to the helper below. */
type Translate = Awaited<
  ReturnType<typeof getTranslations<'reservation.event'>>
>

/**
 * The price's unit as the messages select on it; each sentence is whole per
 * unit.
 */
const UNIT_KEYS: Record<string, string> = {
  'per-party': 'party',
  'per-party-per-session': 'partySession',
  'per-person': 'person',
  'per-person-per-session': 'personSession',
}

/**
 * Returns an event's price as its page words it, or nothing for a free event.
 * `currency` is the plugin's (`getReservationOptions(payload).currency`), for
 * a price that names none, `locale` the one amounts are written in
 * (`getFormattingLocale`), and `t` the `reservation.event` translator.
 */
export const formatEventPrice = (
  event: Pick<Event, 'pricing'>,
  currency: string,
  locale: string,
  t: Translate,
): null | string => {
  const pricing = event.pricing
  const priceCurrency = pricing?.currency ?? currency
  const unit = UNIT_KEYS[pricing?.unit ?? 'per-person'] ?? 'other'
  switch (pricing?.mode) {
    case 'fixed':
      return t('price.fixed', {
        amount: formatAmount(pricing.amount ?? 0, priceCurrency, locale),
        unit,
      })
    case 'sliding':
      return t('price.sliding', {
        // A sliding scale with no top is worded as a floor alone.
        maximum:
          typeof pricing.maximum === 'number'
            ? formatAmount(pricing.maximum, priceCurrency, locale)
            : 'none',
        minimum: formatAmount(pricing.minimum ?? 0, priceCurrency, locale),
        unit,
      })
    case 'suggested':
      return pricing.amount
        ? t('price.suggested', {
            amount: formatAmount(pricing.amount, priceCurrency, locale),
            unit,
          })
        : t('price.chosen')
    default:
      return null
  }
}

/**
 * An event's page: the title with its location, the hero image, the
 * description, the sessions with how many places each still has, and the
 * way to register: the account page with this event preselected for a
 * member, a form here for a visitor (`EventRegistration`).
 * `seatsLeft` is the caller's count per session id, since the page is
 * rendered on request.
 */
export async function EventDetail({
  albums = [],
  country,
  currency,
  event,
  genders,
  locale,
  ageOfMajority = 0,
  posts = [],
  seatsLeft,
}: {
  /**
   * The albums of the event's photos everyone may see, newest first; none
   * draws nothing.
   */
  albums?: readonly EventPost[]
  /**
   * The site's country (`getSiteCountry`), which dates and amounts are
   * written in with the page's language.
   */
  country?: string
  /**
   * The plugin's currency (`getReservationOptions(payload).currency`), for
   * money that names none.
   */
  currency: string
  event: Event
  /** The site's genders in the page's language, asked where a bed is. */
  genders: readonly { label: string; value: string }[]
  locale: string
  /** The age an adult starts at, for a visitor's party; 0 draws no line. */
  ageOfMajority?: number
  /**
   * The published posts that name the event, newest first; none draws
   * nothing.
   */
  posts?: readonly EventPost[]
  seatsLeft: ReadonlyMap<string, number>
}) {
  const t = await getTranslations({ locale, namespace: 'reservation.event' })
  const format = await getSiteFormatter(locale, country)
  // The request's clock, read once: registration is open while a session
  // has yet to end.
  const now = (await getNow({ locale })).getTime()
  const heroImage =
    event.heroImage && typeof event.heroImage === 'object'
      ? event.heroImage
      : null
  const location =
    event.location && typeof event.location === 'object' ? event.location : null
  // On the venue's clock, wherever the page is rendered; the site's (the
  // request's, `i18n/request.ts`) where the venue is not in hand.
  const siteZone = await getTimeZone({ locale })
  const timeZone = getLocationTimezone(location) ?? siteZone
  const sessions = event.sessions ?? []
  const ahead = sessions.some(
    (session) => new Date(session.endTime).getTime() > now,
  )
  const open =
    !event.cancelled && isWithinRegistrationWindow(event, now) && ahead
  // Registration that opens later, while a session is still ahead.
  const opensAt =
    !open &&
    !event.cancelled &&
    ahead &&
    event.registrationOpen !== false &&
    event.registrationOpensAt &&
    Date.parse(event.registrationOpensAt) > now
      ? new Date(event.registrationOpensAt)
      : null
  // Whether the event counts seats at all: one that never does takes no
  // registrations, so its page does not call it closed.
  const countsSeats = sessions.some(
    (session) => typeof session.capacity === 'number',
  )
  // What a site says of such an event while it is still to come: its own
  // message, `reservation.event.noRegistration`. The module ships none.
  const ownLine = 'noRegistration' as Parameters<typeof t.has>[0]
  const noRegistration =
    !countsSeats && ahead && t.has(ownLine) ? t(ownLine) : null
  const closedLine = countsSeats ? t('closed') : noRegistration
  const closed = closedLine ? (
    <span className="text-sm text-muted-foreground">{closedLine}</span>
  ) : null
  const registrationsHref = `/${locale}${REGISTRATIONS_PATH}`
  const accountHref = `${registrationsHref}?event=${encodeURIComponent(String(event.id))}`
  const price = formatEventPrice(
    event,
    currency,
    getFormattingLocale(locale, country),
    t,
  )
  // Where it is held, and the location that organizes it where the venue
  // is elsewhere.
  const { heldAt, organizer } = getEventVenue(event)
  // A bed is a room at the location, wherever the event is held.
  const venue = location?.name ?? event.venue ?? t('venue')

  return (
    <article>
      <PageHeader
        lede={
          organizer ? (
            <>
              {heldAt} ·{' '}
              {t.rich('organizedBy', {
                link: (chunks) =>
                  organizer.slug ? (
                    <Link href={buildLocationPath(locale, organizer.slug)}>
                      {chunks}
                    </Link>
                  ) : (
                    chunks
                  ),
                name: organizer.name,
              })}
            </>
          ) : location?.slug ? (
            <Link href={buildLocationPath(locale, location.slug)}>
              {location.name}
            </Link>
          ) : (
            heldAt
          )
        }
        title={event.title}
      />

      {heroImage && (
        <Section as="div" flush="top">
          {/* `Event` is the plugin's fallback type in an app with `stays`
              off, so `heroImage` needs the cast; the document holds the
              site's media. */}
          <Media resource={heroImage as never} />
        </Section>
      )}

      <Section as="div" flush={heroImage ? undefined : 'top'}>
        <h2 className="text-sm font-medium">
          {sessions.length > 1 ? t('sessions') : t('when')}
        </h2>
        <ul className="mt-2 flex flex-col gap-2 text-sm">
          {sessions.map((session) => {
            const left = seatsLeft.get(session.id ?? '')
            return (
              <li
                className="flex flex-wrap items-baseline gap-2"
                key={session.id}
              >
                <span>
                  {session.label ? `${session.label}: ` : ''}
                  {formatSessionSpan(session, format, timeZone, 'full')}
                  {session.place ? ` · ${session.place}` : ''}
                </span>
                {left !== undefined && (
                  <span className="text-muted-foreground">
                    {left > 0 ? t('placesLeft', { count: left }) : t('full')}
                  </span>
                )}
              </li>
            )
          })}
        </ul>
        {event.attendance === 'whole-event' && sessions.length > 1 && (
          <p className="mt-2 text-sm text-muted-foreground">
            {t('wholeEvent')}
          </p>
        )}
        {event.attendance === 'one-session' && sessions.length > 1 && (
          <p className="mt-2 text-sm text-muted-foreground">
            {t('oneSession')}
          </p>
        )}
        {price && <p className="mt-2 text-sm text-muted-foreground">{price}</p>}
        {open && event.lodging?.offer === 'optional' && (
          <p className="mt-2 text-sm text-muted-foreground">
            {t('bedOptional', { venue })}
          </p>
        )}
        {event.lodging?.offer === 'required' && (
          <p className="mt-2 text-sm text-muted-foreground">
            {t('stayRequired', { venue })}
          </p>
        )}
        {ahead && (
          <p className="mt-2">
            {/* One event's calendar file: the same rendering a subscription
                gets. */}
            <a
              className="text-sm text-muted-foreground underline"
              href={buildEventCalendarPath(locale, event.slug)}
            >
              {t('addToCalendar')}
            </a>
          </p>
        )}
        <div className="mt-6">
          {event.cancelled ? (
            <span className="text-sm text-muted-foreground">
              {t('cancelled')}
            </span>
          ) : open ? (
            <EventRegistration
              accountHref={accountHref}
              currency={currency}
              eventId={event.id}
              genders={genders}
              lodging={{
                lastNight: event.lodging?.lastNight,
                nights: event.lodging?.nights,
                offer: event.lodging?.offer ?? 'none',
                pricing: event.lodging?.pricing,
                stayType: getId(event.lodging?.stayTypes?.[0]),
              }}
              ageOfMajority={ageOfMajority}
              names={shouldAskPartyNames(event)}
              pricing={event.pricing}
              sessions={sessions
                .filter(
                  (session) =>
                    event.attendance === 'whole-event' ||
                    new Date(session.endTime).getTime() > now,
                )
                .map((session) => ({
                  endTime: session.endTime,
                  id: session.id ?? '',
                  label: `${session.label ? `${session.label}: ` : ''}${formatSessionSpan(session, format, timeZone)}`,
                  startTime: session.startTime,
                }))}
              timezone={timeZone}
              waiver={
                event.askedWaiver
                  ? typeof event.askedWaiver === 'object'
                    ? {
                        slug: event.askedWaiver.slug,
                        title: event.askedWaiver.title,
                      }
                    : {}
                  : null
              }
              wholeEvent={event.attendance === 'whole-event'}
              oneSession={event.attendance === 'one-session'}
              registrationsHref={registrationsHref}
            />
          ) : opensAt ? (
            <span className="text-sm text-muted-foreground">
              {t('opensOn', {
                date: format.dateTime(
                  opensAt,
                  buildDateTimeFormatOptions(
                    { dateStyle: 'long', timeStyle: 'short' },
                    timeZone,
                  ),
                ),
              })}
            </span>
          ) : ahead ? (
            <ClosedRegistration
              accountHref={accountHref}
              eventId={event.id}
              registrationsHref={registrationsHref}
            >
              {closed}
            </ClosedRegistration>
          ) : (
            closed
          )}
        </div>
      </Section>

      {event.description && (
        <Section as="div">
          <RichText data={event.description} enableGutter={false} />
        </Section>
      )}

      {(
        [
          ['posts', posts],
          ['albums', albums],
        ] as const
      ).map(([heading, items]) =>
        items.length > 0 ? (
          <Section as="div" key={heading}>
            <h2 className="text-sm font-medium">{t(heading)}</h2>
            <ul className="mt-2 flex flex-col gap-2 text-sm">
              {items.map((item) => (
                <li
                  className="flex flex-wrap items-baseline gap-2"
                  key={item.href}
                >
                  <Link className="underline" href={item.href}>
                    {item.title}
                  </Link>
                  {item.date && (
                    <time
                      className="text-muted-foreground"
                      dateTime={item.date}
                    >
                      {/* A post's date is a moment, on the site's clock; an
                          album's is a day. */}
                      {formatListingDate(
                        item.date,
                        format,
                        {},
                        heading === 'posts' ? siteZone : undefined,
                      )}
                    </time>
                  )}
                </li>
              ))}
            </ul>
          </Section>
        ) : null,
      )}
    </article>
  )
}
