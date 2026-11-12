import { defaultCountry } from '@pravahaone/core/env'
import { ProfileClient } from '@pravahaone/next/profile'
import { memberPolicy } from '@pravahaone/payload-profile/account'

import type { ViewArgs } from '../shared/args'
import { localeIn } from '../shared/site'

/**
 * The account's first tab. The member policy and the default country are
 * read on the server and handed down: a compliance setting stays off the
 * public API, and the address components reach an environment value only
 * through props.
 */
export async function AccountPage({ config, params }: ViewArgs) {
  const locale = await localeIn(config, (await params).locale)
  const policy = memberPolicy(await config)

  return (
    <ProfileClient
      collectBirthdate={policy.collectBirthdate}
      defaultCountry={defaultCountry()}
      locale={locale}
      ageOfMajority={policy.minimumAgeYears}
    />
  )
}
