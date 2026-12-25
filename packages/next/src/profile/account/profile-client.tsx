'use client'

import type { ReactNode } from 'react'
import { useTranslations } from 'next-intl'

import type { CountryCode } from '@pravahaone/core/lib'
import {
  getMostSpecificTiers,
  type TierLabel,
} from '@pravahaone/payload-profile/lib'
import { SettingsCard } from '@pravahaone/ui/components/layout/settings-card'

import { AuthUIProvider } from '../auth-ui/auth-ui-provider'
import { useNameFields } from '../auth-ui/use-name-fields'
import { UserProfile } from '../better-auth-ui/components/auth/settings/account/user-profile'
import { MemberAvatar } from '../member-avatar'
import { AccountGate, useAccountUser } from './account-gate'
import { AddressSection } from './address-section'
import { BirthdateSection } from './birthdate-section'
import { EmailManagementSection } from './email-management-section'
import { MergeAccountsSection } from './merge-accounts-section'
import type { SmsConsentWords } from './phone-dialog'
import { PhoneSection } from './phone-section'
import { ProfileBadges } from './profile-badges'
import { RelatedPeopleSection } from './related-people-section'

/**
 * The Profile tab: identity, contact information and email. Email lives
 * here rather than on the Security tab, since an address is how people
 * reach a person, not mainly a security control. The name and its parts
 * are edited on better-auth-ui's profile card through `/update-user`. What
 * is outstanding on the account is shown by `AccountNudges` above every
 * tab. The hooks that need a user run in `ProfileContent`, so they are
 * never called conditionally.
 */
export const ProfileClient = (props: {
  /** Whether the site takes an uploaded picture (`avatars.upload`). */
  avatarUpload?: boolean
  collectBirthdate: boolean
  defaultCountry: CountryCode
  /** The site's genders in the page's language, offered on the profile card. */
  genders: readonly { label: string; value: string }[]
  locale: string
  ageOfMajority: number
  /** The site's consent box for texts (`sms.consent`); none where it asks none. */
  smsConsent?: SmsConsentWords
  /**
   * The site's tiers, labeled in the page's language; none where it lists none.
   */
  tiers?: readonly TierLabel[]
}) => (
  <AccountGate locale={props.locale}>
    <ProfileAuthUI genders={props.genders} locale={props.locale}>
      <ProfileContent {...props} />
    </ProfileAuthUI>
  </AccountGate>
)

/** The library's provider, carrying the name parts the profile card edits. */
const ProfileAuthUI = ({
  children,
  genders,
  locale,
}: {
  children: ReactNode
  genders: readonly { label: string; value: string }[]
  locale: string
}) => {
  const { user } = useAccountUser()
  const nameFields = useNameFields(false, user.honorificPrefix, genders)
  return (
    <AuthUIProvider additionalFields={nameFields} locale={locale}>
      {children}
    </AuthUIProvider>
  )
}

const ProfileContent = ({
  avatarUpload = false,
  collectBirthdate,
  defaultCountry,
  locale,
  ageOfMajority,
  smsConsent,
  tiers = [],
}: {
  avatarUpload?: boolean
  collectBirthdate: boolean
  defaultCountry: CountryCode
  locale: string
  ageOfMajority: number
  smsConsent?: SmsConsentWords
  tiers?: readonly TierLabel[]
}) => {
  const t = useTranslations('profile.details')
  const { refresh, user } = useAccountUser()

  // A stored pronoun code is shown through its message; a code with no
  // message shows nothing rather than the raw code.
  const pronounsKey = `pronouns.${user.pronouns ?? ''}`
  const pronounsLabel =
    user.pronouns && t.has(pronounsKey) ? t(pronounsKey) : null
  // Each tier the person holds that no other they hold implies: a
  // coordinator reads "Coordinator", not "Coordinator, Volunteer".
  const held = getMostSpecificTiers(
    (user as { tiers?: null | string[] }).tiers ?? [],
    tiers,
  )

  return (
    <div className="flex flex-col gap-8">
      {/*
        Avatar and name in one card; the name is edited on the profile card
        below.
      */}
      <SettingsCard id="account-details" title={t('title')}>
        <div className="flex items-start gap-4">
          <div className="shrink-0">
            <MemberAvatar
              className="data-[size=lg]:size-16"
              size="lg"
              user={user}
            />
          </div>

          <div className="flex flex-1 flex-col gap-3">
            {/* Labeled `Field: value` lines. */}
            <div className="flex flex-wrap items-center gap-2">
              <p className="text-sm">
                <span className="opacity-70">{t('fullName')}</span>{' '}
                {user.name ? (
                  <>
                    <strong>{user.name}</strong>
                    {/*
                      Display only: pronouns are composed at render and never
                      written into `user.name`, which system emails and other
                      places show bare.
                    */}
                    {pronounsLabel ? (
                      <span className="opacity-70"> ({pronounsLabel})</span>
                    ) : null}
                  </>
                ) : (
                  <span className="opacity-70">{t('notSet')}</span>
                )}
              </p>
              {held.length > 0 ? (
                <p className="text-sm">
                  <span className="opacity-70">{t('tiers')}</span>{' '}
                  <strong>{held.join(', ')}</strong>
                </p>
              ) : null}
            </div>

            <ProfileBadges />
          </div>
        </div>
      </SettingsCard>

      {/*
        The library's card draws its control for a picture whatever the site
        takes, and has no option for it. Where the site takes no uploaded
        picture, the control would only fail, so its field is hidden from
        here; the card stays the library's, whole.
      */}
      <div
        className={
          avatarUpload
            ? undefined
            : '[&_[data-slot=field]:has(>input[type=file])]:hidden'
        }
        id="account-name"
      >
        <UserProfile />
      </div>

      {collectBirthdate ? (
        <BirthdateSection
          ageOfMajority={ageOfMajority}
          onChanged={refresh}
          user={user}
        />
      ) : null}

      <EmailManagementSection userId={user.id} />

      <AddressSection
        defaultCountry={defaultCountry}
        locale={locale}
        onChanged={refresh}
        user={user}
      />

      <PhoneSection consent={smsConsent} onChanged={refresh} user={user} />

      <RelatedPeopleSection />

      <MergeAccountsSection />
    </div>
  )
}
