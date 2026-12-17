'use client'

import { useId, useState } from 'react'
import { useTranslations } from 'next-intl'

import { assignNewAppCode } from '@pravahaone/payload-profile/auth/client'
import { Button } from '@pravahaone/ui/components/ui/button'
import { Input } from '@pravahaone/ui/components/ui/input'
import { Label } from '@pravahaone/ui/components/ui/label'

import { EnableTwoFactorDialog } from '../better-auth-ui/components/auth/two-factor/enable-two-factor-dialog'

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
