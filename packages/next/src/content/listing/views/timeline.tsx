import { CMSLink } from '../../link'
import { ListingDate } from '../listing-date'
import type { ListingViewProps } from '../listing-view-props'

/**
 * Items down a line, each at its date, in the order the listing gave them;
 * any count. Needs a date: the block offers it only to collections that
 * have one.
 */
export function TimelineView({ country, items, locale }: ListingViewProps) {
  return (
    <ol className="relative ms-3 flex flex-col gap-8 border-s border-border ps-6">
      {items.map((item) => (
        <li className="relative" key={`${item.collection}:${item.id}`}>
          <span
            aria-hidden
            className="absolute inset-s-[-1.85rem] top-1.5 size-3 rounded-full bg-primary"
          />
          {item.date && (
            <ListingDate
              country={country}
              className="block text-sm text-muted-foreground"
              date={item.date}
              dated={item.dated}
              locale={locale}
              timezone={item.schedule ? item.timezone : undefined}
            />
          )}
          <h3 className="mt-1 text-lg font-medium">
            {item.href ? (
              <CMSLink appearance="inline" url={item.href}>
                {item.title}
              </CMSLink>
            ) : (
              item.title
            )}
          </h3>
          {item.location && (
            <p className="text-sm text-muted-foreground">{item.location}</p>
          )}
          {item.summary && (
            <p className="mt-1 text-muted-foreground">{item.summary}</p>
          )}
        </li>
      ))}
    </ol>
  )
}
