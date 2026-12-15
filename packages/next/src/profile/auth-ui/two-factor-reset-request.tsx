'use client'

import { useMutation } from '@tanstack/react-query'
import { useTranslations } from 'next-intl'

import { authClient } from '@pravahaone/payload-profile/auth/client'
import { Button } from '@pravahaone/ui/components/ui/button'

/**
 * On the second-step page, the way out for a member who lost the app and
 * has no backup code: a mailed link that starts a 7-day reset. The answer
 * is the same whether or not a sign-in is pending.
 */
export const TwoFactorResetRequest = () => {
  const t = useTranslations('profile.auth.lostSecondStep')
  const ask = useMutation({
    mutationFn: async () => {
      const { error } = await authClient.$fetch('/two-factor/reset', {
        method: 'POST',
      })
      if (error) throw new Error(error.message)
    },
  })

  if (ask.isSuccess) return <p className="max-w-sm text-sm">{t('sent')}</p>

  return (
    <div className="flex max-w-sm flex-col gap-2">
      {ask.isError ? (
        <p className="text-sm" role="alert">
          {t('failed')}
        </p>
      ) : null}
      <Button
        disabled={ask.isPending}
        onClick={() => ask.mutate()}
        type="button"
        variant="link"
      >
        {t('ask')}
      </Button>
    </div>
  )
}
