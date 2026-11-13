'use client'

import { useTranslations } from 'next-intl'

import { Turnstile } from '@pravahaone/core/react'
import { Input } from '@pravahaone/ui/components/ui/input'
import { Label } from '@pravahaone/ui/components/ui/label'

/**
 * Who buys, where it is a guest: the address the order is sent to, a name,
 * and the page's challenge answered.
 */
export type GuestDetails = {
  captchaToken: null | string
  email: string
  name: string
}

/**
 * A guest's details at the checkout: the address
 * the order's confirmation and updates go to, and the name they greet.
 * The server checks the address again when the payment is opened, and
 * opens it behind the page's challenge, whose token each attempt spends.
 */
export const CheckoutGuestDetails = ({
  onCaptchaReady,
  onCaptchaToken,
  onChange,
  value,
}: {
  /** Handed the widget's reset, for a new token after one is spent. */
  onCaptchaReady: (reset: () => void) => void
  onCaptchaToken: (token: null | string) => void
  onChange: (next: GuestDetails) => void
  value: GuestDetails
}) => {
  const t = useTranslations('store.checkout')
  return (
    <section className="flex flex-col gap-3">
      <h2 className="text-lg font-medium">{t('details')}</h2>
      <div className="flex flex-col gap-1.5">
        <Label htmlFor="checkout-guest-email">{t('email')}</Label>
        <Input
          autoComplete="email"
          id="checkout-guest-email"
          onChange={(event) =>
            onChange({ ...value, email: event.target.value })
          }
          required
          type="email"
          value={value.email}
        />
        <p className="text-xs text-muted-foreground">{t('emailHelp')}</p>
      </div>
      <div className="flex flex-col gap-1.5">
        <Label htmlFor="checkout-guest-name">{t('name')}</Label>
        <Input
          autoComplete="name"
          id="checkout-guest-name"
          onChange={(event) => onChange({ ...value, name: event.target.value })}
          value={value.name}
        />
      </div>
      {/* The guard's action, so another form's token is refused here. */}
      <Turnstile
        action="checkout"
        onReady={onCaptchaReady}
        onToken={onCaptchaToken}
      />
    </section>
  )
}
