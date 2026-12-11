import Link from 'next/link'
import { getTranslations } from 'next-intl/server'

import { zoneOptions } from '@pravahaone/core/lib'
import { getSiteFormatter, type SiteFormatter } from '@pravahaone/next/content'
import {
  eventCheckInPath,
  type CheckInEvent,
} from '@pravahaone/payload-reservation/lib'
import { PageHeader } from '@pravahaone/ui/components/layout/page-header'
import { Section } from '@pravahaone/ui/components/layout/section'

import { CodeJump } from './code-jump'

/** Returns a day on the event's own clock. */
const dateLabel = (iso: string, format: SiteFormatter, timeZone: string) =>
  format.dateTime(new Date(iso), zoneOptions({ dateStyle: 'medium' }, timeZone))

/**
 * The desk's front page: the events that are on or
 * coming, each opening its desk list, and a box for a code read off a
 * phone or a printout when the camera is not the way in.
 */
export async function CheckInHome({
  country,
  events,
  locale,
}: {
  /** The site's country (`siteCountryOf`), which dates are written in with the page's language. */
  country?: string
  events: CheckInEvent[]
  locale: string
}) {
  const t = await getTranslations({ locale, namespace: 'reservation.checkIn' })
  const format = await getSiteFormatter(locale, country)
  return (
    // A desk page: the site's notices, footer and toasts are hidden on it.
    <article className="flex flex-col gap-6" data-quiet-chrome>
      <PageHeader lede={t('homeLede')} title={t('home')} />
      <Section as="div" flush="top">
        <CodeJump label={t('codeJump')} locale={locale} />
      </Section>
      <Section as="div">
        {events.length === 0 ? (
          <p className="text-sm">{t('noEvents')}</p>
        ) : (
          <ul className="flex flex-col gap-2 text-sm">
            {events.map((event) => (
              <li key={event.id}>
                <Link
                  className="font-medium underline"
                  href={eventCheckInPath(locale, event.id)}
                >
                  {event.title}
                </Link>
                {event.firstStart ? (
                  <span className="text-muted-foreground">
                    {' '}
                    · {dateLabel(event.firstStart, format, event.timeZone)}
                    {event.lastEnd &&
                    dateLabel(event.lastEnd, format, event.timeZone) !==
                      dateLabel(event.firstStart, format, event.timeZone)
                      ? ` – ${dateLabel(event.lastEnd, format, event.timeZone)}`
                      : ''}
                  </span>
                ) : null}
                <span className="text-muted-foreground">
                  {' '}
                  · {t('registrations', { count: event.registrations })}
                </span>
              </li>
            ))}
          </ul>
        )}
      </Section>
    </article>
  )
}
