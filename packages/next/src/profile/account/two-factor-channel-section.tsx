'use client'

import { useMutation } from '@tanstack/react-query'
import { useTranslations } from 'next-intl'

import { formatPhoneDisplay } from '@pravahaone/core/lib'
import { getFormErrorMessage, FormRefusal } from '@pravahaone/core/react'
import { saveAccount } from '@pravahaone/payload-profile/api'
import type { User } from '@pravahaone/payload-profile/types'
import { FormStatus } from '@pravahaone/ui/components/feedback/form-status'
import { Label } from '@pravahaone/ui/components/ui/label'
import {
  RadioGroup,
  RadioGroupItem,
} from '@pravahaone/ui/components/ui/radio-group'

import { SecurityCard } from './security-card'

/**
 * Where the second factor's one-time code is sent, shown once two-factor is
 * on. SMS is offered only while a verified primary phone exists; the server
 * resets the choice to email if that number goes, and the field's
 * `validate` refuses `sms` without one. The text says SMS is weaker than an
 * authenticator app.
 */
export const TwoFactorChannelSection = ({
  onChanged,
  user,
}: {
  onChanged: () => void
  user: User
}) => {
  const t = useTranslations('profile.security.twoFactor')
  const verifiedPrimaryPhone =
    user.phoneNumberVerified && typeof user.phoneNumber === 'string'
      ? user.phoneNumber
      : null
  const channel: 'email' | 'sms' =
    user.twoFactorOtpChannel === 'sms' && verifiedPrimaryPhone ? 'sms' : 'email'

  const save = useMutation({
    mutationFn: async (next: 'email' | 'sms') => {
      const outcome = await saveAccount(user.id, { twoFactorOtpChannel: next })
      if (!outcome.ok) throw new FormRefusal(t('errors.channelSaveFailed'))
      return next
    },
    onSuccess: () => onChanged(),
  })

  if (!user.twoFactorEnabled) return null

  const notice = !save.isSuccess
    ? null
    : save.data === 'sms'
      ? t('notices.channelSms', {
          phone: formatPhoneDisplay(verifiedPrimaryPhone ?? ''),
        })
      : t('notices.channelEmail')

  return (
    <SecurityCard id="account-two-factor-channel" title={t('channel.heading')}>
      <p className="text-sm text-muted-foreground">
        {t('channel.description')}
      </p>
      <FormStatus
        error={getFormErrorMessage(save.error, t('errors.channelUnreachable'))}
        notice={notice}
      />
      <RadioGroup
        aria-label={t('channel.groupLabel')}
        className="flex flex-col gap-2"
        disabled={save.isPending}
        onValueChange={(value: 'email' | 'sms') => {
          if (value !== channel) save.mutate(value)
        }}
        value={channel}
      >
        <div className="flex items-center gap-2">
          <RadioGroupItem id="otp-channel-email" value="email" />
          <Label className="font-normal" htmlFor="otp-channel-email">
            {t('channel.email', { email: user.email })}
          </Label>
        </div>
        <div className="flex items-center gap-2">
          <RadioGroupItem
            disabled={!verifiedPrimaryPhone}
            id="otp-channel-sms"
            value="sms"
          />
          <Label className="font-normal" htmlFor="otp-channel-sms">
            {verifiedPrimaryPhone
              ? t('channel.sms', {
                  phone: formatPhoneDisplay(verifiedPrimaryPhone),
                })
              : t('channel.smsUnavailable')}
          </Label>
        </div>
      </RadioGroup>
    </SecurityCard>
  )
}
