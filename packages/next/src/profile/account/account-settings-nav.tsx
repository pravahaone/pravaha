'use client'

import { useEffect, useRef, useState } from 'react'
import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { cn } from 'cn'
import { LogOut, Menu, X } from 'lucide-react'
import { useTranslations } from 'next-intl'

import type { AccountNavRegistration } from '@pravahaone/core/plugin'
import { signOut } from '@pravahaone/payload-profile/auth/client'

import { NamedIcon } from '../named-icon'

/**
 * The account section's navigation, rendered from the entries modules
 * registered for the `account` placement: a sidebar at `xl` and wider, a
 * disclosure drawer below it. The drawer is not a dialog: no focus trap,
 * no `aria-modal`, Escape closes it and returns focus to the trigger; it
 * sits in page flow, so opening it pushes the content down. Every link
 * closes it, because this component stays mounted across `/account/*`
 * routes. Plain links with `aria-current="page"`, not an ARIA tab widget:
 * these are distinct, bookmarkable routes.
 */

export const AccountSettingsNav = ({
  entries,
  locale,
}: {
  entries: readonly AccountNavRegistration[]
  locale: string
}) => {
  const pathname = usePathname() || ''
  const base = `/${locale}/account`
  const t = useTranslations()
  const getNavLabel = (entry: AccountNavRegistration) =>
    t(entry.label as Parameters<typeof t>[0])

  const [open, setOpen] = useState(false)
  const triggerRef = useRef<HTMLButtonElement>(null)

  // Closes the drawer on every navigation by adjusting state during render,
  // React's pattern for resetting state when a value it does not own
  // changes; comparing to `pathname` also covers back and forward, which
  // fire no click handler.
  const [renderedForPathname, setRenderedForPathname] = useState(pathname)
  if (pathname !== renderedForPathname) {
    setRenderedForPathname(pathname)
    setOpen(false)
  }

  // An exact match for Profile, the bare route, which every other tab's path
  // starts with; every other tab also matches its own sub-paths.
  const isActive = (href: string) =>
    href === '/account'
      ? pathname === base
      : pathname.startsWith(`/${locale}${href}`)

  const currentTab = entries.find((tab) => isActive(tab.href)) ?? entries[0]

  useEffect(() => {
    if (!open) return

    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key !== 'Escape') return
      setOpen(false)
      triggerRef.current?.focus()
    }

    document.addEventListener('keydown', onKeyDown)
    return () => document.removeEventListener('keydown', onKeyDown)
  }, [open])

  const handleSignOut = async () => {
    await signOut()
    // A full navigation, not `router.push`: the session cookie just changed,
    // so no server-rendered payload made for the signed-in visitor is reused.
    window.location.assign(`/${locale}`)
  }

  const linkClassName = (active: boolean) =>
    cn(
      'flex items-center gap-2 rounded-md px-3 py-2 text-sm transition-colors',
      active
        ? 'bg-muted font-medium text-foreground'
        : 'text-muted-foreground hover:bg-muted/50 hover:text-foreground',
    )

  return (
    <>
      {/* Sidebar, `xl` and wider. */}
      <nav
        aria-label={t('profile.settingsNav.label')}
        className="hidden w-56 shrink-0 flex-col gap-1 xl:flex"
      >
        {entries.map((entry) => {
          const active = isActive(entry.href)
          return (
            <Link
              key={entry.href}
              aria-current={active ? 'page' : undefined}
              className={linkClassName(active)}
              href={`/${locale}${entry.href}`}
            >
              <NamedIcon name={entry.icon} />
              {getNavLabel(entry)}
            </Link>
          )
        })}

        <div className="mt-4 border-t border-border pt-4">
          <button
            className={cn(linkClassName(false), 'w-full')}
            onClick={() => void handleSignOut()}
            type="button"
          >
            <LogOut aria-hidden className="size-4" />
            {t('profile.menu.signOut')}
          </button>
        </div>
      </nav>

      {/*
        Disclosure drawer, below `xl`. A horizontal scrollable tab strip
        does not fit this many entries in one row without the active one
        sometimes scrolling out of view on arrival.
      */}
      <div className="xl:hidden">
        <button
          aria-controls="account-settings-nav-drawer"
          aria-expanded={open}
          className="flex w-full items-center justify-between gap-2 rounded-md border border-border px-3 py-2 text-sm font-medium"
          onClick={() => setOpen((value) => !value)}
          ref={triggerRef}
          type="button"
        >
          <span className="flex items-center gap-2">
            <NamedIcon name={currentTab?.icon} />
            {currentTab ? getNavLabel(currentTab) : null}
          </span>
          {open ? (
            <X aria-hidden className="size-4" />
          ) : (
            <Menu aria-hidden className="size-4" />
          )}
        </button>

        {/*
          `hidden`, not conditional rendering: the panel and its links stay
          in the DOM rather than mounting and unmounting on every toggle,
          so `aria-controls` above always points at a real element.
        */}
        <nav
          aria-label={t('profile.settingsNav.label')}
          className="mt-1 flex flex-col gap-1 rounded-md border border-border p-1"
          hidden={!open}
          id="account-settings-nav-drawer"
        >
          {entries.map((entry) => {
            const active = isActive(entry.href)
            return (
              <Link
                key={entry.href}
                aria-current={active ? 'page' : undefined}
                className={linkClassName(active)}
                href={`/${locale}${entry.href}`}
                onClick={() => setOpen(false)}
              >
                <NamedIcon name={entry.icon} />
                {getNavLabel(entry)}
              </Link>
            )
          })}

          <div className="mt-1 border-t border-border pt-1">
            <button
              className={cn(linkClassName(false), 'w-full')}
              onClick={() => {
                setOpen(false)
                void handleSignOut()
              }}
              type="button"
            >
              <LogOut aria-hidden className="size-4" />
              {t('profile.menu.signOut')}
            </button>
          </div>
        </nav>
      </div>
    </>
  )
}
