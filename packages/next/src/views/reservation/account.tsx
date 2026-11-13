import { defaultCountry } from '@pravahaone/core/env'
import {
  ReservationsSection,
  RegistrationsSection,
} from '@pravahaone/next/reservation'
import { memberPolicy } from '@pravahaone/payload-profile/account'
import { reservationOptions } from '@pravahaone/payload-reservation'

import type { ViewArgs } from '../shared/args'
import { localeIn } from '../shared/site'

/**
 * The account's tab of the member's reservations. The policy values and
 * the plugin's currency are read on the server and handed down; how
 * Stripe's page came back (`?checkout=`) the section reads in the
 * browser, the shell being static.
 */
export async function AccountReservationsPage({ config, params }: ViewArgs) {
  return (
    <ReservationsSection
      currency={reservationOptions(await config).currency}
      defaultCountry={defaultCountry()}
      locale={await localeIn(config, (await params).locale)}
      ageOfMajority={memberPolicy(await config).minimumAgeYears}
    />
  )
}

/**
 * The account's tab of the member's registrations; the query (`?event=`,
 * `?checkout=`) the section reads in the browser, the shell being static.
 */
export async function AccountRegistrationsPage({ config, params }: ViewArgs) {
  return (
    <RegistrationsSection
      currency={reservationOptions(await config).currency}
      locale={await localeIn(config, (await params).locale)}
      ageOfMajority={memberPolicy(await config).minimumAgeYears}
    />
  )
}
