'use client'

import { useEffect, useRef, useState, type ReactNode } from 'react'
import { cn } from 'cn'
import { ChevronDown, Menu, SearchIcon, X } from 'lucide-react'
import { useTranslations } from 'next-intl'

import type { Header as HeaderType } from '@pravahaone/payload-content/types'

import { NavIcon } from './nav-icon'
import { holdsPage, NavLink, useIsCurrentPage } from './nav-link'

type NavItem = NonNullable<HeaderType['navItems']>[number]

/** Matches what Tab can reach; the ones hidden are left out where it is used. */
const CONTROLS = 'a[href], button, input, select, summary, textarea, [tabindex]'

/**
 * The small-screen navigation: a drawer with one `<details>` section per
 * top-level item, which brings keyboard operation, the expanded state and
 * find-in-page without JavaScript; a shared `name` keeps one section open. A
 * disclosure, not a modal dialog. While it covers the page, Tab goes round
 * its controls and the trigger; Escape closes it and returns focus to the
 * trigger.
 */
export function MobileNav({
  ctas,
  items,
  onSearchClick,
  utilities,
}: {
  ctas: NonNullable<HeaderType['ctas']>
  items: NavItem[]
  /** The site's controls for the drawer's utilities row, after search. */
  utilities?: ReactNode
  /** Read by the utilities this drawer renders, not by its own controls. */
  locale: string
  /** Opens the one command palette, which `HeaderNav` owns. */
  onSearchClick: () => void
}) {
  const [open, setOpen] = useState(false)
  const t = useTranslations('content')
  const rootRef = useRef<HTMLDivElement>(null)
  const isCurrentPage = useIsCurrentPage()
  const triggerRef = useRef<HTMLButtonElement>(null)

  // Locks the body scroll while open and restores the previous value, which
  // may belong to something else.
  useEffect(() => {
    if (!open) return

    const previous = document.body.style.overflow
    document.body.style.overflow = 'hidden'

    return () => {
      document.body.style.overflow = previous
    }
  }, [open])

  useEffect(() => {
    if (!open) return

    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Tab') {
        const controls = [
          ...(rootRef.current?.querySelectorAll<HTMLElement>(CONTROLS) ?? []),
        ].filter(
          (control) =>
            control.tabIndex >= 0 &&
            !control.matches(':disabled') &&
            control.checkVisibility(),
        )
        const [from, to] = event.shiftKey
          ? [controls[0], controls.at(-1)]
          : [controls.at(-1), controls[0]]
        if (to && document.activeElement === from) {
          event.preventDefault()
          to.focus()
        }
      }
      if (event.key !== 'Escape') return
      setOpen(false)
      // Focus returns to the trigger, or the next Tab restarts from the top of
      // the document.
      triggerRef.current?.focus()
    }

    document.addEventListener('keydown', onKeyDown)
    return () => document.removeEventListener('keydown', onKeyDown)
  }, [open])

  return (
    // `xl:hidden` mirrors `MegaMenu`'s `xl` switch; a mismatch renders both
    // navigations at some width, or neither.
    <div className="xl:hidden" ref={rootRef}>
      <button
        aria-controls="mobile-nav"
        aria-expanded={open}
        className="flex size-10 items-center justify-center rounded-md hover:bg-accent focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
        onClick={() => setOpen((value) => !value)}
        ref={triggerRef}
        type="button"
      >
        <span className="sr-only">
          {open ? t('nav.closeMenu') : t('nav.openMenu')}
        </span>
        {open ? (
          <X aria-hidden className="size-5" />
        ) : (
          <Menu aria-hidden className="size-5" />
        )}
      </button>

      {/* `top-full` against `[data-nav-root]`, so the drawer follows the
          header's height as notices come and go; `absolute` holds while the
          body is locked, and `max-h` scrolls inside. */}
      <div
        className={cn(
          'absolute inset-x-0 top-full z-40 max-h-[calc(100vh-8rem)] overflow-y-auto border-t border-border bg-background px-4 pt-4 pb-10 shadow-lg',
        )}
        hidden={!open}
        id="mobile-nav"
        // The header outlives the page, so a link followed from the drawer
        // closes it.
        onClick={(event) => {
          if (event.target instanceof Element && event.target.closest('a')) {
            setOpen(false)
          }
        }}
      >
        {/* The utilities lead the drawer, where a CTA is reachable; only the
            account control stays in the bar. */}
        <div
          className="mb-4 flex items-center gap-2 border-b border-border pb-4"
          // The hook a site's CSS restyles; nothing here styles it.
          data-nav-utilities
        >
          {/* Opens the palette, as the bar's trigger does. */}
          <button
            className="flex size-10 items-center justify-center rounded-md hover:bg-accent focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
            onClick={() => {
              setOpen(false)
              onSearchClick()
            }}
            type="button"
          >
            <span className="sr-only">{t('search.open')}</span>
            <SearchIcon aria-hidden className="size-5" />
          </button>

          {utilities}

          {/* CTAs end the row; `ms-auto` mirrors it under a right-to-left
              locale. */}
          {ctas.length > 0 ? (
            <div className="ms-auto flex flex-1 items-center justify-end gap-2">
              {ctas.map((cta, index) => (
                <NavLink
                  key={cta.id ?? index}
                  {...cta.link}
                  appearance={
                    cta.appearance === 'outline' ? 'outline' : 'default'
                  }
                  size="sm"
                />
              ))}
            </div>
          ) : null}
        </div>

        <ul className="space-y-1">
          {items.map((item, index) => {
            const groups = item.panel?.groups ?? []
            const hasPanel = groups.length > 0
            const hasLink = Boolean(item.link?.url || item.link?.reference)

            if (!hasPanel) {
              return (
                <li key={item.id ?? index}>
                  {hasLink ? (
                    <NavLink
                      appearance="inline"
                      className="block rounded-md p-3 text-base font-medium no-underline transition-colors hover:bg-accent hover:text-accent-foreground"
                      label={item.label}
                      newTab={item.link?.newTab}
                      reference={item.link?.reference}
                      type={item.link?.type}
                      url={item.link?.url}
                    />
                  ) : null}
                </li>
              )
            }

            return (
              <li key={item.id ?? index}>
                {/* A shared `name` makes the sections exclusive; a browser
                    without it allows several open. */}
                <details
                  className="group/section disclosure-motion rounded-md"
                  name="mobile-nav-section"
                >
                  <summary
                    className="flex cursor-pointer list-none items-center justify-between rounded-md p-3 text-base font-medium hover:bg-accent focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
                    data-current={holdsPage(item, isCurrentPage) || undefined}
                  >
                    {item.label}
                    <ChevronDown
                      aria-hidden
                      className="size-4 transition-transform group-open/section:rotate-180"
                    />
                  </summary>

                  <div className="ps-3 pb-2">
                    {/* The label is the disclosure here, so the item's own
                        page gets a row. */}
                    {hasLink ? (
                      <NavLink
                        appearance="inline"
                        className="block rounded-md px-3 py-2 text-sm font-medium underline"
                        label={t('nav.overview', { label: item.label })}
                        newTab={item.link?.newTab}
                        reference={item.link?.reference}
                        type={item.link?.type}
                        url={item.link?.url}
                      />
                    ) : null}

                    {groups.map((group, groupIndex) => (
                      <div className="mt-2" key={group.id ?? groupIndex}>
                        {group.label ? (
                          <p className="px-3 py-1 text-xs font-semibold tracking-wide text-muted-foreground uppercase">
                            {group.label}
                          </p>
                        ) : null}

                        <ul>
                          {group.items?.map((row, rowIndex) => (
                            <li key={row.id ?? rowIndex}>
                              <NavLink
                                appearance="inline"
                                className="group/row flex gap-3 rounded-md px-3 py-2.5 no-underline transition-colors hover:bg-accent hover:text-accent-foreground"
                                newTab={row.link?.newTab}
                                reference={row.link?.reference}
                                type={row.link?.type}
                                url={row.link?.url}
                              >
                                <NavIcon
                                  className="mt-0.5 text-muted-foreground group-hover/row:text-accent-foreground"
                                  icon={row.icon}
                                  iconMedia={row.iconMedia}
                                />
                                <span>
                                  <span className="block text-sm font-medium">
                                    {row.link?.label}
                                  </span>
                                  {row.description ? (
                                    <span className="mt-0.5 block text-xs text-muted-foreground group-hover/row:text-accent-foreground/80">
                                      {row.description}
                                    </span>
                                  ) : null}
                                </span>
                              </NavLink>
                            </li>
                          ))}
                        </ul>
                      </div>
                    ))}

                    {item.panel?.cta?.link?.url ||
                    item.panel?.cta?.link?.reference ? (
                      <NavLink
                        appearance="inline"
                        className="mt-2 block px-3 py-2 text-sm font-medium underline"
                        label={item.panel?.cta?.link?.label}
                        newTab={item.panel?.cta?.link?.newTab}
                        reference={item.panel?.cta?.link?.reference}
                        type={item.panel?.cta?.link?.type}
                        url={item.panel?.cta?.link?.url}
                      />
                    ) : null}
                  </div>
                </details>
              </li>
            )
          })}
        </ul>

        {/* A panel's widget stays out of the drawer, where it would push the
            links below the fold. */}
      </div>
    </div>
  )
}
