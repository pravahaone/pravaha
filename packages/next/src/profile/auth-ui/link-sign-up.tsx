'use client'

import { useId, useState } from 'react'
import { useAuth } from '@better-auth-ui/react'
import { useMutation } from '@tanstack/react-query'
import { useTranslations } from 'next-intl'

import { Turnstile, turnstileEnabled } from '@pravahaone/core/react'
import { authClient } from '@pravahaone/payload-profile/auth/client'
import { Button } from '@pravahaone/ui/components/ui/button'
import { FieldError } from '@pravahaone/ui/components/ui/field'
import { Input } from '@pravahaone/ui/components/ui/input'
import { Label } from '@pravahaone/ui/components/ui/label'

/**
 * Returns the request a link sign-up sends, or `null` while the terms are
 * not ticked: the link needs the same tick, the same evidence, as a sign-up
 * by password.
 */
export const buildLinkSignUpBody = (
  email: string,
  ticked: boolean,
  landing: string,
): null | { acceptedTerms: true; callbackURL: string; email: string } =>
  ticked ? { acceptedTerms: true, callbackURL: landing, email } : null

/** Returns the screen's one terms tick: the password form's. */
const termsTick = (): HTMLElement | null =>
  document.querySelector<HTMLElement>('form [role="checkbox"]')

/**
 * Sign-up with no password: an emailed link that makes the account when it
 * is opened. It reads the screen's one terms tick, the password form's, and
 * without it sends nothing and says so, pointing at the tick; the request
 * carries the acceptance and the captcha token. The answer is the same
 * whether or not the address has an account, and for one that has, the link
 * signs in. Not a `<form>`, so the password form stays the screen's one.
 */
export const LinkSignUp = ({ landing }: { landing: string }) => {
  const t = useTranslations('profile.auth.linkSignUp')
  const { localization } = useAuth()
  const id = useId()
  const [email, setEmail] = useState('')
  const [token, setToken] = useState<null | string>(null)
  const [untick, setUntick] = useState(false)
  const [resetCaptcha, setResetCaptcha] = useState<() => void>(() => () => {})
  const send = useMutation({
    mutationFn: async (
      body: NonNullable<ReturnType<typeof buildLinkSignUpBody>>,
    ) => {
      const { error } = await authClient.$fetch('/sign-in/magic-link', {
        body,
        headers: token ? { 'x-captcha-response': token } : {},
        method: 'POST',
      })
      // A token is spent by one request, kept or refused.
      resetCaptcha()
      if (error) throw new Error(error.message)
    },
  })

  if (send.isSuccess) return <p className="max-w-sm text-sm">{t('sent')}</p>

  return (
    <div className="flex w-full max-w-sm flex-col gap-3">
      <p className="text-sm font-medium">{t('title')}</p>
      <Label htmlFor={`${id}-email`}>{t('email')}</Label>
      <Input
        autoComplete="email"
        id={`${id}-email`}
        onChange={(event) => setEmail(event.target.value)}
        type="email"
        value={email}
      />
      <Turnstile
        onReady={(reset) => setResetCaptcha(() => reset)}
        onToken={setToken}
      />
      {untick ? (
        <FieldError errors={[{ message: localization.auth.fieldRequired }]} />
      ) : null}
      {send.isError ? (
        <p className="text-sm" role="alert">
          {t('failed')}
        </p>
      ) : null}
      <Button
        disabled={
          !email.trim() || send.isPending || (turnstileEnabled && !token)
        }
        onClick={() => {
          const tick = termsTick()
          const body = buildLinkSignUpBody(
            email,
            tick?.getAttribute('aria-checked') === 'true',
            landing,
          )
          setUntick(!body)
          if (body) send.mutate(body)
          else tick?.focus()
        }}
        type="button"
      >
        {t('submit')}
      </Button>
    </div>
  )
}
