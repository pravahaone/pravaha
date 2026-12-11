'use client'

import type { ReactNode } from 'react'
import { useTranslations } from 'next-intl'

import type { CountryCode } from '@pravahaone/core/lib'
import {
  avatarImageSrc,
  mostSpecificTiers,
  type TierLabel,
} from '@pravahaone/payload-profile/lib'
import { SettingsCard } from '@pravahaone/ui/components/layout/settings-card'
import {
  Avatar,
  AvatarFallback,
  AvatarImage,
} from '@pravahaone/ui/components/ui/avatar'

import { AuthUIProvider } from '../auth-ui/auth-ui-provider'
import { useNameFields } from '../auth-ui/name-fields'
import { UserProfile } from '../better-auth-ui/components/auth/settings/account/user-profile'
import { IdenticonAvatarFallback } from '../lib/identicon'
import { AccountGate, useAccountUser } from './account-gate'
import { AddressSection } from './address-section'
import { BirthdateSection } from './birthdate-section'
import { EmailManagementSection } from './email-management-section'
import { PhoneSection } from './phone-section'
import { ProfileBadges } from './profile-badges'

/**
 * The Profile tab: identity, contact info and email. Email management lives
 * here rather than on the Security tab with the other sign-in mechanics
 * because an email address is part of who a person is and how people reach
 * them, not primarily a security control. The name parts are edited on
 * better-auth-ui's profile card, inside profile's provider, through
 * `/update-user`.
 *
 * What is outstanding on the account (changed terms, the checklist) is
 * `AccountNudges`, above every tab, not here.
 *
 * `AccountGate` is the loading/signed-out guard. The hooks that need a user
 * run in the separate `ProfileContent` component so they are never called
 * conditionally.
 */
export const ProfileClient = (props: {
  collectBirthdate: boolean
  defaultCountry: CountryCode
  /** The site's genders in the page's language, offered on the profile card. */
  genders: readonly { label: string; value: string }[]
  locale: string
  ageOfMajority: number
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
  collectBirthdate,
  defaultCountry,
  locale,
  ageOfMajority,
  tiers = [],
}: {
  collectBirthdate: boolean
  defaultCountry: CountryCode
  locale: string
  ageOfMajority: number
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
  const held = mostSpecificTiers(
    (user as { tiers?: null | string[] }).tiers ?? [],
    tiers,
  )

  return (
    <div className="flex flex-col gap-8">
      {/*
        Avatar and name in one card; the name is edited on the profile card
        below, and the avatar is whichever of `image`, Gravatar or the
        identicon applies.
      */}
      <SettingsCard id="account-details" title={t('title')}>
        <div className="flex items-start gap-4">
          <div className="shrink-0">
            <Avatar className="data-[size=lg]:size-16" size="lg">
              <AvatarImage
                alt=""
                referrerPolicy="no-referrer"
                src={avatarImageSrc(user)}
              />
              <AvatarFallback>
                <IdenticonAvatarFallback subject={user} />
              </AvatarFallback>
            </Avatar>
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

      <div id="account-name">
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

      <PhoneSection onChanged={refresh} user={user} />
    </div>
  )
}
