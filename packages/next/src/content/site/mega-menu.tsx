'use client'

import { useEffect, useId, useRef, useState } from 'react'
// eslint-disable-next-line no-restricted-imports -- Portal, Positioner, Popup and Viewport, which the navigation-menu primitive does not expose
import { NavigationMenu } from '@base-ui/react/navigation-menu'
import { cn } from 'cn'
import { useTranslations } from 'next-intl'

import type { Header as HeaderType } from '@pravahaone/payload-content/types'
import {
  NavigationMenuContent,
  NavigationMenuItem,
  NavigationMenuLink,
  NavigationMenuList,
  NavigationMenuTrigger,
  navigationMenuTriggerStyle,
} from '@pravahaone/ui/components/ui/navigation-menu'

import { holdsPage, NavLink, useIsCurrentPage } from './nav-link'
import { NavPanel } from './nav-panel'
import type { PanelLayoutComponent } from './panel-layouts'

type NavItem = NonNullable<HeaderType['navItems']>[number]

/**
 * The desktop mega menu: a set of disclosures on Base UI's `NavigationMenu`,
 * not an application menu, so focus, Escape and outside-press are Base UI's.
 * A section that is both a page and a panel renders two controls, the menu's
 * link part drawn as a `CMSLink`, and a `Trigger` beside it: the link leaves
 * the bar for its page, and the panel beside it is the trigger's.
 * Hover opens after `delay`, and click is the contract. `Root` and `Popup`
 * render a `<div>`, since `HeaderNav` owns the one `<nav>` landmark; they come
 * from Base UI directly because the registry's wrappers take neither that
 * override, the delays, nor a `collisionBoundary` resolved from a ref.
 */
export function MegaMenu({
  items,
  locale,
  panelLayouts,
}: {
  items: NavItem[]
  locale: string
  /** A site's own panel layouts by preset name. */
  panelLayouts?: Record<string, PanelLayoutComponent>
}) {
  const idPrefix = useId()
  const t = useTranslations('content.nav')
  const isCurrentPage = useIsCurrentPage()
  const rootRef = useRef<HTMLDivElement>(null)

  // The container `[data-nav-root]`, not the full-width `<header>`; resolved
  // once, on mount.
  const [boundary, setBoundary] = useState<Element | null>(null)

  useEffect(() => {
    setBoundary(rootRef.current?.closest('[data-nav-root]') ?? null)
  }, [])

  return (
    // `xl`, the bar/drawer switch `HeaderNav` documents.
    <NavigationMenu.Root
      className="hidden xl:block"
      closeDelay={220}
      delay={120}
      render={<div ref={rootRef} />}
    >
      <NavigationMenuList className="flex-none justify-start gap-1">
        {items.map((item, index) => {
          const groups = item.panel?.groups ?? []
          const hasPanel = groups.length > 0
          const hasLink = Boolean(item.link?.url || item.link?.reference)
          const panelId = `${idPrefix}-panel-${index}`

          return (
            <NavigationMenuItem key={item.id ?? index}>
              {/* Labels never wrap: a wrapped label changes the header's
                  height and moves the drawer's anchor. */}
              <div className="flex shrink-0 items-center whitespace-nowrap">
                {hasLink ? (
                  // The menu's own link part, drawn as a `NavLink`, so
                  // following it closes a panel left open, as a link in a
                  // panel does. The trigger's style, so the link reads as the
                  // disclosure beside it rather than a brand-colored `link`
                  // button.
                  <NavigationMenuLink
                    className={cn(navigationMenuTriggerStyle(), 'no-underline')}
                    closeOnClick
                    render={
                      <NavLink
                        {...item.link}
                        appearance="inline"
                        label={item.label}
                      />
                    }
                  />
                ) : null}

                {hasPanel ? (
                  // The chevron is the registry trigger's own; beside a link
                  // the trigger is the chevron alone, with a smaller hit area
                  // that is still legal (WCAG 2.5.8).
                  <NavigationMenuTrigger
                    className={hasLink ? 'px-1.5' : undefined}
                    // The site's hook for the section that holds the page.
                    data-current={holdsPage(item, isCurrentPage) || undefined}
                    // The e2e suite's hook for a panel trigger.
                    data-nav-control={index}
                  >
                    {hasLink ? (
                      // The chevron still needs the section's name.
                      <span className="sr-only">
                        {t('submenu', { label: item.label })}
                      </span>
                    ) : (
                      item.label
                    )}
                  </NavigationMenuTrigger>
                ) : null}
              </div>

              {hasPanel ? (
                <NavigationMenuContent id={panelId} keepMounted>
                  <NavPanel
                    cta={item.panel?.cta}
                    groups={groups}
                    heading={item.panel?.heading}
                    intro={item.panel?.intro}
                    layout={
                      (item.panel as { layout?: null | string } | undefined)
                        ?.layout
                    }
                    layouts={panelLayouts}
                    locale={locale}
                    widget={item.panel?.widget}
                  />
                </NavigationMenuContent>
              ) : null}
            </NavigationMenuItem>
          )
        })}
      </NavigationMenuList>

      <NavigationMenu.Portal>
        <NavigationMenu.Positioner
          align="center"
          // Anchored to the item row, so the panel stays centered rather than
          // following the hovered trigger; it never flips above, and shifts
          // only to stay inside the boundary.
          anchor={rootRef}
          className={cn(
            // The Positioner tracks the Popup's size, so the morph is not
            // clipped; `isolate z-50` keeps the panel over a hero's content.
            'isolate z-50 h-(--positioner-height) w-(--positioner-width) max-w-(--available-width) transition-[width,height] duration-300 ease-out',
          )}
          collisionAvoidance={{ align: 'shift', side: 'none' }}
          collisionBoundary={boundary ?? undefined}
          collisionPadding={0}
          sideOffset={4}
        >
          {/* A `<div>`, not Base UI's default `<nav>`. */}
          <NavigationMenu.Popup
            className={cn(
              // Base UI writes the old, then the new panel's size into
              // `--popup-*` on every switch, and the transition morphs it.
              'h-(--popup-height) w-(--popup-width) transition-[width,height] duration-300 ease-out',
              'origin-(--transform-origin) overflow-hidden rounded-lg border border-border bg-card shadow-lg',
              'data-open:animate-in data-open:fade-in-0 data-open:zoom-in-95',
              'data-closed:animate-out data-closed:fade-out-0 data-closed:zoom-out-95',
            )}
            render={<div />}
          >
            <NavigationMenu.Viewport />
          </NavigationMenu.Popup>
        </NavigationMenu.Positioner>
      </NavigationMenu.Portal>
    </NavigationMenu.Root>
  )
}
