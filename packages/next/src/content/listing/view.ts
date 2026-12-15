import type { ComponentType } from 'react'

import type { RendererRegistry } from '../renderers'
import type { ListingViewProps } from './listing-view-props'

/** How a view's renderer is drawn; a server component may be async. */
export type ListingViewComponent = ComponentType<ListingViewProps>

/**
 * Returns the component for a renderer: the one the site's registry names
 * under the view and variant, else the module's own for that name
 * (`view:variant` in `defaults`), else the registry's `default` for the
 * view, else the view's own. An unknown value renders as the view's default.
 */
export const resolveListingView = (
  registry: RendererRegistry,
  defaults: Record<string, ListingViewComponent>,
  view: string,
  variant: null | string | undefined,
): ListingViewComponent | undefined => {
  const named = registry.listingViews[view]
  return (
    (variant ? named?.[variant] : undefined) ??
    (variant ? defaults[`${view}:${variant}`] : undefined) ??
    named?.default ??
    defaults[view]
  )
}
