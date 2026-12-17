'use client'

import { useState } from 'react'
import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { cn } from 'cn'
import { LogOut, Menu, X } from 'lucide-react'
import { useTranslations } from 'next-intl'

import type { AccountNavRegistration } from '@pravahaone/core/plugin'
import { canSeeAccountNavEntry } from '@pravahaone/core/react'
import { signOut } from '@pravahaone/payload-profile/auth/client'
import { useCurrentUser } from '@pravahaone/payload-profile/client/react'
import {
  Collapsible,
  CollapsibleContent,
  CollapsibleTrigger,
} from '@pravahaone/ui/components/ui/collapsible'

import { NamedIcon } from '../named-icon'

/**
 * The account section's navigation, rendered from the entries modules
 * registered for the `account` placement, without those whose `capability`
 * the member lacks: a sidebar at `xl` and wider, the generated
 * `Collapsible` below it. The collapsible sits in page flow, so opening it
 * pushes the content down. Following a link closes it, because this
 * component stays mounted across `/account/*` routes. Plain links with
 * `aria-current="page"`, not tabs: these are distinct, bookmarkable routes.
 */
export const AccountSettingsNav = ({
  entries: registered,
  locale,
}: {
  /** The registered `account` navigation entries, in display order. */
  entries: readonly AccountNavRegistration[]
  locale: string
}) => {
  // The layout is static, so who is reading is known here, in the browser.
  const { user } = useCurrentUser()
  const entries = registered.filter((entry) =>
    canSeeAccountNavEntry(user, entry),
  )
  const pathname = usePathname() || ''
  const base = `/${locale}/account`
  const t = useTranslations()
  const getNavLabel = (entry: AccountNavRegistration) =>
    t(entry.label as Parameters<typeof t>[0])

  const [open, setOpen] = useState(false)

  // Closes the collapsible on every navigation by adjusting state during render,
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
        Below `xl`. A horizontal scrollable tab strip does not fit this many
        entries in one row without the active one sometimes scrolling out of
        view on arrival.
      */}
      <Collapsible className="xl:hidden" onOpenChange={setOpen} open={open}>
        <CollapsibleTrigger className="flex w-full items-center justify-between gap-2 rounded-md border border-border px-3 py-2 text-sm font-medium focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none">
          <span className="flex items-center gap-2">
            <NamedIcon name={currentTab?.icon} />
            {currentTab ? getNavLabel(currentTab) : null}
          </span>
          {open ? (
            <X aria-hidden className="size-4" />
          ) : (
            <Menu aria-hidden className="size-4" />
          )}
        </CollapsibleTrigger>

        <CollapsibleContent
          aria-label={t('profile.settingsNav.label')}
          className="mt-1 flex flex-col gap-1 rounded-md border border-border p-1"
          render={<nav />}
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
        </CollapsibleContent>
      </Collapsible>
    </>
  )
}
