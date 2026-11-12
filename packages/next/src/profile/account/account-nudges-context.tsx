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

import {
  useCurrentUser,
  useEnrollmentEligibility,
} from '@pravahaone/payload-profile/client/react'
import {
  countOutstandingNudges,
  getEarnedProfileBadges,
  getProfileEnrichmentChecklist,
  needsTermsAcceptance,
  nudgeRemindersKey,
  parseNudgeReminders,
  PROFILE_BADGES,
  PROFILE_ENRICHMENT_ITEMS,
  type NudgeReminders,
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
  /** The optional steps this member is eligible for, done and not. */
  checklist: { complete: boolean; item: ProfileEnrichmentItem }[]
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

/**
 * One reading of what is outstanding on the signed-in member's account, for
 * everything that shows it: the number on the header's avatar, the box on
 * the account pages and the reminder outside them, so the three agree.
 * Mount it once around the site header and the pages.
 *
 * Other modules add checklist items and the facts they depend on:
 * `useModules` runs as a hook with the signed-in member (null while
 * loading) and returns facts keyed by module (`{ donation: { hasDonated }
 * }`), which an item's `isEligible` and a `ProfileBadge` read from
 * `ctx.modules`. The facts cost requests and this is mounted on every page,
 * so they wait for the browser to be idle and are made once per page load,
 * not per navigation.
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
  const idle = useIdle()
  const asked = idle ? user : null
  const { eligibility } = useEnrollmentEligibility(asked)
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
    setRemindersState(parseNudgeReminders(read(nudgeRemindersKey(userId))))
  }

  const setReminders = useCallback(
    (next: NudgeReminders) => {
      setRemindersState(next)
      if (userId !== undefined) {
        write(nudgeRemindersKey(userId), JSON.stringify(next))
      }
    },
    [userId],
  )

  const value = useMemo<AccountNudges>(() => {
    const checklist = user
      ? getProfileEnrichmentChecklist(
          { eligibility, modules: modules ?? {}, user },
          [...PROFILE_ENRICHMENT_ITEMS, ...items],
        )
      : []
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
      settled: Boolean(user) && eligibility !== null,
      user,
    }
  }, [
    badges,
    currentTermsVersion,
    eligibility,
    items,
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

// Storage throws in a private window and when site data is blocked; a
// preference that cannot be kept is one nobody stated.
const read = (key: string): null | string => {
  try {
    return window.localStorage.getItem(key)
  } catch {
    return null
  }
}

const write = (key: string, value: string) => {
  try {
    window.localStorage.setItem(key, value)
  } catch {
    // Kept for this page only.
  }
}
