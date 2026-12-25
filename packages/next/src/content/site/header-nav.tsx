'use client'

import { useState, type ReactNode } from 'react'
import { useTranslations } from 'next-intl'

import type { Header as HeaderType } from '@pravahaone/payload-content/types'

import { CommandPalette } from '../command-palette'
import { CMSLink } from '../link'
import { MegaMenu } from './mega-menu'
import { MobileNav } from './mobile-nav'
import type { PanelLayoutComponent } from './panel-layouts'

/**
 * The navigation bar: sections, then the utilities in a fixed order (search,
 * preferences, store, the CTAs, account), so the account control holds one
 * place on every page. Bar and drawer are both in the DOM and CSS picks one
 * at `xl`, since a width check in JavaScript cannot run on the server.
 * Labels never wrap: a wrapped label changes the header's height, which
 * moves the drawer's anchor.
 */
export function HeaderNav({
  account,
  data,
  drawerUtilities,
  locale,
  panelLayouts,
  searchPrompt,
  utilities,
}: {
  /** The account control, rendered last in the bar at every width. */
  account?: ReactNode
  data: HeaderType
  /** The site's controls for the drawer's utilities row below `xl`. */
  drawerUtilities?: ReactNode
  locale: string
  /** A site's own panel layouts by preset name, over the module's own. */
  panelLayouts?: Record<string, PanelLayoutComponent>
  /** What the search palette says before anything is typed. */
  searchPrompt?: ReactNode
  /** The site's controls between search and the CTAs at `xl` and up. */
  utilities?: ReactNode
}) {
  const navItems = data?.navItems || []

  // One palette, opened by the bar's trigger and by the drawer's search row.
  const [paletteOpen, setPaletteOpen] = useState(false)
  const t = useTranslations('content.nav')

  // A CTA row without a link is a normal editing state and renders nothing.
  const ctas = (data?.ctas ?? []).filter(
    (cta) => cta.link?.url || cta.link?.reference,
  )

  return (
    <div
      // `xl:contents` puts the nav and the utilities straight into the
      // header's grid, so the nav centers against the whole bar; the wrapper
      // has no semantics to lose.
      className="flex items-center gap-1 xl:contents"
    >
      {/* Never `display: contents` on the `<nav>`: browsers drop such an
          element from the accessibility tree, and the landmark with it. */}
      <nav
        aria-label={t('main')}
        // Below `xl` the nav holds only the hamburger (`MegaMenu` is
        // `xl`-only), and `order-last` puts it after the utilities.
        className="order-last flex min-w-0 items-center xl:order-0 xl:justify-self-center"
      >
        <MegaMenu
          items={navItems}
          locale={locale}
          panelLayouts={panelLayouts}
        />
        <MobileNav
          ctas={ctas}
          items={navItems}
          locale={locale}
          onSearchClick={() => setPaletteOpen(true)}
          utilities={drawerUtilities}
        />
      </nav>

      {/* Over budget, the nav shrinks and the utilities never do, so the
          account control stays on screen. */}
      <div className="flex shrink-0 items-center gap-1 xl:justify-self-end">
        {/* The palette opens in place and links to the full-text `/search`
            page; below `xl` the drawer's search row opens this instance. */}
        <CommandPalette
          className="hidden xl:flex"
          locale={locale}
          onOpenChange={setPaletteOpen}
          open={paletteOpen}
          prompt={searchPrompt}
        />

        {/* `xl`-only; `MobileNav` renders its own in the drawer. */}
        {utilities}

        {/* Up to two, capped in the schema; `xl`-only, and never wrapping. */}
        {ctas.map((cta, index) => (
          // `data-header-cta` lets the overlay CSS style each appearance over
          // a hero; `contents` keeps the wrapper out of the box tree.
          <span
            className="contents"
            data-header-cta={
              cta.appearance === 'outline' ? 'outline' : 'default'
            }
            key={cta.id ?? index}
          >
            <CMSLink
              {...cta.link}
              appearance={cta.appearance === 'outline' ? 'outline' : 'default'}
              className="ms-1 hidden shrink-0 whitespace-nowrap xl:inline-flex"
              size="sm"
            />
          </span>
        ))}

        {account}
      </div>
    </div>
  )
}
