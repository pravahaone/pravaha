import { unstable_cache } from 'next/cache'
import { getTranslations } from 'next-intl/server'

import type { Payload, TypedLocale } from 'payload'

import { getSiteUrl } from '@pravahaone/core/env'
import { getSiteCountry } from '@pravahaone/core/lib'
import { LISTING_TAG } from '@pravahaone/payload-content/lib'
import {
  getListingContext,
  getListingItems,
} from '@pravahaone/payload-content/server/listing'
import type { ListingBlock as ListingBlockProps } from '@pravahaone/payload-content/types'

import { buildCalendarLinks } from '../listing/build-calendar-links'
import { resolveListingView } from '../listing/view'
import { DEFAULT_LISTING_VIEWS } from '../listing/views/registry'
import { NO_RENDERERS, type RendererRegistry } from '../renderers'
import { RichText } from '../rich-text'

const unviewed = new Set<string>()

/**
 * Returns the name of the feed a listing offers: the site's, and for its events
 * the name the feed's file has, with the location's where the listing is
 * narrowed to one.
 */
const getCalendarName = async (
  payload: Payload,
  { collection, filters }: Pick<ListingBlockProps, 'collection' | 'filters'>,
  locale: string,
): Promise<string> => {
  // The site's layout reads the same global under its tag, so a page with a
  // calendar is purged when the name changes.
  const { siteName } = (await payload.findGlobal({
    depth: 0,
    locale: locale as TypedLocale,
    overrideAccess: true,
    slug: 'site-identity',
  })) as { siteName?: null | string }
  const site = siteName ?? ''
  if (collection !== 'events') return site
  const t = await getTranslations({
    locale,
    namespace: 'reservation.calendar',
  })
  // The filters of the modules a site turns on are not in the block's own type.
  const chosen = (filters as { events?: { location?: unknown } } | undefined)
    ?.events?.location
  const [place] = (Array.isArray(chosen) ? chosen : [chosen]) as (
    | { name?: null | string }
    | null
    | undefined
  )[]
  return place?.name
    ? t('nameLocation', { location: place.name, site })
    : t('name', { site })
}

/**
 * The listing block on a page: the items its query gives, cached under
 * `LISTING_TAG`, drawn by the renderer the site's registry names for its
 * view and variant, else the view's default. A view nothing draws renders
 * nothing and says so once.
 */
export async function ListingBlock({
  document,
  id,
  introContent,
  locale,
  payload,
  registry = NO_RENDERERS,
  ...query
}: ListingBlockProps & {
  /** The document the block is on, for the children of a page. */
  document?: { collection: string; id: string }
  id?: string
  locale: string
  payload: Payload
  /** The site's renderers; `RenderBlocks` hands its own down. */
  registry?: RendererRegistry
}) {
  const View = resolveListingView(
    registry,
    DEFAULT_LISTING_VIEWS,
    query.view,
    query.variant,
  )
  if (!View) {
    if (!unviewed.has(query.view)) {
      unviewed.add(query.view)
      // eslint-disable-next-line no-console -- a section has no Payload instance to log through
      console.warn(
        `[content] no renderer draws the "${query.view}" view; the listing draws nothing. Name one in defineRenderers.`,
      )
    }
    return null
  }
  // Read under the listing tag, which Next puts on the page's cache entry:
  // a listed document published, changed or withdrawn purges the page. The
  // key names the site's address, as the sitemap's does: items written for
  // one address are not read for another.
  const items = await unstable_cache(
    () => getListingItems(payload, query, { document, locale }),
    [
      'listing',
      getSiteUrl(payload),
      JSON.stringify(query),
      document?.collection ?? '',
      document?.id ?? '',
      locale,
    ],
    { revalidate: 3600, tags: [LISTING_TAG] },
  )()
  const context = getListingContext(payload, query, locale)
  const calendarLinks =
    query.view === 'calendar' && context.subscribe
      ? buildCalendarLinks(
          payload,
          context.subscribe,
          await getCalendarName(payload, query, locale),
        )
      : undefined
  // A calendar with nothing to come still offers its feed.
  const drawn = items.length > 0 || Boolean(calendarLinks)
  if (!drawn && !introContent) return null

  return (
    <div id={id ? `block-${id}` : undefined}>
      {introContent && (
        <div className="mb-8">
          <RichText data={introContent} enableGutter={false} />
        </div>
      )}
      {drawn && (
        // A renderer from the registry: the same component every render,
        // looked up, never created here, so nothing it holds is reset.
        // eslint-disable-next-line react-hooks/static-components
        <View
          {...context}
          calendarLinks={calendarLinks}
          country={getSiteCountry(payload)}
          items={items}
          locale={locale}
        />
      )}
    </div>
  )
}
