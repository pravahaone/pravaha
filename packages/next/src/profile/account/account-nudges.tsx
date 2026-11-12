'use client'

import { useEffect, useEffectEvent, useRef, useState } from 'react'
import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { useMutation } from '@tanstack/react-query'
import {
  ChevronDown,
  Circle,
  CircleCheck,
  ShieldAlert,
  Sparkles,
} from 'lucide-react'
import { useTranslations } from 'next-intl'

import { localeLabelOf, type SiteLocale } from '@pravahaone/core'
import { acceptTerms, saveAccount } from '@pravahaone/payload-profile/api'
import { useCurrentUser } from '@pravahaone/payload-profile/client/react'
import type { ProfileEnrichmentItem } from '@pravahaone/payload-profile/lib'
import { alertTone } from '@pravahaone/ui/components/alert-tone'
import { FormStatus } from '@pravahaone/ui/components/feedback/form-status'
import {
  Alert,
  AlertDescription,
  AlertTitle,
} from '@pravahaone/ui/components/ui/alert'
import { Button, buttonVariants } from '@pravahaone/ui/components/ui/button'
import {
  Card,
  CardAction,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@pravahaone/ui/components/ui/card'
import {
  Collapsible,
  CollapsibleContent,
  CollapsibleTrigger,
} from '@pravahaone/ui/components/ui/collapsible'
import { Progress } from '@pravahaone/ui/components/ui/progress'

import { useAccountNudges } from './account-nudges-context'

/**
 * What is outstanding on the account, above every account page: the two
 * things required of a member (changed terms, a reset language), each with
 * its own action, and the checklist of optional steps, done and not.
 *
 * It stands on every tab because it is a condition, not an event: a member
 * who came for their orders should still see that the terms changed, and a
 * toast cannot say so to someone who looked away. The number on the header's
 * avatar counts the same rows (`useAccountNudges`).
 *
 * The checklist is one collapsible card, open on the Profile tab and folded
 * to its heading and progress bar elsewhere, where it is not what the member came for. It renders
 * nothing once every step is done.
 *
 * An item whose target is on the Profile tab scrolls to it and focuses it
 * there (`goTo`); from another tab the action is a link to the Profile tab
 * with the target as its fragment, which this component acts on when the
 * page arrives.
 */
export const AccountNudges = ({
  defaultLocale,
  locale,
  locales,
  termsSlug,
}: {
  defaultLocale: string
  locale: string
  locales: readonly SiteLocale[]
  /** The published terms' slug; none until they are published, when nothing asks for acceptance either. */
  termsSlug: null | string
}) => {
  const t = useTranslations('profile.nudges')
  const { refresh } = useCurrentUser()
  const { checklist, localeResetFrom, needsTerms, user } = useAccountNudges()
  const [error, setError] = useState<null | string>(null)
  const [notice, setNotice] = useState<null | string>(null)

  // Posts to a dedicated endpoint rather than PATCHing the field: the terms
  // fields are admin-only so an acceptance cannot be forged, and the server
  // decides which version is being accepted.
  const accept = useMutation({
    mutationFn: () => acceptTerms(),
    onMutate: () => setError(null),
    onError: () => setError(t('terms.failed')),
    onSuccess: async ({ ok }) => {
      if (!ok) {
        setError(t('terms.failed'))
        return
      }
      setNotice(t('terms.accepted'))
      await refresh()
    },
  })

  // A direct PATCH, not a dedicated endpoint like `accept-terms`: there is
  // no server-side computation to protect, and `localeResetFrom` has no
  // field-level `access` override.
  const dismissLocaleReset = useMutation({
    mutationFn: (id: number | string) =>
      saveAccount(id, { localeResetFrom: null }),
    onMutate: () => setError(null),
    onError: () => setError(t('language.failed')),
    onSuccess: async ({ ok }) => {
      if (!ok) {
        setError(t('language.failed'))
        return
      }
      await refresh()
    },
  })

  if (!user) return null

  const showChecklist = checklist.some((row) => !row.complete)

  if (!needsTerms && !localeResetFrom && !showChecklist && !error && !notice) {
    return null
  }

  return (
    <div className="mb-8 flex flex-col gap-4">
      {needsTerms && (
        // `ShieldAlert` matches the account menu's "Review updated terms"
        // item: the same icon for the same fact told two ways.
        //
        // The action row repeats `AlertTitle`'s `col-start-2` trick instead
        // of using `AlertAction`, which is a slot for one small corner
        // control (`absolute top-2 end-2`), not a two-item row below the
        // description.
        <Alert className={alertTone.warning} id="account-terms">
          <ShieldAlert aria-hidden className="size-4" />
          <AlertTitle>{t('terms.title')}</AlertTitle>
          <AlertDescription>{t('terms.description')}</AlertDescription>
          <div className="mt-2 flex flex-wrap items-center gap-3 group-has-[>svg]/alert:col-start-2">
            {termsSlug ? (
              <Link
                className="text-sm underline"
                href={`/${locale}/legal/${termsSlug}`}
                rel="noopener noreferrer"
                target="_blank"
              >
                {t('terms.read')}
              </Link>
            ) : null}
            <Button
              disabled={accept.isPending}
              type="button"
              onClick={() => accept.mutate()}
            >
              {t('terms.accept')}
            </Button>
          </div>
        </Alert>
      )}

      {localeResetFrom && (
        // A one-time, dismissible notice rather than a silent reset. The
        // sign-in locale reconciliation is the only writer of
        // `localeResetFrom`.
        <Alert className={alertTone.warning} id="account-language-reset">
          <ShieldAlert aria-hidden className="size-4" />
          <AlertTitle>{t('language.title')}</AlertTitle>
          <AlertDescription>
            {t('language.description', {
              from: localeLabelOf(locales, localeResetFrom),
              to: localeLabelOf(locales, defaultLocale),
            })}
          </AlertDescription>
          <div className="mt-2 flex flex-wrap items-center gap-3 group-has-[>svg]/alert:col-start-2">
            <Link
              className="text-sm underline"
              href={`/${locale}/account/preferences#account-regional`}
            >
              {t('language.choose')}
            </Link>
            <Button
              disabled={dismissLocaleReset.isPending}
              type="button"
              onClick={() => dismissLocaleReset.mutate(user.id)}
            >
              {t('language.dismiss')}
            </Button>
          </div>
        </Alert>
      )}

      <FormStatus error={error} notice={notice} />

      {showChecklist && <Checklist locale={locale} />}
    </div>
  )
}

const Checklist = ({ locale }: { locale: string }) => {
  const t = useTranslations()
  const { checklist, reminders, setReminders } = useAccountNudges()
  const pathname = usePathname()

  const profileTab = `/${locale}/account`
  const onProfileTab = pathname === profileTab

  // Open where the steps are, folded where the member came for something
  // else; their own choice outlasts a change of tab.
  const [chosen, setChosen] = useState<boolean | null>(null)
  const expanded = chosen ?? onProfileTab

  const done = checklist.filter((row) => row.complete).length

  // Arriving on the Profile tab from another tab's action: the fragment
  // names the target. The page renders after the session resolves, so the
  // target is waited for. Once per arrival: the
  // checklist is read as it stands, and its changing must not reopen a
  // dialog.
  const isChecklistTarget = useEffectEvent((targetId: string) =>
    checklist.some((row) => row.item.targetId === targetId),
  )

  useEffect(() => {
    if (!onProfileTab) return
    const targetId = window.location.hash.slice(1)
    if (!isChecklistTarget(targetId)) return

    return goToWhenThere(targetId, () =>
      window.history.replaceState(null, '', window.location.pathname),
    )
  }, [onProfileTab])

  const progress = t('profile.nudges.checklist.progress', {
    done,
    total: checklist.length,
  })

  return (
    <Collapsible
      id="account-checklist"
      open={expanded}
      render={<Card size="sm" />}
      onOpenChange={(open) => setChosen(open)}
    >
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <Sparkles aria-hidden className="size-4" />
          {t('profile.nudges.checklist.title')}
        </CardTitle>
        <CardDescription>{progress}</CardDescription>
        <CardAction>
          <CollapsibleTrigger
            render={<Button size="sm" type="button" variant="ghost" />}
          >
            {expanded
              ? t('profile.nudges.checklist.hide')
              : t('profile.nudges.checklist.show')}
            <ChevronDown
              aria-hidden
              className={expanded ? 'size-4 rotate-180' : 'size-4'}
            />
          </CollapsibleTrigger>
        </CardAction>
        {/* The bar repeats the sentence above it, which is what it says to
            a screen reader too. */}
        <Progress
          aria-label={t('profile.nudges.checklist.title')}
          className="col-span-full"
          getAriaValueText={() => progress}
          max={checklist.length}
          value={done}
        />
      </CardHeader>

      <CollapsibleContent
        render={<CardContent className="flex flex-col gap-4" />}
      >
        <p className="text-sm text-muted-foreground">
          {t('profile.nudges.checklist.intro')}
        </p>

        <ul className="flex flex-col gap-3">
          {checklist.map(({ complete, item }) => (
            <li
              key={item.id}
              className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2"
            >
              <span className="flex min-w-0 flex-1 items-start gap-2 text-sm">
                {complete ? (
                  <CircleCheck
                    aria-label={t('profile.nudges.checklist.done')}
                    className="mt-0.5 size-4 shrink-0 text-success"
                    role="img"
                  />
                ) : (
                  <Circle
                    aria-label={t('profile.nudges.checklist.open')}
                    className="mt-0.5 size-4 shrink-0 text-muted-foreground"
                    role="img"
                  />
                )}
                <span className="min-w-0">
                  <span
                    className={
                      complete
                        ? 'text-muted-foreground'
                        : 'font-medium text-foreground'
                    }
                  >
                    {t(item.title as Parameters<typeof t>[0])}
                  </span>
                  {!complete && (
                    <span className="block text-muted-foreground">
                      {t(item.description as Parameters<typeof t>[0])}
                    </span>
                  )}
                </span>
              </span>

              {!complete && (
                <ItemAction
                  item={item}
                  label={t(item.actionLabel as Parameters<typeof t>[0])}
                  locale={locale}
                  onProfileTab={onProfileTab}
                />
              )}
            </li>
          ))}
        </ul>

        {/*
            Turning reminders off silences the reminder outside the account
            area and takes these steps off the avatar's number. The card
            stays: it is where a member who changes their mind looks.
          */}
        <p className="flex flex-wrap items-center gap-x-2 text-xs text-muted-foreground">
          {reminders.mode === 'off' ? (
            <>
              {t('profile.nudges.reminders.isOff')}
              <Button
                className="h-auto p-0 text-xs"
                type="button"
                variant="link"
                onClick={() => setReminders({ mode: 'on' })}
              >
                {t('profile.nudges.reminders.turnOn')}
              </Button>
            </>
          ) : (
            <Button
              className="h-auto p-0 text-xs"
              type="button"
              variant="link"
              onClick={() => setReminders({ mode: 'off' })}
            >
              {t('profile.nudges.reminders.turnOff')}
            </Button>
          )}
        </p>
      </CollapsibleContent>
    </Collapsible>
  )
}

const ItemAction = ({
  item,
  label,
  locale,
  onProfileTab,
}: {
  item: ProfileEnrichmentItem
  label: string
  locale: string
  onProfileTab: boolean
}) => {
  // The page watch a click started, stopped by the next click or on
  // unmount rather than left to run out.
  const watching = useRef<(() => void) | null>(null)
  useEffect(() => () => watching.current?.(), [])

  if (item.targetId && onProfileTab && !item.href) {
    const targetId = item.targetId
    return (
      <Button
        size="sm"
        type="button"
        variant="outline"
        onClick={() => {
          watching.current?.()
          watching.current = goToWhenThere(targetId)
        }}
      >
        {label}
      </Button>
    )
  }

  const href = item.href
    ? item.href(locale)
    : `/${locale}/account#${item.targetId ?? ''}`

  return (
    <Link
      className={buttonVariants({ size: 'sm', variant: 'outline' })}
      href={href}
    >
      {label}
    </Link>
  )
}

/** How long a step waits for its target to render before giving up. */
const TARGET_WAIT_MS = 10_000

/**
 * Calls `goTo` now, or as soon as the target is on the page: the checklist
 * shows once the member is known, and the card it points at may render
 * later, after the library's own session read. Watches the page for up to
 * `TARGET_WAIT_MS`, then calls `done`; the returned function stops it.
 */
const goToWhenThere = (targetId: string, done?: () => void): (() => void) => {
  if (goTo(targetId)) {
    done?.()
    return () => {}
  }
  const stop = () => {
    observer.disconnect()
    clearTimeout(timer)
  }
  const observer = new MutationObserver(() => {
    if (!goTo(targetId)) return
    stop()
    done?.()
  })
  const timer = setTimeout(() => {
    stop()
    done?.()
  }, TARGET_WAIT_MS)
  observer.observe(document.body, {
    attributeFilter: ['disabled', 'id'],
    childList: true,
    subtree: true,
  })
  return stop
}

/**
 * Brings a target on this page into view and focuses it: a control (the
 * addresses card's "Add address") is focused itself, and a card its first
 * empty labeled input (one with an `id`, which a loading placeholder lacks),
 * else its first: on the name step's profile card, the first name part
 * still missing, not the name shown above them. False when the target, or
 * that input, is not on the page yet, or the control takes no focus.
 */
const goTo = (targetId: string): boolean => {
  const target = document.getElementById(targetId)
  if (!target) return false
  const inputs = [...target.querySelectorAll<HTMLInputElement>('input[id]')]
  const input = target.matches('button, input')
    ? target
    : (inputs.find(({ value }) => !value) ?? inputs[0])
  if (!input) return false
  input.scrollIntoView({ behavior: 'smooth', block: 'center' })
  input.focus()
  // A field still disabled while its card loads takes no focus yet.
  return document.activeElement === input
}
