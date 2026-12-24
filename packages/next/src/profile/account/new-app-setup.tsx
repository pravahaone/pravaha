'use client'

import { useId, useState } from 'react'
import { useAuthPlugin } from '@better-auth-ui/react'
import { useTranslations } from 'next-intl'

import { assignNewAppCode } from '@pravahaone/payload-profile/auth/client'
import { Button } from '@pravahaone/ui/components/ui/button'
import { Input } from '@pravahaone/ui/components/ui/input'
import { Label } from '@pravahaone/ui/components/ui/label'

import { EnableTwoFactorDialog } from '../better-auth-ui/components/auth/two-factor/enable-two-factor-dialog'
import { twoFactorPlugin } from '../better-auth-ui/lib/auth/two-factor-plugin'

/**
 * Returns whether the Security tab offers to set up the app anew: only where
 * the site keeps two-step on, so it cannot be turned off and on, and the
 * account has a confirmed app.
 */
export const shouldOfferNewAppSetup = (user: {
  authenticatorApp?: boolean
  twoFactorMandatory?: boolean
}): boolean => Boolean(user.twoFactorMandatory && user.authenticatorApp)

/**
 * Returns whether the Security tab draws the library's two-factor card. The
 * card's one action for an account with two-step off is to turn on the
 * authenticator app, whose code is asked after a password and nowhere else:
 * so it is drawn for an account with a password, and kept for any account
 * whose two-step is on, which it shows and turns off.
 */
export const shouldShowTwoFactorCard = ({
  hasPassword,
  twoFactorEnabled,
}: {
  hasPassword: boolean
  twoFactorEnabled?: boolean | null
}): boolean => hasPassword || Boolean(twoFactorEnabled)

/**
 * Returns whether the Security tab offers to add the authenticator app
 * beside the library's card: only where two-step is on from a passkey, the
 * account has no app, and it has a password for the app's code to follow.
 * The card then offers to turn two-step off and nothing else, and the
 * passkey keeps it on.
 */
export const shouldOfferFirstAppSetup = ({
  authenticatorApp,
  hasPasskey,
  hasPassword,
  twoFactorEnabled,
  twoFactorMandatory,
}: {
  authenticatorApp?: boolean
  hasPasskey: boolean
  hasPassword: boolean
  twoFactorEnabled?: boolean | null
  twoFactorMandatory?: boolean
}): boolean =>
  Boolean(twoFactorEnabled && hasPasskey) &&
  hasPassword &&
  !authenticatorApp &&
  !twoFactorMandatory

/**
 * The button that adds an authenticator app to an account whose second step
 * is its passkey. It opens the library's own set-up screens (password, QR
 * code, first code) and is described with the library's text for that choice.
 */
export const FirstAppSetup = () => {
  const t = useTranslations('profile.security.twoFactor')
  const { localization } = useAuthPlugin(twoFactorPlugin)
  const [open, setOpen] = useState(false)

  return (
    <div className="flex items-center justify-between gap-3">
      <p className="text-sm">{localization.authenticatorAppDescription}</p>
      <Button
        className="shrink-0"
        onClick={() => setOpen(true)}
        size="sm"
        type="button"
        variant="outline"
      >
        {t('addApp')}
      </Button>
      <EnableTwoFactorDialog onOpenChange={setOpen} open={open} />
    </div>
  )
}

/**
 * The flow that sets up the authenticator app on a new phone: a current
 * code from the app in use, then the library's own set-up screens
 * (password, QR code, first code), whose request carries that code
 * (`assignNewAppCode`).
 */
export const NewAppSetup = () => {
  const t = useTranslations('profile.security.twoFactor.newApp')
  const id = useId()
  const [asking, setAsking] = useState(false)
  const [code, setCode] = useState('')
  const [open, setOpen] = useState(false)

  if (!asking) {
    return (
      <Button onClick={() => setAsking(true)} type="button" variant="outline">
        {t('start')}
      </Button>
    )
  }

  return (
    <>
      <form
        method="post"
        className="flex flex-col gap-3 rounded-lg border p-4"
        onSubmit={(event) => {
          event.preventDefault()
          assignNewAppCode(code.trim())
          setOpen(true)
        }}
      >
        <p className="text-sm">{t('description')}</p>
        <Label htmlFor={`${id}-code`}>{t('code')}</Label>
        <Input
          autoComplete="one-time-code"
          id={`${id}-code`}
          onChange={(event) => setCode(event.target.value)}
          required
          value={code}
        />
        <Button type="submit">{t('continue')}</Button>
      </form>
      <EnableTwoFactorDialog
        onOpenChange={(next) => {
          setOpen(next)
          if (next) return
          assignNewAppCode(null)
          setAsking(false)
          setCode('')
        }}
        open={open}
      />
    </>
  )
}
