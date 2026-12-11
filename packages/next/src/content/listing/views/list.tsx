import { CMSLink } from '../../link'
import type { ListingViewProps } from '../item'
import { ListingDate } from '../listing-date'

/** Titles down the page, with a date where the item has one; any count. */
export function ListView({ country, items, locale }: ListingViewProps) {
  return (
    <ul className="flex flex-col divide-y">
      {items.map((item) => (
        <li
          className="flex flex-col gap-1 py-3 sm:flex-row sm:items-baseline sm:justify-between sm:gap-6"
          key={`${item.collection}:${item.id}`}
        >
          {item.href ? (
            <CMSLink appearance="inline" url={item.href}>
              {item.title}
            </CMSLink>
          ) : (
            <span>{item.title}</span>
          )}
          {item.date && (
            <ListingDate
              country={country}
              className="shrink-0 text-sm text-muted-foreground"
              date={item.date}
              dated={item.dated}
              locale={locale}
              timeZone={item.schedule ? item.timeZone : undefined}
            />
          )}
        </li>
      ))}
    </ul>
  )
}
