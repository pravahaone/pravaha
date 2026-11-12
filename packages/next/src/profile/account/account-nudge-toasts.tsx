'use client'

import { useEffect, useEffectEvent, useRef } from 'react'
import { usePathname, useRouter } from 'next/navigation'
import { useTranslations } from 'next-intl'

import { localeLabelOf, type SiteLocale } from '@pravahaone/core'
import { mayRemind, NUDGE_SNOOZE_MS } from '@pravahaone/payload-profile/lib'
import { toast } from '@pravahaone/ui/components/feedback/toast-region'
import { Button } from '@pravahaone/ui/components/ui/button'

import { useAccountNudges } from './account-nudges-context'

/** Returns the key that marks this browser session as reminded for a member. */
const remindedKey = (userId: number | string) =>
  `pravaha:account-nudges:reminded:${userId}`

const STEPS_TOAST = 'account-nudges-steps'

/**
 * The reminder outside the account area: once per browser session, a toast
 * pointing at what `AccountNudges` shows on the account pages. It never
 * fires inside the account area, where the box itself is on screen, and it
 * is never the only place any of this shows: the box holds it and the
 * avatar's number points at it.
 *
 * What is required (changed terms, a reset language) is always said. The
 * optional steps share one toast with two ways out: "remind me later" for a
 * week, "don't remind me" for good (`NudgeReminders`); closing it means
 * "not now", until the next session.
 *
 * It waits for the reading to stop changing for a moment before it fires,
 * since a module's facts have no "finished loading" signal (`null` is "not
 * yet known") and a toast fires once.
 */
export const AccountNudgeToasts = ({
  defaultLocale,
  locale,
  locales,
}: {
  defaultLocale: string
  locale: string
  locales: readonly SiteLocale[]
}) => {
  const t = useTranslations('profile.nudges.reminder')
  const {
    localeResetFrom,
    needsTerms,
    openOptional,
    reminders,
    setReminders,
    settled,
    user,
  } = useAccountNudges()
  const router = useRouter()
  const pathname = usePathname()
  const fired = useRef(false)

  const userId = user?.id
  const accountArea = `/${locale}/account`
  const inAccountArea =
    pathname === accountArea || pathname.startsWith(`${accountArea}/`)

  // The toasts read what is current when they show, so a change to what
  // they say does not restart the wait.
  const show = useEffectEvent((id: number | string) => {
    fired.current = true
    setSessionFlag(id)

    const goTo = (href: string) => () => router.push(href)

    if (needsTerms) {
      toast.warning(t('terms.title'), {
        action: {
          label: t('terms.action'),
          onClick: goTo(`${accountArea}#account-terms`),
        },
        description: t('terms.description'),
      })
    }

    if (localeResetFrom) {
      toast.warning(t('language.title'), {
        action: {
          label: t('language.action'),
          onClick: goTo(`${accountArea}/preferences#account-regional`),
        },
        description: t('language.description', {
          from: localeLabelOf(locales, localeResetFrom),
          to: localeLabelOf(locales, defaultLocale),
        }),
      })
    }

    if (openOptional > 0 && mayRemind(reminders, Date.now())) {
      toast(t('steps.title'), {
        action: {
          label: t('steps.action'),
          onClick: goTo(accountArea),
        },
        description: (
          <>
            {t('steps.description', { count: openOptional })}
            <span className="mt-1 flex flex-wrap gap-x-3">
              <Button
                className="h-auto p-0 text-xs"
                type="button"
                variant="link"
                onClick={() => {
                  setReminders({
                    mode: 'later',
                    until: Date.now() + NUDGE_SNOOZE_MS,
                  })
                  toast.dismiss(STEPS_TOAST)
                }}
              >
                {t('steps.later')}
              </Button>
              <Button
                className="h-auto p-0 text-xs"
                type="button"
                variant="link"
                onClick={() => {
                  setReminders({ mode: 'off' })
                  toast.dismiss(STEPS_TOAST)
                }}
              >
                {t('steps.never')}
              </Button>
            </span>
          </>
        ),
        // Long enough to read two choices; it still leaves on its own.
        duration: 12_000,
        id: STEPS_TOAST,
      })
    }
  })

  useEffect(() => {
    if (fired.current || !settled || !userId) return
    // The box on an account page is the reminder, and a better one.
    if (inAccountArea) setSessionFlag(userId)
    if (inAccountArea || sessionFlag(userId)) {
      fired.current = true
      return
    }

    const timer = setTimeout(() => show(userId), 800)
    return () => clearTimeout(timer)
  }, [inAccountArea, settled, userId])

  return null
}

// Storage throws in a private window; then every page load is a session.
const sessionFlag = (userId: number | string): boolean => {
  try {
    return window.sessionStorage.getItem(remindedKey(userId)) === '1'
  } catch {
    return false
  }
}

const setSessionFlag = (userId: number | string) => {
  try {
    window.sessionStorage.setItem(remindedKey(userId), '1')
  } catch {
    // Nothing to keep it in.
  }
}
