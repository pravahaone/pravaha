'use client'

import { useTranslations } from 'next-intl'

import type { ListingItem } from '@pravahaone/payload-content/lib'

import { formatListingDate } from '../listing/format-date'
import { useSiteFormatter } from '../use-site-formatter'
import { PanelLink } from './panel-link'

/**
 * A listing in a panel's widget slot: what is current (the next events, the
 * latest issues), read on the server before the header was handed over,
 * since the panel cannot query. Titles and dates only, since the widget
 * links onward rather than listing everything. Nothing where the listing
 * found nothing.
 */
export function NavListingCard({
  items,
  label,
}: {
  items: readonly ListingItem[]
  /** The listed collection's label, a message key; none for a selection. */
  label?: null | string
  locale: string
}) {
  const t = useTranslations()
  const format = useSiteFormatter()
  if (items.length === 0) return null
  const heading = label ? t(label as never) : undefined
  return (
    <aside
      aria-label={heading ?? undefined}
      className="w-full min-w-0 rounded-lg border border-border bg-card p-4"
    >
      {heading ? (
        <p className="mb-2 text-xs font-semibold tracking-wide text-muted-foreground uppercase">
          {heading}
        </p>
      ) : null}
      <ul className="space-y-2">
        {items.map((item) => (
          <li className="min-w-0" key={`${item.collection}:${item.id}`}>
            {item.href ? (
              <PanelLink
                appearance="inline"
                className="-m-2 block text-sm font-medium"
                url={item.href}
              >
                {item.title}
              </PanelLink>
            ) : (
              <span className="block text-sm font-medium">{item.title}</span>
            )}
            {/*
              The date is worded by the language data of whatever renders it,
              and the server's and a browser's need not agree on an
              abbreviation (Node's ICU and Chromium's spell Hindi's October
              differently). The server's wording stands rather than a
              mismatch discarding the page's hydration.
            */}
            {item.date ? (
              <time
                className="block text-xs text-muted-foreground"
                dateTime={item.date}
                suppressHydrationWarning
              >
                {formatListingDate(
                  item.date,
                  format,
                  item.dated,
                  item.timezone,
                )}
              </time>
            ) : null}
          </li>
        ))}
      </ul>
    </aside>
  )
}
