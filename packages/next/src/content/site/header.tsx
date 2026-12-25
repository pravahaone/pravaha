'use client'

import { useLayoutEffect, useRef, type ReactNode } from 'react'
import Link from 'next/link'

import { useHydrated } from '@pravahaone/core/react'
import type { Header } from '@pravahaone/payload-content/types'

import { HeaderNav } from './header-nav'
import { NotificationBar } from './notification-bar'
import type { PanelLayoutComponent } from './panel-layouts'

interface SiteHeaderProps {
  /** The account control, rendered last in the bar. */
  account?: ReactNode
  data: Header
  /** The site's controls for the drawer's utilities row below `xl`. */
  drawerUtilities?: ReactNode
  locale: string
  /** The site mark, wrapped in a link to the locale's home page. */
  logo: ReactNode
  /**
   * A site's own panel layouts by preset name, over the module's own: client
   * components, through which a site restyles a preset or adds one.
   */
  panelLayouts?: Record<string, PanelLayoutComponent>
  /**
   * What the search palette says before anything is typed, such as what to
   * look for; the module's own words where the site gives none.
   */
  searchPrompt?: ReactNode
  /** The site's controls between search and the CTAs at `xl` and up. */
  utilities?: ReactNode
}

/**
 * An inline script that measures the notices and the bar before the first
 * paint, as the component does once it hydrates, so that an overlay hero is
 * under the bar from the start. It follows the `<header>` in the markup.
 */
export const MEASURE_HEADER = `(function(){var s=document.currentScript,h=s&&s.previousElementSibling,n=h&&h.previousElementSibling;if(!h)return;var b=h.getBoundingClientRect().height,t=document.documentElement.style;t.setProperty('--header-height',(n?n.getBoundingClientRect().height:0)+b+'px');t.setProperty('--header-bar-height',b+'px')})()`

/**
 * The sticky site header: notification strip, logo, navigation and the
 * site's utility controls. It reads no hero state: a hero rendering
 * `data-header-overlay` gets a transparent header from the app's
 * `body:has(...)` CSS, and this component publishes the heights.
 */
export function SiteHeader({
  account,
  data,
  drawerUtilities,
  locale,
  logo,
  panelLayouts,
  searchPrompt,
  utilities,
}: SiteHeaderProps) {
  // The notices and the `<header>` are siblings, since a sticky element sticks
  // only while its containing block is taller than it; both are observed and
  // summed, before paint.
  const notifRef = useRef<HTMLDivElement>(null)
  const headerRef = useRef<HTMLElement>(null)
  const hydrated = useHydrated()

  useLayoutEffect(() => {
    const headerNode = headerRef.current
    if (!headerNode) return

    // `--header-height` is the whole block (notices and bar), what an overlay
    // hero pulls itself up by; `--header-bar-height` is the sticky bar alone,
    // what scroll padding and the hero's overlay sentinel measure against,
    // since the notices scroll away.
    const publish = () => {
      const notifHeight = notifRef.current?.getBoundingClientRect().height ?? 0
      const headerHeight = headerNode.getBoundingClientRect().height
      const root = document.documentElement.style
      root.setProperty('--header-height', `${notifHeight + headerHeight}px`)
      root.setProperty('--header-bar-height', `${headerHeight}px`)
    }

    publish()

    const observer = new ResizeObserver(publish)
    if (notifRef.current) observer.observe(notifRef.current)
    observer.observe(headerNode)
    return () => observer.disconnect()
  }, [])

  return (
    <>
      {/* Notices sit outside the navigation landmark, in the editor's order;
          the wrapper exists to be measured. */}
      <div className="print:hidden" data-site-notices ref={notifRef}>
        <NotificationBar notifications={data?.notifications} />
      </div>

      {/* The full-width `<header>` carries the sticky bar and its background;
          the notices above it scroll away. */}
      <header
        ref={headerRef}
        className="sticky top-0 z-30 border-b border-border/60 bg-background/80 backdrop-blur-md print:hidden"
        // The hook the overlay CSS restyles; nothing here styles it.
        data-header
      >
        <div
          // The container the menus and the drawer position against;
          // `data-nav-root` names it for `MegaMenu`'s measurements, since
          // `closest('header')` finds the full-width element.
          className="relative container"
          data-nav-root
        >
          <div
            // The `xl` grid relies on `HeaderNav`'s `xl:contents`, so the two
            // change together; the `max-content` floor keeps the avatar whole.
            className="flex items-center justify-between gap-4 py-4 xl:grid xl:grid-cols-[minmax(0,1fr)_auto_minmax(max-content,1fr)] xl:items-center xl:gap-x-6"
          >
            {/* `data-logo`: the overlay CSS inverts this image alone, not every
                image in the bar. */}
            <Link
              className="shrink-0 xl:justify-self-start"
              data-logo
              href={`/${locale}`}
            >
              {logo}
            </Link>
            <HeaderNav
              account={account}
              data={data}
              drawerUtilities={drawerUtilities}
              locale={locale}
              panelLayouts={panelLayouts}
              searchPrompt={searchPrompt}
              utilities={utilities}
            />
          </div>
        </div>
      </header>
      {/* Only in the server's markup: React runs no script it adds. */}
      {hydrated ? null : (
        <script dangerouslySetInnerHTML={{ __html: MEASURE_HEADER }} />
      )}
    </>
  )
}
