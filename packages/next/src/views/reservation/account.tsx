import { defaultCountry } from '@pravahaone/core/lib'
import {
  ReservationsSection,
  RegistrationsSection,
} from '@pravahaone/next/reservation'
import { memberPolicy } from '@pravahaone/payload-profile/account'
import {
  reservationGendersOf,
  reservationOptions,
} from '@pravahaone/payload-reservation'

import type { ViewArgs } from '../shared/args'
import { localeIn, pravahaOf } from '../shared/site'

/**
 * The account's tab of the member's reservations. The policy values and
 * the plugin's currency are read on the server and handed down; how
 * Stripe's page came back (`?checkout=`) the section reads in the
 * browser, the shell being static.
 */
export async function AccountReservationsPage({ config, params }: ViewArgs) {
  const locale = await localeIn(config, (await params).locale)
  return (
    <ReservationsSection
      currency={reservationOptions(await config).currency}
      defaultCountry={defaultCountry((await pravahaOf(config)).site.country)}
      genders={reservationGendersOf(await config, locale)}
      locale={locale}
      ageOfMajority={memberPolicy(await config).ageOfMajority}
    />
  )
}

/**
 * The account's tab of the member's registrations; the query (`?event=`,
 * `?checkout=`) the section reads in the browser, the shell being static.
 */
export async function AccountRegistrationsPage({ config, params }: ViewArgs) {
  const locale = await localeIn(config, (await params).locale)
  return (
    <RegistrationsSection
      currency={reservationOptions(await config).currency}
      genders={reservationGendersOf(await config, locale)}
      locale={locale}
      ageOfMajority={memberPolicy(await config).ageOfMajority}
    />
  )
}
