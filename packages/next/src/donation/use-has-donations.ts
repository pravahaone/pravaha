'use client'

import { useLatestDonation } from '@pravahaone/payload-donation/client/react'

/**
 * Returns whether the member has a completed donation, and when the latest
 * was made, for the profile's enrichment checklist and the donor badge.
 * Only a completed donation counts: a failed or refunded one is neither
 * receipted nor thanked.
 *
 * Both are `null` while not known (loading, no user, a failed read), never
 * `false`, so a nudge never shows and then hides. The answer is keyed by
 * the member, so one for an earlier member is never shown. It is read on
 * the account page rather than stored on the user, since a field would run
 * the check on every read of every user.
 */
export const useHasDonations = (
  user: null | undefined | { id: number | string },
) => {
  const { data } = useLatestDonation(user?.id)
  return {
    hasDonations: data?.has ?? null,
    lastDonatedAt: data?.donatedAt ?? null,
  }
}
