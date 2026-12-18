import { getServerUrl } from '@pravahaone/core/env'
import {
  DonationsSection,
  RecurringDonationGate,
  RecurringDonationSection,
} from '@pravahaone/next/donation'
import { DeleteAccountClient } from '@pravahaone/next/profile'
import { getDonationOptions } from '@pravahaone/payload-donation'
import { getProfileOptions } from '@pravahaone/payload-profile/options'

import type { ViewArgs } from '../shared/args'
import { requireLocale, loadPravahaConfig } from '../shared/site'

/** The account's tab of the member's donations, recurring and one-off. */
export async function AccountDonationsPage({ config, params }: ViewArgs) {
  const locale = await requireLocale(config, (await params).locale)
  const { site } = await loadPravahaConfig(config)
  return (
    <div className="flex flex-col gap-8">
      <RecurringDonationSection locale={locale} />
      <DonationsSection
        defaultLocale={site.defaultLocale}
        letterFonts={getDonationOptions(await config).letter.fonts}
        siteUrl={getServerUrl()}
      />
    </div>
  )
}

/**
 * The profile module's page for closing the account, on a site that takes
 * donations: the reason stands in its place while a recurring donation
 * runs.
 */
export async function AccountDeleteAccountWithDonationsPage({
  config,
  params,
}: ViewArgs) {
  const locale = await requireLocale(config, (await params).locale)
  return (
    <RecurringDonationGate
      accountPath={getDonationOptions(await config).accountPath}
      locale={locale}
    >
      <DeleteAccountClient
        eraseAfterWindow={
          getProfileOptions(await config).recovery.eraseAfterWindow
        }
        locale={locale}
      />
    </RecurringDonationGate>
  )
}
