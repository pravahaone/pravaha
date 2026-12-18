import { ArrowRight } from 'lucide-react'

import type { ListingItem } from '@pravahaone/payload-content/lib'
import type {
  Header as HeaderType,
  NavPromoBlock,
} from '@pravahaone/payload-content/types'

import { NavListingCard } from './nav-listing-card'
import { NavPromoCard } from './nav-promo-card'
import {
  DEFAULT_PANEL_LAYOUTS,
  DescribedLayout,
  type PanelGroups,
  type PanelLayoutComponent,
} from './panel-layouts'
import { PanelLink } from './panel-link'

type Panel = NonNullable<NonNullable<HeaderType['navItems']>[number]['panel']>

/**
 * A widget as the header hands it over: the promo card's block, or a
 * listing with its items read on the server.
 */
type Widget = {
  blockType: string
  items?: ListingItem[]
  label?: null | string
}

/**
 * The dropdown panel's content: an intro, the columns laid out by the
 * panel's preset, an optional call to action, and an optional widget (a
 * promo card, or a listing drawn from the items the server read). A preset
 * nothing draws falls back to the described layout.
 *
 * Placement and the `hidden` attribute belong to `NavigationMenu.Positioner`
 * in `MegaMenu`. The width is set here, capped by `--available-width`, the
 * space the Positioner reports inside `MegaMenu`'s `collisionBoundary`.
 */
export function NavPanel({
  cta,
  groups,
  heading,
  intro,
  layout,
  layouts = {},
  locale,
  widget,
}: {
  cta?: Panel['cta']
  groups: PanelGroups
  heading?: null | string
  intro?: null | string
  /** The preset's name; the described layout where none is said. */
  layout?: null | string | undefined
  /** A site's own layouts by preset name, over the module's own. */
  layouts?: Record<string, PanelLayoutComponent>
  locale: string
  widget?: Panel['widget']
}) {
  const first = widget?.[0] as unknown as Widget | undefined
  const widgetNode =
    first?.blockType === 'navPromo' ? (
      <NavPromoCard promo={first as unknown as NavPromoBlock} />
    ) : first?.blockType === 'listing' &&
      first.items &&
      first.items.length > 0 ? (
      <NavListingCard items={first.items} label={first.label} locale={locale} />
    ) : null
  const Layout: PanelLayoutComponent =
    (layout ? (layouts[layout] ?? DEFAULT_PANEL_LAYOUTS[layout]) : undefined) ??
    DescribedLayout
  const columns = Math.min(groups.length, 4)

  const hasCta = Boolean(cta?.link?.url || cta?.link?.reference)

  /*
    Width tiers, driven by how much there is to lay out. A widget counts as
    an extra column because it sits beside them in the grid; four columns
    plus a 16rem card do not fit in 56rem. Tiles take a wide panel whatever
    their count: each tile wants room for a picture.
  */
  const tracks =
    layout === 'tiles'
      ? 3 + (widgetNode ? 1 : 0)
      : columns + (widgetNode ? 1 : 0)

  const maxWidth =
    tracks >= 5
      ? '72rem'
      : tracks >= 3
        ? '56rem'
        : tracks === 2
          ? '40rem'
          : '24rem'

  return (
    <div
      className="rounded-lg p-6"
      style={{
        /*
          `min()`, not a plain width: `--available-width` shrinks the panel on
          a narrow `xl`-range viewport instead of overflowing it.
        */
        width: `min(${maxWidth}, var(--available-width, 100%))`,
      }}
    >
      {heading || intro ? (
        <div className="mb-5 max-w-prose">
          {heading ? (
            <p className="text-base font-semibold">{heading}</p>
          ) : null}
          {intro ? (
            <p className="mt-1 text-sm text-muted-foreground">{intro}</p>
          ) : null}
        </div>
      ) : null}

      <Layout groups={groups} widget={widgetNode} />

      {hasCta ? (
        <div className="mt-5 border-t border-border pt-4">
          <PanelLink
            appearance="inline"
            newTab={cta?.link?.newTab}
            reference={cta?.link?.reference}
            type={cta?.link?.type}
            url={cta?.link?.url}
            className="-m-2 inline-flex items-center gap-1.5 text-sm font-medium"
          >
            {cta?.link?.label}
            {/*
              `rtl:rotate-180`: the arrow points along the reading direction,
              so under an RTL locale it must point the other way. Logical
              padding mirrors the box; nothing mirrors the glyph inside it.
              Enforced by `pnpm check:rtl`.
            */}
            <ArrowRight aria-hidden className="size-4 rtl:rotate-180" />
          </PanelLink>
        </div>
      ) : null}
    </div>
  )
}
