import { getDefaultCountry } from '@pravahaone/core/lib'
import {
  ReservationsSection,
  RegistrationsSection,
} from '@pravahaone/next/reservation'
import { getMemberPolicy } from '@pravahaone/payload-profile/account'
import {
  getReservationGenderOptions,
  getReservationOptions,
} from '@pravahaone/payload-reservation'

import type { ViewArgs } from '../shared/args'
import { requireLocale, loadPravahaConfig } from '../shared/site'
import { getSmsConsentWords } from '../shared/sms-consent'

/**
 * The account's tab of the member's reservations. The policy values and
 * the plugin's currency are read on the server and handed down; how
 * Stripe's page came back (`?checkout=`) the section reads in the
 * browser, the shell being static. The words of the site's consent box for
 * texts go down for the dialog that adds a phone number.
 */
export async function AccountReservationsPage({ config, params }: ViewArgs) {
  const locale = await requireLocale(config, (await params).locale)
  return (
    <ReservationsSection
      currency={getReservationOptions(await config).currency}
      defaultCountry={getDefaultCountry(
        (await loadPravahaConfig(config)).site.country,
      )}
      genders={getReservationGenderOptions(await config, locale)}
      locale={locale}
      ageOfMajority={getMemberPolicy(await config).ageOfMajority}
      smsConsent={getSmsConsentWords(await config, locale)}
    />
  )
}

/**
 * The account's tab of the member's registrations; the query (`?event=`,
 * `?checkout=`) the section reads in the browser, the shell being static.
 */
export async function AccountRegistrationsPage({ config, params }: ViewArgs) {
  const locale = await requireLocale(config, (await params).locale)
  return (
    <RegistrationsSection
      currency={getReservationOptions(await config).currency}
      genders={getReservationGenderOptions(await config, locale)}
      locale={locale}
      ageOfMajority={getMemberPolicy(await config).ageOfMajority}
    />
  )
}
