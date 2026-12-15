'use client'

import { useState } from 'react'
import Link from 'next/link'
import { useTranslations } from 'next-intl'

import { buildDateTimeFormatOptions } from '@pravahaone/core/lib'
import { useFormattingLocale, useSiteFormatter } from '@pravahaone/next/content'
import { formatAmount } from '@pravahaone/payload-payment/lib'
import {
  buildHouseDayPath,
  buildHouseStayPath,
  type HouseDay,
  type HouseStayRow,
} from '@pravahaone/payload-reservation/lib'
import { PageHeader } from '@pravahaone/ui/components/layout/page-header'
import { Section } from '@pravahaone/ui/components/layout/section'
import { Badge } from '@pravahaone/ui/components/ui/badge'
import { buttonVariants } from '@pravahaone/ui/components/ui/button'

/** Returns the day `by` days before or after a `YYYY-MM-DD` day. */
const shiftDay = (day: string, by: number): string => {
  const [year, month, date] = day.split('-').map(Number)
  return new Date(Date.UTC(year!, month! - 1, date! + by))
    .toISOString()
    .slice(0, 10)
}

const SECTIONS = ['arriving', 'leaving', 'staying'] as const

export type HouseDayViewProps = {
  day: HouseDay
  /** Where the house desk's front page is. */
  checkInHref: string
  locale: string
  /** Today on the house's clock. */
  today: string
}

/**
 * One house's day at its desk, laid out for a phone: who is arriving, who is
 * in and leaving, and who is in and staying on, each opening the stay's
 * sheet, with a name search over the three and links to the days either
 * side. The lists come from the server, on the house's clock.
 */
export function HouseDayView({
  day,
  checkInHref,
  locale,
  today,
}: HouseDayViewProps) {
  const t = useTranslations('reservation.stayCheckIn')
  const tt = useTranslations('reservation.ticket')
  const format = useSiteFormatter()
  const formatAs = useFormattingLocale()
  const [query, setQuery] = useState('')
  const zone = day.house.timezone
  const dateLabel = (iso: string) =>
    format.dateTime(
      new Date(iso),
      buildDateTimeFormatOptions({ dateStyle: 'medium' }, zone),
    )
  // The day itself, read at noon so no zone moves it to another date.
  const dayLabel = format.dateTime(
    new Date(`${day.day}T12:00:00.000Z`),
    buildDateTimeFormatOptions(
      {
        dateStyle: 'full',
      },
      'UTC',
    ),
  )
  const wanted = query.trim().toLocaleLowerCase(locale)
  const matches = (row: HouseStayRow) =>
    !wanted ||
    [row.name, ...row.party].some((name) =>
      name.toLocaleLowerCase(locale).includes(wanted),
    )

  return (
    // A desk page: the site's notices, footer and toasts are hidden on it.
    <article className="flex flex-col gap-6" data-quiet-chrome>
      <PageHeader lede={dayLabel} title={day.house.name} />
      <Section as="div" flush="top">
        <nav aria-label={t('days')} className="flex flex-wrap gap-2">
          <Link
            className={buttonVariants({ size: 'sm', variant: 'outline' })}
            href={buildHouseDayPath(
              locale,
              day.house.id,
              shiftDay(day.day, -1),
            )}
          >
            {t('previousDay')}
          </Link>
          {day.day !== today ? (
            <Link
              className={buttonVariants({ size: 'sm', variant: 'outline' })}
              href={buildHouseDayPath(locale, day.house.id)}
            >
              {t('today')}
            </Link>
          ) : null}
          <Link
            className={buttonVariants({ size: 'sm', variant: 'outline' })}
            href={buildHouseDayPath(locale, day.house.id, shiftDay(day.day, 1))}
          >
            {t('nextDay')}
          </Link>
          <Link
            className={buttonVariants({ size: 'sm', variant: 'ghost' })}
            href={checkInHref}
          >
            {t('allHouses')}
          </Link>
        </nav>
        <label className="mt-4 flex flex-col gap-1 text-sm">
          <span>{t('search')}</span>
          <input
            className="rounded-md border px-3 py-2"
            onChange={(event) => setQuery(event.target.value)}
            type="search"
            value={query}
          />
        </label>
      </Section>
      {SECTIONS.map((section) => {
        const rows = day[section].filter(matches)
        return (
          <Section as="section" key={section}>
            <h2 className="mb-3 text-base font-semibold">
              {t(`sections.${section}`, { count: day[section].length })}
            </h2>
            {rows.length === 0 ? (
              <p className="text-sm text-muted-foreground">
                {wanted ? t('noMatch') : t('nobody')}
              </p>
            ) : (
              <ul className="flex flex-col divide-y text-sm">
                {rows.map((row) => (
                  <li className="py-2" key={row.id}>
                    <Link
                      className="flex flex-col gap-1"
                      href={buildHouseStayPath(locale, day.house.id, row.id)}
                    >
                      <span className="font-medium underline">
                        {row.name}
                        {row.party.length > 0
                          ? ` ${t('partyMore', { count: row.party.length })}`
                          : ''}
                      </span>
                      <span className="text-muted-foreground">
                        {row.room ?? t('noRoom')} · {dateLabel(row.arrival)} –{' '}
                        {dateLabel(row.departure)}
                      </span>
                      <span className="flex flex-wrap gap-1">
                        {row.status === 'pending' ? (
                          <Badge variant="secondary">{t('pending')}</Badge>
                        ) : null}
                        {row.paymentStatus === 'processing' ? (
                          <Badge variant="outline">
                            {tt('payment_processing')}
                          </Badge>
                        ) : null}
                        {row.owing > 0 ? (
                          <Badge variant="outline">
                            {t('owing', {
                              amount: formatAmount(
                                row.owing,
                                row.currency,
                                formatAs,
                              ),
                            })}
                          </Badge>
                        ) : null}
                      </span>
                    </Link>
                  </li>
                ))}
              </ul>
            )}
          </Section>
        )
      })}
    </article>
  )
}
