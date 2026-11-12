import { getTranslations } from 'next-intl/server'

import { CMSLink } from '../../link'
import type { ListingViewProps } from '../item'
import { byDay, formatDay, formatTime } from '../schedule'

/**
 * The calendar as an agenda: what is coming, day by day, each item with its
 * times, its link and where it is; the only view a phone is shown, and the
 * default. Beneath, where the collection has one, the calendar to subscribe
 * to. Needs a schedule: the block offers it only to collections that have one.
 */
export async function AgendaView({
  items,
  locale,
  subscribe,
}: ListingViewProps) {
  const t = await getTranslations({ locale, namespace: 'content.listing' })
  return (
    <div>
      <ol className="flex flex-col gap-6">
        {byDay(items).map(({ day, items }) => (
          <li key={day}>
            <h3 className="text-sm font-medium text-muted-foreground">
              <time dateTime={day}>{formatDay(day, locale)}</time>
            </h3>
            <ul className="mt-2 flex flex-col divide-y">
              {items.map((item) => (
                <li
                  className="flex flex-col gap-1 py-2 sm:flex-row sm:items-baseline sm:gap-6"
                  key={`${item.collection}:${item.id}`}
                >
                  {item.schedule && (
                    <span className="w-32 shrink-0 text-sm text-muted-foreground tabular-nums">
                      <time dateTime={item.schedule.start}>
                        {formatTime(item.schedule.start, locale, item.timeZone)}
                      </time>
                      {item.schedule.end && (
                        <>
                          {' – '}
                          <time dateTime={item.schedule.end}>
                            {formatTime(
                              item.schedule.end,
                              locale,
                              item.timeZone,
                            )}
                          </time>
                        </>
                      )}
                    </span>
                  )}
                  {item.href ? (
                    <CMSLink appearance="inline" url={item.href}>
                      {item.title}
                    </CMSLink>
                  ) : (
                    <span>{item.title}</span>
                  )}
                  {item.location && (
                    <span className="text-sm text-muted-foreground">
                      {item.location}
                    </span>
                  )}
                </li>
              ))}
            </ul>
          </li>
        ))}
      </ol>
      {subscribe && (
        <p className="mt-6">
          <a
            className="text-sm text-muted-foreground underline"
            href={subscribe}
          >
            {t('subscribe')}
          </a>
        </p>
      )}
    </div>
  )
}
