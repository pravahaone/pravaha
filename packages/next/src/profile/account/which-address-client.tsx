'use client'

import { useState } from 'react'
import Link from 'next/link'
import { useMutation } from '@tanstack/react-query'
import { useTranslations } from 'next-intl'

import {
  formError,
  FormRefusal,
  useRefusalMessage,
} from '@pravahaone/core/react'
import { whichAddress } from '@pravahaone/payload-profile/api'
import {
  PROFILE_FIELD_REFUSALS,
  signInPath,
} from '@pravahaone/payload-profile/lib'
import { FormStatus } from '@pravahaone/ui/components/feedback/form-status'
import { Button } from '@pravahaone/ui/components/ui/button'
import { Input } from '@pravahaone/ui/components/ui/input'
import { Label } from '@pravahaone/ui/components/ui/label'

/**
 * "Which address did I use?": a person enters an address, and the page
 * answers the same way whatever it is. Only that address's inbox learns
 * whether it has an account here.
 */
export const WhichAddressClient = ({ locale }: { locale: string }) => {
  const t = useTranslations('profile.whichAddress')
  const refusal = useRefusalMessage(PROFILE_FIELD_REFUSALS)
  const [email, setEmail] = useState('')
  const ask = useMutation({
    mutationFn: async (address: string) => {
      const outcome = await whichAddress(address)
      if (!outcome.ok) {
        throw new FormRefusal(refusal(outcome.refused, t('failed')))
      }
      return address
    },
  })

  // One widget for both views, in the same place, reset once after each
  // request: a widget made again for each address would start a second
  // challenge at once.
  return (
    <div className="flex flex-col gap-4">
      {ask.data ? (
        <div className="flex flex-col gap-4">
          <p>{t('answer', { email: ask.data })}</p>
          <Button
            className="w-fit"
            onClick={() => {
              setEmail('')
              ask.reset()
            }}
            type="button"
            variant="outline"
          >
            {t('another')}
          </Button>
          <Link className="underline" href={signInPath(locale)}>
            {t('signIn')}
          </Link>
        </div>
      ) : (
        <form
          className="flex flex-col gap-4"
          onSubmit={(event) => {
            event.preventDefault()
            if (email.trim()) ask.mutate(email.trim())
          }}
        >
          <p>{t('intro')}</p>
          <div className="flex flex-col gap-2">
            <Label htmlFor="which-address-email">{t('label')}</Label>
            <Input
              autoComplete="email"
              id="which-address-email"
              onChange={(event) => setEmail(event.target.value)}
              required
              type="email"
              value={email}
            />
          </div>
          <FormStatus error={formError(ask.error, t('failed'))} />
          <Button
            className="w-fit"
            disabled={ask.isPending || !email.trim()}
            type="submit"
          >
            {t('submit')}
          </Button>
        </form>
      )}
    </div>
  )
}
