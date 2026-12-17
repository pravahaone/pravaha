'use client'

import { useState } from 'react'
import { useMutation } from '@tanstack/react-query'
import { useTranslations } from 'next-intl'

import {
  getFormErrorMessage,
  FormRefusal,
  useRefusalMessage,
} from '@pravahaone/core/react'
import { requestOwnMerge } from '@pravahaone/payload-profile/api'
import { PROFILE_FIELD_REFUSALS } from '@pravahaone/payload-profile/lib'
import { FormStatus } from '@pravahaone/ui/components/feedback/form-status'
import { SettingsCard } from '@pravahaone/ui/components/layout/settings-card'
import { Button } from '@pravahaone/ui/components/ui/button'
import { Input } from '@pravahaone/ui/components/ui/input'
import { Label } from '@pravahaone/ui/components/ui/label'

/**
 * "I have another account": the member gives an address of their other
 * account, to merge it into this one. The member's address is mailed a
 * link, and so is the other account's, where one holds the address; the
 * merge runs once both are confirmed. The page and the member's mail say
 * the same whether or not the address has an account.
 */
export const MergeAccountsSection = () => {
  const t = useTranslations('profile.ownMerge')
  const refusal = useRefusalMessage(PROFILE_FIELD_REFUSALS)
  const [email, setEmail] = useState('')
  const ask = useMutation({
    mutationFn: async (address: string) => {
      const outcome = await requestOwnMerge(address)
      if (!outcome.ok) {
        throw new FormRefusal(refusal(outcome.refused, t('failed')))
      }
      return address
    },
    onSuccess: () => setEmail(''),
  })

  return (
    <SettingsCard
      description={t('description')}
      id="merge-accounts"
      title={t('title')}
    >
      <form
        method="post"
        className="flex flex-col gap-3"
        onSubmit={(event) => {
          event.preventDefault()
          if (email.trim()) ask.mutate(email.trim())
        }}
      >
        <div className="flex flex-col gap-2">
          <Label htmlFor="merge-accounts-email">{t('label')}</Label>
          <Input
            autoComplete="off"
            id="merge-accounts-email"
            onChange={(event) => setEmail(event.target.value)}
            required
            type="email"
            value={email}
          />
        </div>
        <FormStatus
          error={getFormErrorMessage(ask.error, t('failed'))}
          notice={ask.data ? t('sent', { email: ask.data }) : null}
        />
        <Button
          className="w-fit"
          disabled={ask.isPending || !email.trim()}
          type="submit"
          variant="outline"
        >
          {t('submit')}
        </Button>
      </form>
    </SettingsCard>
  )
}
