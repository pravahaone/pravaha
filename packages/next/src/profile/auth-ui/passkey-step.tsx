'use client'

import { useTranslations } from 'next-intl'

import { readStored } from '@pravahaone/core/api'
import { useHydrated } from '@pravahaone/core/react'
import { PASSKEY_STEP_KEY } from '@pravahaone/payload-profile/auth/client'

import { PasskeyButton } from '../better-auth-ui/components/auth/passkey/passkey-button'

const passkeyStepPending = (): boolean =>
  readStored('session', PASSKEY_STEP_KEY) === '1'

/**
 * On the second-step page, the passkey button, where the sign-in said the
 * account's second step is its passkey: the library's challenge shows codes
 * alone.
 */
export const PasskeyStep = () => {
  const t = useTranslations('profile.auth')
  // Storage is read only once hydrated: the server's HTML shows no button.
  const pending = useHydrated() && passkeyStepPending()
  if (!pending) return null
  return (
    <div className="flex w-full max-w-sm flex-col gap-2">
      <p className="text-sm">{t('passkeyStep')}</p>
      <PasskeyButton />
    </div>
  )
}
