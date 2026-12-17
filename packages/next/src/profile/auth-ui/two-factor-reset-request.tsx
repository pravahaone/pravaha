'use client'

import { useMutation } from '@tanstack/react-query'
import { useTranslations } from 'next-intl'

import { authClient } from '@pravahaone/payload-profile/auth/client'
import { FormStatus } from '@pravahaone/ui/components/feedback/form-status'
import { Button } from '@pravahaone/ui/components/ui/button'

/**
 * On the second-step page, the way out for a member who lost the app and
 * has no backup code: a mailed link that starts a 7-day reset. The answer
 * is the same whether or not a sign-in is pending. The outcome is announced
 * where focus stays, on the button, which is held once the link is sent.
 */
export const TwoFactorResetRequest = () => {
  const t = useTranslations('profile.auth.lostSecondStep')
  const ask = useMutation({
    mutationFn: async () => {
      // Better Auth takes a JSON or form body; with none the request goes
      // as text and is refused.
      const { error } = await authClient.$fetch('/two-factor/reset', {
        body: {},
        method: 'POST',
      })
      if (error) throw new Error(error.message)
    },
  })

  return (
    <div className="flex max-w-sm flex-col gap-2">
      <FormStatus
        error={ask.isError ? t('failed') : null}
        notice={ask.isSuccess ? t('sent') : null}
      />
      {/* Held, not disabled, while pending and once sent: a disabled
          button drops focus to the page. */}
      <Button
        className="data-disabled:opacity-50"
        disabled={ask.isPending || ask.isSuccess}
        focusableWhenDisabled
        onClick={() => ask.mutate()}
        type="button"
        variant="link"
      >
        {t('ask')}
      </Button>
    </div>
  )
}
