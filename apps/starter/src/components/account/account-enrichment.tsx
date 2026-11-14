'use client'

import type { ReactNode } from 'react'

import {
  DONATION_ENRICHMENT_ITEMS,
  DONATION_PROFILE_BADGES,
  useHasDonations,
} from '@pravahaone/next/donation'
import { AccountNudgesProvider } from '@pravahaone/next/profile'

/**
 * The one reading of what is outstanding on a member's account, with what
 * the donation module adds to the checklist and the profile badges. Mounted
 * around the header and the pages, because the avatar's number, the account
 * pages' box and the reminder all read it.
 */
export const AccountEnrichment = ({
  children,
  currentTermsVersion,
}: {
  children: ReactNode
  currentTermsVersion: null | string
}) => (
  <AccountNudgesProvider
    badges={DONATION_PROFILE_BADGES}
    currentTermsVersion={currentTermsVersion}
    items={DONATION_ENRICHMENT_ITEMS}
    useModules={useDonationFacts}
  >
    {children}
  </AccountNudgesProvider>
)

const useDonationFacts = (user: Parameters<typeof useHasDonations>[0]) => {
  const { hasDonations, lastDonatedAt } = useHasDonations(user)
  return { donation: { hasDonated: hasDonations, lastDonatedAt } }
}
