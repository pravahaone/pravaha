import type { ProfileEnrichmentItem } from '@pravahaone/payload-profile/lib'

/**
 * The donation module's profile enrichment items. A card's billing address
 * does not always give a mailing address, and the annual receipt needs one,
 * so a donor without a name and a primary address is nudged; nobody else
 * is. The text is message keys.
 */
export const DONATION_ENRICHMENT_ITEMS: readonly ProfileEnrichmentItem[] = [
  {
    id: 'donor-address',
    title: 'donation.enrichment.donorAddress.title',
    description: 'donation.enrichment.donorAddress.description',
    actionLabel: 'donation.enrichment.donorAddress.action',
    // The address section's add button.
    targetId: 'account-addresses-add',
    isComplete: ({ user }) =>
      Boolean(user.givenName?.trim() || user.familyName?.trim()) &&
      Boolean(
        user.addresses?.some(
          (address: { isPrimary?: boolean | null }) => address.isPrimary,
        ),
      ),
    isEligible: ({ modules }) => modules.donation?.hasDonated === true,
  },
]
