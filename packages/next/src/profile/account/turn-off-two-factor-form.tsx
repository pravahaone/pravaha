'use client'

import { useId, useState } from 'react'
import { authQueryKeys } from '@better-auth-ui/core'
import { twoFactorMutationKeys } from '@better-auth-ui/core/plugins/two-factor'
import { useAuthPlugin } from '@better-auth-ui/react'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { useTranslations } from 'next-intl'
import { toast } from 'sonner'

import { authClient } from '@pravahaone/payload-profile/auth/client'
import { Button } from '@pravahaone/ui/components/ui/button'
import { Input } from '@pravahaone/ui/components/ui/input'
import { Label } from '@pravahaone/ui/components/ui/label'

import { twoFactorPlugin } from '../better-auth-ui/lib/auth/two-factor-plugin'
import { useAuthErrorMessage } from '../hooks/use-auth-error-message'
import { SecondFactorCode, type SecondFactorMethod } from './second-factor-code'

/** Returns a refused call as an `Error` that keeps the code the page words. */
const createAuthError = (error: {
  code?: string
  message?: string
  status: number
}) =>
  Object.assign(new Error(error.message), {
    code: error.code,
    status: error.status,
  })

/**
 * The form that turns two-step verification off with the password, where
 * the account has one, and a code from the second step, which the server
 * asks for both. The library's card asks the password alone. The request has
 * the library's mutation key, so `CurrentUserSync` reads the account again and
 * the Security tab takes the form away.
 */
export const TurnOffTwoFactorForm = ({
  hasPasskey,
  hasPassword,
}: {
  /** Whether a passkey keeps two-step on once the app is gone. */
  hasPasskey: boolean
  hasPassword: boolean
}) => {
  const t = useTranslations('profile.security.twoFactor.turnOff')
  const { localization } = useAuthPlugin(twoFactorPlugin)
  const authError = useAuthErrorMessage()
  const queryClient = useQueryClient()
  const id = useId()
  const [method, setMethod] = useState<SecondFactorMethod>('totp')
  const [code, setCode] = useState('')
  const [password, setPassword] = useState('')

  const turnOff = useMutation({
    mutationKey: twoFactorMutationKeys.disable,
    mutationFn: async () => {
      const { error } = await authClient.$fetch('/two-factor/disable', {
        body: { code, method, ...(hasPassword ? { password } : {}) },
        method: 'POST',
      })
      if (error) throw createAuthError(error)
    },
    onSuccess: () => {
      toast.success(
        hasPasskey ? t('appRemoved') : localization.twoFactorDisabled,
      )
      return queryClient.invalidateQueries({ queryKey: authQueryKeys.session })
    },
  })
  const failed = turnOff.error

  return (
    <form
      method="post"
      className="flex flex-col gap-3 rounded-lg border p-4"
      onSubmit={(event) => {
        event.preventDefault()
        turnOff.mutate()
      }}
    >
      <p className="font-medium">{t('title')}</p>
      <p className="text-sm">{t('description')}</p>
      <SecondFactorCode
        code={code}
        failed={t('failed')}
        idPrefix={id}
        method={method}
        onCode={setCode}
        onMethod={setMethod}
      />
      {hasPassword ? (
        <>
          <Label htmlFor={`${id}-password`}>{t('password')}</Label>
          <Input
            autoComplete="current-password"
            id={`${id}-password`}
            onChange={(event) => setPassword(event.target.value)}
            required
            type="password"
            value={password}
          />
        </>
      ) : null}
      {failed ? (
        <p className="text-sm" role="alert">
          {authError(failed as { code?: string }, t('failed'))}
        </p>
      ) : null}
      <Button disabled={turnOff.isPending} type="submit" variant="destructive">
        {t('submit')}
      </Button>
    </form>
  )
}
