import Link from 'next/link'
import { getTranslations } from 'next-intl/server'

import {
  groupHits,
  type QuickSearchHit,
  type SearchView,
} from '@pravahaone/payload-content/lib'

/**
 * The `/[locale]/search` results list: the hits grouped by kind, as titles
 * or title-and-description cards, never as post cards.
 */
export async function SearchResults({
  elsewhere,
  hits,
  locale,
  query,
  view,
}: {
  /**
   * What the same search finds in the default language, when this one is in
   * another: counted and linked beneath the results, never mixed in, since a
   * search answers in the language it is asked in.
   */
  elsewhere?: { count: number; href: string; language: string }
  hits: QuickSearchHit[]
  /** The page's locale; group headings and the empty state are messages. */
  locale: string
  /**
   * The query that produced `hits`, to tell nothing asked from nothing found.
   */
  query?: string
  /**
   * `list` (the default) or `cards`, from `SEARCH_CONFIG.view`; a card without
   * `meta.description` shows its title alone.
   */
  view: SearchView
}) {
  // An empty query renders nothing, not the failure of a search that never ran.
  if (!query || query.trim().length === 0) {
    return null
  }

  const t = await getTranslations({ locale })

  const more = elsewhere ? (
    <p className="text-muted-foreground" data-search-elsewhere="">
      {t('content.search.elsewhere', {
        count: elsewhere.count,
        language: elsewhere.language,
      })}{' '}
      <Link className="text-foreground underline" href={elsewhere.href}>
        {t('content.search.searchIn', { language: elsewhere.language })}
      </Link>
    </p>
  ) : null

  if (hits.length === 0) {
    return (
      <div className="flex flex-col gap-2">
        <p className="text-muted-foreground">{t('content.search.noResults')}</p>
        {more}
      </div>
    )
  }

  // In the order and under the labels the palette shares.
  const groups = groupHits(hits)

  return (
    // Results are lists, so a screen reader announces how many there are.
    // `data-testid` is the e2e suite's hook; a looser locator catches nav
    // links.
    <div
      className="flex flex-col gap-section-tight"
      data-testid="search-results"
    >
      {groups.map(({ items, label }) => (
        <section key={label}>
          <h2 className="mb-3 text-sm font-medium text-muted-foreground">
            {t(label as Parameters<typeof t>[0])}
          </h2>

          {view === 'cards' ? (
            <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {items.map((hit) => (
                <li key={hit.href}>
                  <Link
                    className="flex h-full flex-col gap-2 rounded-lg border border-border bg-card p-4 hover:border-foreground/25 focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
                    href={hit.href}
                  >
                    <span className="font-medium text-foreground">
                      {hit.title}
                    </span>
                    {hit.description ? (
                      <span className="line-clamp-3 text-sm text-muted-foreground">
                        {hit.description}
                      </span>
                    ) : null}
                  </Link>
                </li>
              ))}
            </ul>
          ) : (
            <ul className="flex flex-col">
              {items.map((hit) => (
                <li
                  className="border-b border-border last:border-b-0"
                  key={hit.href}
                >
                  <Link
                    className="block py-3 text-foreground hover:text-primary focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
                    href={hit.href}
                  >
                    {hit.title}
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </section>
      ))}
      {more}
    </div>
  )
}
