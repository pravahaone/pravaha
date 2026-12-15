import type { ProfileBadge } from '@pravahaone/payload-profile/lib'

/**
 * Creates the donor badge on a member's own account page, earned by a
 * completed donation within the last `years`. Reads
 * `modules.donation.lastDonatedAt`, which the app supplies from
 * `useHasDonations`. Only the member sees it, since whether someone donated
 * is theirs to tell.
 */
export const createDonorBadge = ({
  years = 3,
}: { years?: number } = {}): ProfileBadge => ({
  id: 'donor',
  icon: 'heart-handshake',
  label: 'donation.badges.donor.label',
  description: 'donation.badges.donor.description',
  isEarned: ({ modules, now }) => {
    const last = modules.donation?.lastDonatedAt
    if (typeof last !== 'string') return false
    const since = new Date(now)
    since.setFullYear(since.getFullYear() - years)
    return new Date(last) >= since
  },
  values: () => ({ years }),
})

/** The donation module's profile badges, with the default window. */
export const DONATION_PROFILE_BADGES: readonly ProfileBadge[] = [
  createDonorBadge(),
]
