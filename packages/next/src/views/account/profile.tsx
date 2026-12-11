import { defaultCountry } from '@pravahaone/core/lib'
import { ProfileClient } from '@pravahaone/next/profile'
import { memberPolicy } from '@pravahaone/payload-profile/account'
import { tierLabelIn } from '@pravahaone/payload-profile/lib'
import { gendersOf, profileOptions } from '@pravahaone/payload-profile/options'

import type { ViewArgs } from '../shared/args'
import { localeIn, pravahaOf } from '../shared/site'

/**
 * The account's first tab. The member policy and the default country are
 * read on the server and passed down: a compliance setting stays off the
 * public API, and the address components get the site's country only
 * through props. The site's tiers and genders go down with their labels in
 * the page's language; which ones the person holds is read from their own
 * account.
 */
export async function AccountPage({ config, params }: ViewArgs) {
  const locale = await localeIn(config, (await params).locale)
  const resolved = await config
  const policy = memberPolicy(resolved)
  const tiers = profileOptions(resolved).tiers.map(
    ({ label, parent, value }) => ({
      label: tierLabelIn(label, locale),
      ...(parent ? { parent } : {}),
      value,
    }),
  )

  return (
    <ProfileClient
      collectBirthdate={policy.collectBirthdate}
      defaultCountry={defaultCountry((await pravahaOf(config)).site.country)}
      genders={gendersOf(resolved, locale)}
      locale={locale}
      ageOfMajority={policy.ageOfMajority}
      tiers={tiers}
    />
  )
}
