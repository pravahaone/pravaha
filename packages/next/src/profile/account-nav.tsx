'use client'

import Link from 'next/link'
import { cn } from 'cn'
import {
  CircleUserRound,
  LanguagesIcon,
  LayoutDashboard,
  ListChecks,
  LogOut,
  ShieldAlert,
} from 'lucide-react'
import { useTranslations } from 'next-intl'

import { formatAdminURL } from 'payload/shared'

import type { AccountNavRegistration } from '@pravahaone/core/plugin'
import { hasListedCapability } from '@pravahaone/core/react'
import { signOut } from '@pravahaone/payload-profile/auth/client'
import { useCurrentUser } from '@pravahaone/payload-profile/client/react'
import {
  getAvatarImageSrc,
  buildSignInPath,
} from '@pravahaone/payload-profile/lib'
import {
  Avatar,
  AvatarBadge,
  AvatarFallback,
  AvatarImage,
} from '@pravahaone/ui/components/ui/avatar'
import { Badge } from '@pravahaone/ui/components/ui/badge'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@pravahaone/ui/components/ui/dropdown-menu'
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from '@pravahaone/ui/components/ui/tooltip'

import { useAccountNudges } from './account/account-nudges-context'
import { IdenticonAvatarFallback } from './lib/identicon'
import { NamedIcon } from './named-icon'

/**
 * The header's account control: a sign-in icon when signed out, an avatar
 * menu when signed in, so signing out is reachable from every page. A real
 * ARIA menu of actions, unlike site navigation. Identity resolves on the
 * client, since the header sits on statically generated pages, and an
 * unknown session renders a placeholder the size of the final control.
 */
export const AccountNav = ({
  adminPath = '/admin',
  className,
  entries,
  locale,
}: {
  /**
   * The admin panel's path: the app's `routes.admin`.
   * @default '/admin'
   */
  adminPath?: string
  className?: string
  /** The registered `avatar` navigation entries, in display order. */
  entries: readonly AccountNavRegistration[]
  locale: string
}) => {
  const t = useTranslations()
  const { isLoading, user } = useCurrentUser()

  // The same reading the account pages show, so the counts agree.
  const { localeResetFrom, needsTerms, openOptional, outstanding } =
    useAccountNudges()

  if (isLoading) {
    return (
      <div
        className={cn('size-8 rounded-full bg-muted', className)}
        // Hidden, so assistive technology meets the control once, in its
        // final state.
        aria-hidden
      />
    )
  }

  if (!user) {
    // An icon in the avatar's footprint, so no state shifts the row; a
    // single-action icon carries a tooltip, a disclosure trigger does not.
    return (
      <TooltipProvider>
        <Tooltip>
          <TooltipTrigger
            aria-label={t('profile.menu.signIn')}
            className={cn(
              'flex size-8 shrink-0 items-center justify-center rounded-full text-muted-foreground transition-colors hover:bg-accent hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none',
              className,
            )}
            render={<Link href={buildSignInPath(locale)} />}
          >
            <CircleUserRound aria-hidden className="size-5" />
          </TooltipTrigger>
          <TooltipContent>{t('profile.menu.signIn')}</TooltipContent>
        </Tooltip>
      </TooltipProvider>
    )
  }

  const label = user.givenName || user.name || user.email

  // The admin link shows to whoever may enter the panel, the capability
  // the panel itself checks.
  const hasPanel = hasListedCapability(user, 'core.panel')

  return (
    <DropdownMenu>
      <DropdownMenuTrigger
        aria-label={
          outstanding > 0
            ? t('profile.menu.accountOutstanding', {
                count: outstanding,
                name: label,
              })
            : t('profile.menu.account', { name: label })
        }
        className={cn(
          'relative inline-flex items-center rounded-full focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none',
          className,
        )}
      >
        <Avatar>
          <AvatarImage
            alt=""
            referrerPolicy="no-referrer"
            src={getAvatarImageSrc(user)}
          />
          <AvatarFallback>
            <IdenticonAvatarFallback subject={user} />
          </AvatarFallback>

          {/*
            A count, never an interstitial: a change of terms never locks a
            member out. The trigger's name says the same, so it is hidden.
            The size sits under the primitive's own variant, or both apply.
          */}
          {outstanding > 0 && (
            <AvatarBadge
              aria-hidden
              className="-inset-e-1 -top-1 bottom-auto bg-warning text-[0.625rem] leading-none font-semibold text-warning-foreground tabular-nums group-data-[size=default]/avatar:size-4"
            >
              {outstanding > 9 ? '9+' : outstanding}
            </AvatarBadge>
          )}
        </Avatar>
      </DropdownMenuTrigger>

      <DropdownMenuContent align="end" className="min-w-56" sideOffset={8}>
        {/*
          A plain div: Base UI's `DropdownMenuLabel` throws outside a
          `Menu.Group`, and this block names no group. Arrow keys skip it.
        */}
        <div className="flex items-center gap-3 px-3 py-2.5">
          <Avatar>
            <AvatarImage
              alt=""
              referrerPolicy="no-referrer"
              src={getAvatarImageSrc(user)}
            />
            <AvatarFallback>
              <IdenticonAvatarFallback subject={user} />
            </AvatarFallback>
          </Avatar>
          <span className="min-w-0">
            <span className="block truncate text-sm font-semibold">
              {user.givenName || user.name || t('profile.menu.yourAccount')}
            </span>
            {/* The primary address tells two accounts on one machine apart. */}
            <span className="block truncate text-xs text-muted-foreground">
              {user.email}
            </span>
          </span>
        </div>

        {/* One row per kind of outstanding thing, linking to it, with its
            icon. */}
        {needsTerms && (
          <>
            <Separator />
            <Item
              href={`/${locale}/account#account-terms`}
              icon={<ShieldAlert className="size-4 text-warning" />}
            >
              {t('profile.menu.reviewTerms')}
            </Item>
          </>
        )}

        {localeResetFrom && (
          <>
            <Separator />
            <Item
              href={`/${locale}/account#account-language-reset`}
              icon={<LanguagesIcon className="size-4 text-warning" />}
            >
              {t('profile.menu.languageChanged')}
            </Item>
          </>
        )}

        {openOptional > 0 && (
          <>
            <Separator />
            <Item
              href={`/${locale}/account#account-checklist`}
              icon={<ListChecks className="size-4" />}
            >
              {t('profile.menu.finishProfile')}
              <Badge className="ms-auto tabular-nums" variant="secondary">
                {openOptional}
              </Badge>
            </Item>
          </>
        )}

        <Separator />

        {entries
          .filter(
            (entry) =>
              !entry.capability ||
              [entry.capability]
                .flat()
                .some((capability) => hasListedCapability(user, capability)),
          )
          .map((entry) => (
            <Item
              key={entry.href}
              href={`/${locale}${entry.href}`}
              icon={<NamedIcon name={entry.icon} />}
            >
              {t(entry.label as Parameters<typeof t>[0])}
            </Item>
          ))}

        {hasPanel && (
          <>
            <Separator />
            <Item
              href={formatAdminURL({ adminRoute: adminPath })}
              icon={<LayoutDashboard className="size-4" />}
              prefetch={false}
            >
              {t('profile.menu.admin')}
            </Item>
          </>
        )}

        <Separator />

        <DropdownMenuItem
          className="gap-3"
          onClick={async () => {
            await signOut()
            // A full navigation: `router.push` would reuse the RSC payload
            // rendered for the signed-in user.
            window.location.assign(`/${locale}`)
          }}
        >
          <LogOut className="size-4" />
          {t('profile.menu.signOut')}
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  )
}

const Separator = DropdownMenuSeparator

/**
 * A menu row that renders a real link, so it opens in a new tab and works
 * without JavaScript.
 */
const Item = ({
  children,
  href,
  icon,
  prefetch,
}: {
  children: React.ReactNode
  href: string
  icon: React.ReactNode
  /**
   * `false` for a page under another root layout, which loads in full
   * whatever is prefetched.
   */
  prefetch?: false
}) => (
  <DropdownMenuItem
    className="gap-3"
    render={<Link href={href} prefetch={prefetch} />}
  >
    {icon}
    {children}
  </DropdownMenuItem>
)
