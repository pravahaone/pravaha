'use client'

import { Monitor, Moon, Sun, type LucideIcon } from 'lucide-react'
import { useTranslations } from 'next-intl'

import type { ColorSchemeChoice } from '@pravahaone/theme'
import { useColorScheme } from '@pravahaone/theme/react'
import { Button } from '@pravahaone/ui/components/ui/button'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuLabel,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuTrigger,
} from '@pravahaone/ui/components/ui/dropdown-menu'

const SCHEME_ICONS = {
  dark: Moon,
  light: Sun,
  system: Monitor,
} satisfies Record<ColorSchemeChoice, LucideIcon>

/**
 * The color scheme menu: a `DropdownMenu` of radio items for `system`,
 * `light` and `dark`, stored in this browser by `next-themes`. Renders
 * nothing when `theme.scheme` is `'light'` or `'dark'`.
 */
export const SchemeMenu = ({ className }: { className?: string }) => {
  const t = useTranslations('profile.preferences')
  const { choice, choices, forced, setChoice } = useColorScheme()

  if (forced) return null

  const Icon = SCHEME_ICONS[choice]

  return (
    <DropdownMenu>
      <DropdownMenuTrigger
        aria-label={t('scheme')}
        className={className}
        render={<Button size="icon" variant="ghost" />}
      >
        <Icon aria-hidden />
      </DropdownMenuTrigger>

      <DropdownMenuContent align="end" className="min-w-36">
        <DropdownMenuGroup>
          <DropdownMenuLabel>{t('scheme')}</DropdownMenuLabel>
          <DropdownMenuRadioGroup
            onValueChange={(value: ColorSchemeChoice) => setChoice(value)}
            value={choice}
          >
            {choices.map((option) => {
              const OptionIcon = SCHEME_ICONS[option]
              return (
                <DropdownMenuRadioItem key={option} value={option}>
                  <OptionIcon aria-hidden />
                  {t(`schemes.${option}`)}
                </DropdownMenuRadioItem>
              )
            })}
          </DropdownMenuRadioGroup>
        </DropdownMenuGroup>
      </DropdownMenuContent>
    </DropdownMenu>
  )
}
