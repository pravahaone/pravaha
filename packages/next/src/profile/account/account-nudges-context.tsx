'use client'

import {
  createContext,
  use,
  useCallback,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react'
import { useLocale } from 'next-intl'

import { readStored, writeStored } from '@pravahaone/core/api'
import {
  useCurrentUser,
  useOptionalSteps,
} from '@pravahaone/payload-profile/client/react'
import {
  buildOptionalSteps,
  countOutstandingNudges,
  getEarnedProfileBadges,
  needsTermsAcceptance,
  buildNudgeRemindersKey,
  parseNudgeReminders,
  PROFILE_BADGES,
  type NudgeReminders,
  type OptionalStep,
  type ProfileBadge,
  type ProfileBadgeContext,
  type ProfileEnrichmentContext,
  type ProfileEnrichmentItem,
} from '@pravahaone/payload-profile/lib'
import type { User } from '@pravahaone/payload-profile/types'

import { ROLE_BADGES } from './role-badges'

type AccountNudges = {
  /**
   * The badges the member has earned, each with its messages' arguments.
   */
  badges: { badge: ProfileBadge; values: Record<string, number | string> }[]
  /**
   * The optional steps this member is eligible for, done and not, in the
   * one order every surface shows.
   */
  checklist: { complete: boolean; item: ProfileEnrichmentItem }[]
  /**
   * The first step still open, which the avatar menu, the reminder and the
   * welcome mail all name; null once every step is done.
   */
  firstOpen: null | OptionalStep
  /** The language their preference was reset from, when it was. */
  localeResetFrom: null | string
  /** Whether the published terms are a version they have not accepted. */
  needsTerms: boolean
  /** How many optional steps are not done. */
  openOptional: number
  /** The number the avatar shows. */
  outstanding: number
  reminders: NudgeReminders
  setReminders: (reminders: NudgeReminders) => void
  /**
   * Whether the facts the checklist is made from have been asked for, so a
   * one-time reader (the reminder) does not speak from half of them.
   */
  settled: boolean
  user: null | User
}

const NudgesContext = createContext<AccountNudges | null>(null)

/** A step as the checklist's rows carry it, its answers already given. */
const toItem = (step: OptionalStep): ProfileEnrichmentItem => ({
  id: step.id,
  title: step.title,
  description: step.description,
  actionLabel: step.actionLabel,
  ...(step.targetId ? { targetId: step.targetId } : { href: () => step.href }),
  isComplete: () => step.complete,
  isEligible: () => true,
})

/**
 * One reading of what is outstanding on the signed-in member's account, for
 * everything that shows it: the number on the header's avatar, the box on
 * the account pages and the reminder outside them, so the three agree.
 * Mount it once around the site header and the pages.
 *
 * The optional steps are the server's answer (`useOptionalSteps`), the one
 * a mail and an app read too, so every surface names the same first open
 * step. Other modules add checklist items and the facts they depend on,
 * which follow the server's rows in the order given: `useModules` runs as a
 * hook with the signed-in member (null while loading) and returns facts
 * keyed by module (`{ donation: { hasDonated } }`), which an item's
 * `isEligible` and a `ProfileBadge` read from `ctx.modules`. The reads cost
 * requests and this is mounted on every page, so they wait for the browser
 * to be idle and are made once per page load, not per navigation.
 */
export const AccountNudgesProvider = ({
  badges = [],
  children,
  currentTermsVersion,
  items = [],
  useModules,
}: {
  badges?: readonly ProfileBadge[]
  children: ReactNode
  /** Version of the published terms; null when nothing is published. */
  currentTermsVersion?: null | string
  items?: readonly ProfileEnrichmentItem[]
  useModules?: (user: null | User) => ProfileEnrichmentContext['modules']
}) => {
  const { user } = useCurrentUser()
  const locale = useLocale()
  const idle = useIdle()
  const asked = idle ? user : null
  const { steps: answer } = useOptionalSteps(asked, locale)
  const eligibility = answer?.eligibility ?? null
  const modules = useModules?.(asked)
  const [reminders, setRemindersState] = useState<NudgeReminders>({
    mode: 'on',
  })

  // The member's stored choice, read once per member as they become known:
  // during render, beside the state it sets, so the first paint with a
  // member already carries it.
  const userId = user?.id
  const [remindersOf, setRemindersOf] = useState<typeof userId>(undefined)
  if (userId !== undefined && userId !== remindersOf) {
    setRemindersOf(userId)
    // A choice that storage could not keep reads as one nobody stated.
    setRemindersState(
      parseNudgeReminders(readStored('local', buildNudgeRemindersKey(userId))),
    )
  }

  const setReminders = useCallback(
    (next: NudgeReminders) => {
      setRemindersState(next)
      if (userId !== undefined) {
        writeStored(
          'local',
          buildNudgeRemindersKey(userId),
          JSON.stringify(next),
        )
      }
    },
    [userId],
  )

  const value = useMemo<AccountNudges>(() => {
    // Nothing until the server has answered: a list that grew a moment
    // later would name one first step and then another.
    const steps =
      user && answer
        ? [
            ...answer.steps,
            ...buildOptionalSteps(
              { eligibility, modules: modules ?? {}, user },
              locale,
              items,
            ).steps,
          ]
        : []
    const checklist = steps.map((step) => ({
      complete: step.complete,
      item: toItem(step),
    }))
    const openOptional = checklist.filter((row) => !row.complete).length
    const badgeContext: null | ProfileBadgeContext = user
      ? {
          checklistComplete: checklist.length > 0 && openOptional === 0,
          eligibility,
          modules: modules ?? {},
          // oxlint-disable-next-line react/purity -- this render's moment is the one meant
          now: new Date(),
          user,
        }
      : null
    const needsTerms = needsTermsAcceptance(user, currentTermsVersion)
    const localeResetFrom = user?.localeResetFrom ?? null

    return {
      badges: badgeContext
        ? getEarnedProfileBadges(badgeContext, [
            ...ROLE_BADGES,
            ...PROFILE_BADGES,
            ...badges,
          ]).map((badge) => ({
            badge,
            values: badge.values?.(badgeContext) ?? {},
          }))
        : [],
      checklist,
      firstOpen: steps.find((step) => !step.complete) ?? null,
      localeResetFrom,
      needsTerms,
      openOptional,
      outstanding: countOutstandingNudges({
        openOptional,
        reminders,
        required: Number(needsTerms) + Number(Boolean(localeResetFrom)),
      }),
      reminders,
      setReminders,
      settled: Boolean(user) && answer !== undefined,
      user,
    }
  }, [
    answer,
    badges,
    currentTermsVersion,
    eligibility,
    items,
    locale,
    modules,
    reminders,
    setReminders,
    user,
  ])

  return <NudgesContext value={value}>{children}</NudgesContext>
}

/** Returns the shared reading; throws outside `AccountNudgesProvider`. */
export const useAccountNudges = (): AccountNudges => {
  const nudges = use(NudgesContext)
  if (!nudges) {
    throw new Error(
      'useAccountNudges() must be used inside <AccountNudgesProvider>.',
    )
  }
  return nudges
}

const useIdle = (): boolean => {
  const [idle, setIdle] = useState(false)
  useEffect(() => {
    if (typeof window.requestIdleCallback === 'function') {
      const handle = window.requestIdleCallback(() => setIdle(true), {
        timeout: 2000,
      })
      return () => window.cancelIdleCallback(handle)
    }
    // Safari has no `requestIdleCallback`.
    const timer = setTimeout(() => setIdle(true), 200)
    return () => clearTimeout(timer)
  }, [])
  return idle
}
