'use client'

import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { cn } from 'cn'
import { Check, Languages } from 'lucide-react'
import { useTranslations } from 'next-intl'

import {
  getLocaleLabel,
  isLocaleCode,
  swapLocaleInPath,
  type SiteLocale,
} from '@pravahaone/core'
import { Button } from '@pravahaone/ui/components/ui/button'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuTrigger,
} from '@pravahaone/ui/components/ui/dropdown-menu'

/**
 * The language menu: a `DropdownMenu` of links to the current page in each
 * of the site's locales, each named in its own language. Renders nothing
 * when the site has one locale. Following a link changes only the address:
 * it saves nothing to the account.
 */
export const LanguageMenu = ({
  className,
  locales,
}: {
  className?: string
  /** The site's languages: its `site.locales`. */
  locales: readonly SiteLocale[]
}) => {
  const t = useTranslations('profile.preferences')
  const pathname = usePathname() || '/'

  if (locales.length < 2) return null

  const segment = pathname.split('/')[1]
  const current = isLocaleCode(locales, segment) ? segment : undefined

  return (
    <DropdownMenu>
      <DropdownMenuTrigger
        className={cn('max-w-48', className)}
        render={<Button size="sm" variant="ghost" />}
      >
        <Languages aria-hidden />
        {/* The trigger's name is "Language", then the language shown. */}
        <span className="sr-only">{t('language')} </span>
        {current && (
          <span className="truncate" dir="auto" lang={current}>
            {getLocaleLabel(locales, current)}
          </span>
        )}
      </DropdownMenuTrigger>

      <DropdownMenuContent align="end" className="min-w-48">
        <DropdownMenuGroup>
          <DropdownMenuLabel>{t('language')}</DropdownMenuLabel>
          {locales.map((target) => {
            const isCurrent = target.code === current

            return (
              <DropdownMenuItem
                key={target.code}
                render={
                  <Link
                    aria-current={isCurrent ? 'true' : undefined}
                    href={swapLocaleInPath(locales, pathname, target.code)}
                    hrefLang={target.code}
                    lang={target.code}
                  />
                }
              >
                <span className="min-w-0 flex-1 truncate" dir="auto">
                  {target.label}
                </span>
                {isCurrent && <Check aria-hidden />}
              </DropdownMenuItem>
            )
          })}
        </DropdownMenuGroup>
      </DropdownMenuContent>
    </DropdownMenu>
  )
}
