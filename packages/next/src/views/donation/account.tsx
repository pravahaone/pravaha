import {
  DonationsSection,
  RecurringDonationHold,
  RecurringDonationSection,
} from '@pravahaone/next/donation'
import { DeleteAccountClient } from '@pravahaone/next/profile'
import { donationOptions } from '@pravahaone/payload-donation'
import { profileOptions } from '@pravahaone/payload-profile/options'

import type { ViewArgs } from '../shared/args'
import { localeIn, pravahaOf } from '../shared/site'

/** The account's tab of the member's gifts, recurring and one-off. */
export async function AccountDonationsPage({ config, params }: ViewArgs) {
  const locale = await localeIn(config, (await params).locale)
  const { site } = await pravahaOf(config)
  return (
    <div className="flex flex-col gap-8">
      <RecurringDonationSection locale={locale} />
      <DonationsSection
        defaultLocale={site.defaultLocale}
        letterFonts={donationOptions(await config).letter.fonts}
      />
    </div>
  )
}

/**
 * The profile module's page for closing the account, on a site that takes
 * donations: the reason stands in its place while a recurring donation
 * runs.
 */
export async function AccountDeleteAccountPage({ config, params }: ViewArgs) {
  const locale = await localeIn(config, (await params).locale)
  return (
    <RecurringDonationHold locale={locale}>
      <DeleteAccountClient
        eraseAfterWindow={
          profileOptions(await config).recovery.eraseAfterWindow
        }
        locale={locale}
      />
    </RecurringDonationHold>
  )
}
