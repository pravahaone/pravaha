'use client'

import { useId, useState } from 'react'
import { authQueryKeys } from '@better-auth-ui/core'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { useTranslations } from 'next-intl'

import { authClient } from '@pravahaone/payload-profile/auth/client'
import { Button } from '@pravahaone/ui/components/ui/button'
import { Input } from '@pravahaone/ui/components/ui/input'
import { Label } from '@pravahaone/ui/components/ui/label'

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
 * asks for both. The library's card asks the password alone.
 */
export const TurnOffTwoFactorForm = ({
  hasPassword,
}: {
  hasPassword: boolean
}) => {
  const t = useTranslations('profile.security.twoFactor.turnOff')
  const authError = useAuthErrorMessage()
  const queryClient = useQueryClient()
  const id = useId()
  const [method, setMethod] = useState<SecondFactorMethod>('totp')
  const [code, setCode] = useState('')
  const [password, setPassword] = useState('')

  const turnOff = useMutation({
    mutationFn: async () => {
      const { error } = await authClient.$fetch('/two-factor/disable', {
        body: { code, method, ...(hasPassword ? { password } : {}) },
        method: 'POST',
      })
      if (error) throw createAuthError(error)
    },
    onSuccess: () =>
      queryClient.invalidateQueries({ queryKey: authQueryKeys.session }),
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
