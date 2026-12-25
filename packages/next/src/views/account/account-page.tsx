import { getDefaultCountry } from '@pravahaone/core/lib'
import { ProfileClient } from '@pravahaone/next/profile'
import { getMemberPolicy } from '@pravahaone/payload-profile/account'
import { getTierLabel } from '@pravahaone/payload-profile/lib'
import {
  getProfileGenderOptions,
  getProfileOptions,
} from '@pravahaone/payload-profile/options'

import type { ViewArgs } from '../shared/args'
import { requireLocale, loadPravahaConfig } from '../shared/site'
import { getSmsConsentWords } from '../shared/sms-consent'

/**
 * The account's first tab. The member policy and the default country are
 * read on the server and passed down: a compliance setting stays off the
 * public API, and the address components get the site's country only
 * through props. The site's tiers and genders go down with their labels in
 * the page's language; which ones the person holds is read from their own
 * account. Whether the site takes an uploaded picture goes down too, and
 * the words of its consent box for texts.
 */
export async function AccountPage({ config, params }: ViewArgs) {
  const locale = await requireLocale(config, (await params).locale)
  const resolved = await config
  const policy = getMemberPolicy(resolved)
  const profile = getProfileOptions(resolved)
  const tiers = profile.tiers.map(({ label, parent, value }) => ({
    label: getTierLabel(label, locale),
    ...(parent ? { parent } : {}),
    value,
  }))

  return (
    <ProfileClient
      avatarUpload={profile.avatars.upload}
      collectBirthdate={policy.collectBirthdate}
      defaultCountry={getDefaultCountry(
        (await loadPravahaConfig(config)).site.country,
      )}
      genders={getProfileGenderOptions(resolved, locale)}
      locale={locale}
      ageOfMajority={policy.ageOfMajority}
      smsConsent={getSmsConsentWords(resolved, locale)}
      tiers={tiers}
    />
  )
}
