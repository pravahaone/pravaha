'use client'

import type { AuthSocialProvider } from '@better-auth-ui/core'
import { useAuthPlugin } from '@better-auth-ui/react'
import { useTranslations } from 'next-intl'

import { useEnrollmentEligibility } from '@pravahaone/payload-profile/client/react'
import { needsSecondStepCode } from '@pravahaone/payload-profile/lib'

import { AuthUIProvider } from '../auth-ui/auth-ui-provider'
import { EVERY_WAY_IN, type SignInWays } from '../auth-ui/profile-auth-options'
import { Passkeys } from '../better-auth-ui/components/auth/passkey/passkeys'
import { ActiveSessions } from '../better-auth-ui/components/auth/settings/security/active-sessions'
import { ChangePassword } from '../better-auth-ui/components/auth/settings/security/change-password'
import { LinkedAccounts } from '../better-auth-ui/components/auth/settings/security/linked-accounts'
import { TwoFactorSettings } from '../better-auth-ui/components/auth/two-factor/two-factor-settings'
import { twoFactorPlugin } from '../better-auth-ui/lib/auth/two-factor-plugin'
import { AccountGate, useAccountUser } from './account-gate'
import { CurrentSessionLine } from './current-session-line'
import { DataExportSection } from './data-export-section'
import { DeleteAccountSection } from './delete-account-section'
import {
  FirstAppSetup,
  NewAppSetup,
  shouldOfferFirstAppSetup,
  shouldOfferNewAppSetup,
  shouldShowTwoFactorCard,
} from './new-app-setup'
import { SecurityCard } from './security-card'
import { TurnOffTwoFactorForm } from './turn-off-two-factor-form'
import { TwoFactorChannelSection } from './two-factor-channel-section'

/**
 * The Security tab: the sessions signed in now (with when and from where
 * this one signed in), the password, the second factor and passkeys, where
 * one-time codes go, the linked accounts, and closing the account. The
 * first four and the linked accounts are better-auth-ui's cards inside the
 * profile module's provider; the code channel and closing the account are
 * the module's own.
 */
export const SecurityClient = (props: SecurityProps) => (
  <AccountGate locale={props.locale}>
    <AuthUIProvider
      locale={props.locale}
      socialProviders={props.socialProviders}
      ways={props.ways}
    >
      <SecurityContent {...props} />
    </AuthUIProvider>
  </AccountGate>
)

type SecurityProps = {
  locale: string
  socialProviders: AuthSocialProvider[]
  /** The site's `signIn` options; every way in when the page gives none. */
  ways?: SignInWays
}

const SecurityContent = ({
  locale,
  socialProviders,
  ways = EVERY_WAY_IN,
}: SecurityProps) => {
  const { refresh, user } = useAccountUser()

  return (
    <div className="flex flex-col gap-8">
      <div className="flex flex-col gap-2">
        <ActiveSessions />
        <CurrentSessionLine />
      </div>
      {/* No password card on a site with passwords off. */}
      {ways.password ? <ChangePassword /> : null}
      <SecondFactors user={user} ways={ways} />
      <TwoFactorChannelSection onChanged={refresh} user={user} />
      {/* Nothing to link without a provider configured. */}
      {socialProviders.length > 0 && <LinkedAccounts />}
      {/* Last, deliberately: the danger zone sits at the bottom, after every
          identity and security control. */}
      <DataExportSection />
      <DeleteAccountSection locale={locale} />
    </div>
  )
}

/**
 * The second factor and passkeys, once the account may enroll them, which
 * takes a verified email. Until then, why not, in words the member can act
 * on; the server refuses the same enrollments (`enrollmentGuardPlugin`). An
 * account that already has either keeps its cards, so it can turn them
 * off. The authenticator app is offered only to an account with a password
 * (`shouldShowTwoFactorCard`); one without is offered the passkey. A way
 * the site turned off has no card: no app without passwords, no passkeys
 * without passkeys.
 */
const SecondFactors = ({
  user,
  ways,
}: {
  user: ReturnType<typeof useAccountUser>['user']
  ways: SignInWays
}) => {
  const t = useTranslations('profile.security.twoFactor')
  // The library's own name for the card, so the notice and the card that
  // replaces it once eligible are headed alike.
  const { localization } = useAuthPlugin(twoFactorPlugin)
  // A stored passkey is not counted where passkeys are off, as on the
  // server. A stored password still is, for the forms that send it.
  const { eligibility } = useEnrollmentEligibility(user, {
    passkey: ways.passkey,
  })

  if (!eligibility) return null

  if (
    !eligibility.canEnroll &&
    !user.twoFactorEnabled &&
    !eligibility.hasPasskey
  ) {
    return (
      <SecurityCard id="account-two-factor" title={localization.twoFactor}>
        <p className="text-sm">{t('ineligible.emailUnverified')}</p>
      </SecurityCard>
    )
  }

  const steps = {
    app: Boolean((user as { authenticatorApp?: boolean }).authenticatorApp),
    passkey: eligibility.hasPasskey,
    twoFactorEnabled: Boolean(user.twoFactorEnabled),
  }

  // The ids are the anchors the profile checklist links to. Every card on
  // the tab has its one action beside its heading, so the second "Enable
  // two-factor" and "Add passkey", inside the cards' empty states, are
  // hidden from here: the copied cards stay as the registry ships them.
  return (
    <>
      {shouldShowTwoFactorCard({
        hasPassword: ways.password && eligibility.hasPassword,
        twoFactorEnabled: steps.twoFactorEnabled,
      }) ? (
        <div
          className="**:data-[slot=empty-content]:hidden"
          id="account-two-factor"
        >
          <TwoFactorSettings />
        </div>
      ) : null}
      {(user as { twoFactorMandatory?: boolean }).twoFactorMandatory ? (
        <>
          <p className="text-sm">{t('mandatory')}</p>
          {shouldOfferNewAppSetup(
            user as {
              authenticatorApp?: boolean
              twoFactorMandatory?: boolean
            },
          ) ? (
            <NewAppSetup />
          ) : null}
        </>
      ) : needsSecondStepCode(steps) ? (
        <TurnOffTwoFactorForm
          hasPasskey={steps.passkey}
          hasPassword={eligibility.hasPassword}
        />
      ) : steps.twoFactorEnabled ? (
        // Two-step is on from the passkey, which keeps it on while it is
        // held: the form does not show, and an app can still be added.
        <>
          <p className="text-sm">{t('passkeyKeepsOn')}</p>
          {shouldOfferFirstAppSetup({
            authenticatorApp: steps.app,
            hasPasskey: steps.passkey,
            hasPassword: ways.password && eligibility.hasPassword,
            twoFactorEnabled: steps.twoFactorEnabled,
          }) ? (
            <FirstAppSetup />
          ) : null}
        </>
      ) : null}
      {ways.passkey ? (
        <div
          className="**:data-[slot=empty-content]:hidden"
          id="account-passkeys"
        >
          <Passkeys />
        </div>
      ) : null}
    </>
  )
}
