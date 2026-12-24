import { unstable_cache } from 'next/cache'

import type { Payload } from 'payload'

import { getSiteUrl } from '@pravahaone/core/env'
import { getSiteCountry } from '@pravahaone/core/lib'
import { LISTING_TAG } from '@pravahaone/payload-content/lib'
import {
  getListingContext,
  getListingItems,
} from '@pravahaone/payload-content/server/listing'
import type { ListingBlock as ListingBlockProps } from '@pravahaone/payload-content/types'

import { resolveListingView } from '../listing/view'
import { DEFAULT_LISTING_VIEWS } from '../listing/views/registry'
import { NO_RENDERERS, type RendererRegistry } from '../renderers'
import { RichText } from '../rich-text'

const unviewed = new Set<string>()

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
  if (items.length === 0 && !introContent) return null

  return (
    <div id={id ? `block-${id}` : undefined}>
      {introContent && (
        <div className="mb-8">
          <RichText data={introContent} enableGutter={false} />
        </div>
      )}
      {items.length > 0 && (
        // A renderer from the registry: the same component every render,
        // looked up, never created here, so nothing it holds is reset.
        // eslint-disable-next-line react-hooks/static-components
        <View
          {...context}
          country={getSiteCountry(payload)}
          items={items}
          locale={locale}
        />
      )}
    </div>
  )
}
