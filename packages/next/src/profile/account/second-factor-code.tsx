'use client'

import { useMutation } from '@tanstack/react-query'
import { useTranslations } from 'next-intl'

import { authClient } from '@pravahaone/payload-profile/auth/client'
import { Button } from '@pravahaone/ui/components/ui/button'
import { Input } from '@pravahaone/ui/components/ui/input'
import { Label } from '@pravahaone/ui/components/ui/label'
import {
  NativeSelect,
  NativeSelectOption,
} from '@pravahaone/ui/components/ui/native-select'

import { useAuthErrorMessage } from '../hooks/use-auth-error-message'

/** Where a second-step code comes from. */
export type SecondFactorMethod = 'backup' | 'otp' | 'totp'

/**
 * The second-step code a sensitive change asks for: where it comes from, a
 * button that sends an emailed or texted code, and the code. Turning
 * two-step off and closing the account both ask it.
 */
export const SecondFactorCode = ({
  code,
  failed,
  idPrefix,
  method,
  onCode,
  onMethod,
}: {
  code: string
  /**
   * The caller's sentence for a code that could not be sent, where the
   * refusal has none.
   */
  failed: string
  idPrefix: string
  method: SecondFactorMethod
  onCode: (code: string) => void
  onMethod: (method: SecondFactorMethod) => void
}) => {
  const t = useTranslations('profile.security.twoFactor.turnOff')
  const authError = useAuthErrorMessage()
  const sendCode = useMutation({
    mutationFn: async () => {
      const { error } = await authClient.twoFactor.sendOtp()
      if (error) {
        throw Object.assign(new Error(error.message), {
          code: error.code,
          status: error.status,
        })
      }
    },
  })

  return (
    <>
      <Label htmlFor={`${idPrefix}-method`}>{t('method')}</Label>
      <NativeSelect
        id={`${idPrefix}-method`}
        onChange={(event) => onMethod(event.target.value as SecondFactorMethod)}
        value={method}
      >
        <NativeSelectOption value="totp">
          {t('methods.totp')}
        </NativeSelectOption>
        <NativeSelectOption value="backup">
          {t('methods.backup')}
        </NativeSelectOption>
        <NativeSelectOption value="otp">{t('methods.otp')}</NativeSelectOption>
      </NativeSelect>
      {method === 'otp' ? (
        <Button
          disabled={sendCode.isPending}
          onClick={() => sendCode.mutate()}
          type="button"
          variant="outline"
        >
          {sendCode.isSuccess ? t('codeSent') : t('sendCode')}
        </Button>
      ) : null}
      {sendCode.error ? (
        <p className="text-sm" role="alert">
          {authError(sendCode.error as { code?: string }, failed)}
        </p>
      ) : null}
      <Label htmlFor={`${idPrefix}-code`}>{t('code')}</Label>
      <Input
        autoComplete="one-time-code"
        id={`${idPrefix}-code`}
        onChange={(event) => onCode(event.target.value)}
        required
        value={code}
      />
    </>
  )
}
