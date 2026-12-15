'use client'

import { useRouter } from 'next/navigation'
import { useMutation } from '@tanstack/react-query'
import { useTranslations } from 'next-intl'

import {
  getFormErrorMessage,
  FormRefusal,
  useRefusalMessage,
} from '@pravahaone/core/react'
import { cancelVisitorRegistration } from '@pravahaone/payload-reservation/api'
import { FormStatus } from '@pravahaone/ui/components/feedback/form-status'

import { CancelConfirm } from './cancel-confirm'

/**
 * A visitor's way to cancel their registration from its ticket, opened by
 * the link their mail carries: its cancel key stands in for the account
 * they do not have, and the cancellation window a member has applies. The
 * page is read again once it is done, showing the cancellation.
 */
export function TicketCancel({
  cancelKey,
  id,
}: {
  /** The cancel key the guest's own mail carries. */
  cancelKey: string
  id: number | string
}) {
  const t = useTranslations('reservation.registrations')
  const tCommon = useTranslations('reservation.common')
  const refusal = useRefusalMessage()
  const router = useRouter()
  const cancel = useMutation({
    mutationFn: async () => {
      const outcome = await cancelVisitorRegistration(id, cancelKey)
      if (!outcome.ok) {
        throw new FormRefusal(refusal(outcome.refused, t('errors.cancel')))
      }
    },
    onSuccess: () => router.refresh(),
  })
  return (
    <div className="flex flex-col items-center gap-2 print:hidden">
      <CancelConfirm
        busy={cancel.isPending}
        onConfirm={() => cancel.mutate()}
        question={t('list.confirmCancel')}
      />
      <FormStatus
        error={getFormErrorMessage(cancel.error, tCommon('unreachable'))}
      />
    </div>
  )
}
