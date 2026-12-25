'use client'

import { useMemo, useState } from 'react'
import { format } from 'date-fns'
import { useTranslations } from 'next-intl'

import { Calendar } from '@pravahaone/ui/components/ui/calendar'

import { CMSLink } from '../../link'
import { useFormattingLocale, useSiteFormatter } from '../../use-site-formatter'
import type { ListingViewProps } from '../listing-view-props'
import { NoUpcomingEvents } from '../no-upcoming-events'
import { groupByDay, formatDay } from '../schedule'
import { ScheduleTimes } from '../schedule-times'
import { SubscribeMenu } from '../subscribe-menu'

/**
 * Returns a day as the browser's local noon: the grid works in local dates,
 * so the day clicked is the day picked whatever the zone.
 */
const toDate = (day: string): Date => new Date(`${day}T12:00:00`)

/**
 * The calendar as a month grid: the days with something on are marked, and
 * the chosen day's items are listed beneath; the grid is hidden on a phone,
 * which is shown the agenda alone. A client component, since a chosen day is
 * state; the items were read on the server.
 */
export function MonthView({
  calendarLinks,
  calendars,
  items,
}: ListingViewProps) {
  const t = useTranslations('content.listing')
  const formatter = useSiteFormatter()
  const days = useMemo(() => groupByDay(items), [items])
  const busy = useMemo(() => days.map(({ day }) => toDate(day)), [days])
  const [chosen, setChosen] = useState<string | undefined>(days[0]?.day)
  const chosenItems = days.find(({ day }) => day === chosen)?.items ?? []
  const locale = useFormattingLocale()
  // The grid's dates are the browser's local ones (`toDate`), so its caption
  // and weekdays are written on the browser's clock.
  const formatters = useMemo(
    () => ({
      formatCaption: (date: Date) =>
        new Intl.DateTimeFormat(locale, {
          month: 'long',
          year: 'numeric',
        }).format(date),
      formatWeekdayName: (date: Date) =>
        new Intl.DateTimeFormat(locale, { weekday: 'short' }).format(date),
    }),
    [locale],
  )

  if (items.length === 0) {
    return (
      <div>
        <NoUpcomingEvents />
        {calendarLinks && (
          <SubscribeMenu calendars={calendars} links={calendarLinks} />
        )}
      </div>
    )
  }

  return (
    <div>
      <div className="hidden gap-8 md:grid md:grid-cols-[auto_minmax(0,1fr)]">
        <Calendar
          defaultMonth={busy[0]}
          formatters={formatters}
          mode="single"
          modifiers={{ busy }}
          modifiersClassNames={{
            busy: 'font-semibold underline decoration-2 underline-offset-4',
          }}
          onSelect={(date) =>
            setChosen(date ? format(date, 'yyyy-MM-dd') : undefined)
          }
          selected={chosen ? toDate(chosen) : undefined}
        />
        <div>
          {chosen ? (
            <>
              <h3 className="text-sm font-medium text-muted-foreground">
                <time dateTime={chosen}>{formatDay(chosen, formatter)}</time>
              </h3>
              {chosenItems.length > 0 ? (
                <ul className="mt-2 flex flex-col divide-y">
                  {chosenItems.map((item) => (
                    <li
                      className="flex flex-col gap-1 py-2"
                      key={`${item.collection}:${item.id}`}
                    >
                      {item.href ? (
                        <CMSLink appearance="inline" url={item.href}>
                          {item.title}
                        </CMSLink>
                      ) : (
                        <span>{item.title}</span>
                      )}
                      {item.schedule && (
                        <span className="text-sm text-muted-foreground">
                          <ScheduleTimes
                            allDay={t('allDay')}
                            format={formatter}
                            item={item}
                          />
                        </span>
                      )}
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="mt-2 text-sm text-muted-foreground">
                  {t('nothingThatDay')}
                </p>
              )}
            </>
          ) : null}
        </div>
      </div>
      {/* The agenda for a phone, and for anyone without the grid. */}
      <ol className="flex flex-col gap-6 md:hidden">
        {days.map(({ day, items }) => (
          <li key={day}>
            <h3 className="text-sm font-medium text-muted-foreground">
              <time dateTime={day}>{formatDay(day, formatter)}</time>
            </h3>
            <ul className="mt-2 flex flex-col divide-y">
              {items.map((item) => (
                <li
                  className="flex flex-col gap-1 py-2"
                  key={`${item.collection}:${item.id}`}
                >
                  {item.href ? (
                    <CMSLink appearance="inline" url={item.href}>
                      {item.title}
                    </CMSLink>
                  ) : (
                    <span>{item.title}</span>
                  )}
                  {item.schedule && (
                    <span className="text-sm text-muted-foreground">
                      <ScheduleTimes
                        allDay={t('allDay')}
                        format={formatter}
                        item={item}
                      />
                    </span>
                  )}
                </li>
              ))}
            </ul>
          </li>
        ))}
      </ol>
      {calendarLinks && (
        <SubscribeMenu calendars={calendars} links={calendarLinks} />
      )}
    </div>
  )
}
