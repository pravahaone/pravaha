'use client'

import { useEffect, useEffectEvent, useId, useState } from 'react'
import Link from 'next/link'
import { usePathname, useRouter } from 'next/navigation'
import { cn } from 'cn'
import {
  Check,
  Monitor,
  Moon,
  Settings2,
  Sun,
  type LucideIcon,
} from 'lucide-react'
import { useTranslations } from 'next-intl'

import {
  isLocaleCode,
  getLocaleLabel,
  swapLocaleInPath,
  type SiteLocale,
} from '@pravahaone/core'
import { readStored, writeStored } from '@pravahaone/core/api'
import { saveAccount } from '@pravahaone/payload-profile/api'
import { useCurrentUser } from '@pravahaone/payload-profile/client/react'
import type { ColorSchemeChoice } from '@pravahaone/theme'
import { useColorScheme } from '@pravahaone/theme/react'
import { toast } from '@pravahaone/ui/components/feedback/toast-region'
import { Label } from '@pravahaone/ui/components/ui/label'
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from '@pravahaone/ui/components/ui/popover'
import {
  RadioGroup,
  RadioGroupItem,
} from '@pravahaone/ui/components/ui/radio-group'

const SCHEME_ICONS = {
  dark: Moon,
  light: Sun,
  system: Monitor,
} satisfies Record<ColorSchemeChoice, LucideIcon>

/** How long the language toast waits for an undo before it leaves. */
const UNDO_WINDOW_MS = 10_000

/**
 * A language switch by a signed-in member, handed from the page it was made
 * on to the page it lands on. The switch is a navigation that remounts the
 * locale layout, so anything shown before it is lost; the landing page
 * finishes the job.
 */
type PendingLanguageSwitch = {
  /** The page's locale before the switch, to return to on undo. */
  from: string
  /** The saved preference before the switch; null was auto-detect. */
  previous: null | string
  to: string
  userId: string
}

const PENDING_KEY = 'profile:languageSwitch'

// Where storage is blocked the navigation still happens, and the
// preference is not saved.
const writePending = (pending: PendingLanguageSwitch) =>
  writeStored('session', PENDING_KEY, JSON.stringify(pending))

const takePending = (): null | PendingLanguageSwitch => {
  const raw = readStored('session', PENDING_KEY)
  if (!raw) return null
  writeStored('session', PENDING_KEY, null)
  try {
    return JSON.parse(raw) as PendingLanguageSwitch
  } catch {
    return null
  }
}

const savePreference = async (
  userId: string,
  data: { preferredLocale: null | string } | { theme: ColorSchemeChoice },
): Promise<boolean> => {
  try {
    return (await saveAccount(userId, data)).ok
  } catch {
    return false
  }
}

/**
 * The header's one preferences control: color scheme and language under a
 * single trigger, in the bar at every width. A popover, not a menu: the
 * scheme is a live three-way choice, and the language rows are plain links,
 * so they can be opened in a new tab and followed without JavaScript.
 * `aria-current` marks the active row.
 *
 * The scheme applies at once and saves in the background for a signed-in
 * member; a lost save is not reported. The language is a navigation first;
 * for a signed-in member the landing page saves it as the account's
 * preference and says so, with an undo, since it is also the language of
 * the account's mail.
 */
export const PreferencesMenu = ({
  className,
  locales,
}: {
  className?: string
  locales: readonly SiteLocale[]
}) => {
  const t = useTranslations('profile.preferences')
  const [open, setOpen] = useState(false)
  const idPrefix = useId()
  const pathname = usePathname() || '/'
  const router = useRouter()
  const { user } = useCurrentUser()
  const { choice, choices, setChoice } = useColorScheme()

  const segments = pathname.split('/')
  const current = isLocaleCode(locales, segments[1]) ? segments[1] : null

  const chooseScheme = (next: ColorSchemeChoice) => {
    setChoice(next)
    if (user) void savePreference(String(user.id), { theme: next })
  }

  // The landing half of a language switch: save the preference this page
  // was reached for, then say so in the language now on screen. It runs once
  // per member and locale; the messages, locales and router it reads are the
  // latest, not reasons to run again.
  const memberId = user ? String(user.id) : null

  const land = useEffectEvent((userId: string, locale: string) => {
    const pending = takePending()
    if (pending?.userId !== userId || pending.to !== locale) {
      return
    }

    void savePreference(userId, { preferredLocale: pending.to }).then(
      (saved) => {
        if (!saved) {
          toast.error(t('languageNotSaved'))
          return
        }
        toast(
          t('languageSaved', {
            language: getLocaleLabel(locales, pending.to),
          }),
          {
            description: t('languageSavedDescription'),
            duration: UNDO_WINDOW_MS,
            action: {
              label: t('undo'),
              onClick: () => {
                void savePreference(userId, {
                  preferredLocale: pending.previous,
                })
                router.push(
                  swapLocaleInPath(
                    locales,
                    window.location.pathname,
                    pending.from,
                  ),
                )
              },
            },
          },
        )
      },
    )
  })

  useEffect(() => {
    if (!memberId || !current) return
    land(memberId, current)
  }, [memberId, current])

  return (
    <Popover onOpenChange={setOpen} open={open}>
      <PopoverTrigger
        aria-label={t('trigger')}
        className={cn(
          'flex size-9 shrink-0 items-center justify-center rounded-md text-muted-foreground transition-colors hover:bg-accent hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none',
          className,
        )}
      >
        <Settings2 aria-hidden className="size-4" />
      </PopoverTrigger>

      <PopoverContent align="end" className="w-72">
        <div>
          <p className="px-1 pb-2 text-xs font-semibold tracking-wide text-muted-foreground uppercase">
            {t('scheme')}
          </p>

          <RadioGroup
            aria-label={t('scheme')}
            className="grid grid-cols-3 gap-2 px-1"
            onValueChange={(value: ColorSchemeChoice) => chooseScheme(value)}
            value={choice}
          >
            {choices.map((option) => {
              const Icon = SCHEME_ICONS[option]
              const id = `${idPrefix}-scheme-${option}`

              return (
                <div key={option} className="flex items-center gap-1.5">
                  <RadioGroupItem id={id} value={option} />
                  <Label
                    className="flex items-center gap-1 text-xs font-normal"
                    htmlFor={id}
                  >
                    <Icon
                      aria-hidden
                      className="size-3.5 text-muted-foreground"
                    />
                    {t(`schemes.${option}`)}
                  </Label>
                </div>
              )
            })}
          </RadioGroup>
        </div>

        <div className="border-t border-border pt-2.5">
          <p className="px-1 pb-2 text-xs font-semibold tracking-wide text-muted-foreground uppercase">
            {t('language')}
          </p>

          <ul className="flex flex-col">
            {locales.map((target) => {
              const isCurrent = target.code === current

              return (
                <li key={target.code}>
                  <Link
                    aria-current={isCurrent ? 'true' : undefined}
                    className={cn(
                      'flex items-center gap-2.5 rounded-md p-1.5 text-sm transition-colors hover:bg-accent',
                      isCurrent && 'font-medium',
                    )}
                    href={swapLocaleInPath(locales, pathname, target.code)}
                    hrefLang={target.code}
                    lang={target.code}
                    onClick={() => {
                      setOpen(false)
                      if (user && current && !isCurrent) {
                        writePending({
                          from: current,
                          previous: user.preferredLocale ?? null,
                          to: target.code,
                          userId: String(user.id),
                        })
                      }
                    }}
                  >
                    <span
                      aria-hidden="true"
                      className="flex size-6 shrink-0 items-center justify-center rounded-sm border border-border text-[0.6875rem] leading-none font-medium text-muted-foreground"
                      dir="auto"
                      lang={target.code}
                    >
                      {target.badge ?? target.code.toUpperCase()}
                    </span>
                    <span
                      className="min-w-0 flex-1 truncate"
                      dir="auto"
                      lang={target.code}
                    >
                      {target.label}
                    </span>
                    {isCurrent && (
                      <Check aria-hidden className="size-4 shrink-0" />
                    )}
                  </Link>
                </li>
              )
            })}
          </ul>
        </div>
      </PopoverContent>
    </Popover>
  )
}
