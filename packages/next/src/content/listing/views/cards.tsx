import { CardGrid } from '@pravahaone/ui/components/layout/card-grid'
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from '@pravahaone/ui/components/ui/card'

import { CMSLink } from '../../link'
import { Media } from '../../media/media'
import type { ListingViewProps } from '../item'
import { ListingDate } from '../listing-date'

/** A grid of cards: picture, title, summary, date and where; any count. */
export function CardsView({ country, items, locale }: ListingViewProps) {
  return (
    <CardGrid columns={3}>
      {items.map((item) => (
        <li key={`${item.collection}:${item.id}`}>
          <Card className="relative isolate h-full overflow-hidden pt-0">
            {item.image && (
              <CardHeader className="p-0">
                <Media
                  fromSizes={item.imageFromSizes}
                  resource={item.image}
                  size="33vw"
                />
              </CardHeader>
            )}
            <CardContent className="prose dark:prose-invert">
              <CardTitle>
                <h3 className="mt-3">
                  {item.href ? (
                    <CMSLink
                      appearance="inline"
                      className="not-prose before:absolute before:inset-0"
                      url={item.href}
                    >
                      {item.title}
                    </CMSLink>
                  ) : (
                    item.title
                  )}
                </h3>
              </CardTitle>
              {item.summary && (
                <CardDescription className="mt-2">
                  {item.summary}
                </CardDescription>
              )}
            </CardContent>
            {(item.date || item.location) && (
              <CardFooter className="flex flex-wrap gap-x-3 text-sm text-muted-foreground">
                {item.date && (
                  <ListingDate
                    country={country}
                    date={item.date}
                    dated={item.dated}
                    locale={locale}
                    timeZone={item.schedule ? item.timeZone : undefined}
                  />
                )}
                {item.location && <span>{item.location}</span>}
              </CardFooter>
            )}
          </Card>
        </li>
      ))}
    </CardGrid>
  )
}
