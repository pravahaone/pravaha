'use client'

import { useMemo, type SubmitEvent } from 'react'
import {
  Elements,
  PaymentElement,
  useElements,
  useStripe,
} from '@stripe/react-stripe-js'
import type { Appearance, Stripe, StripeElementLocale } from '@stripe/stripe-js'
import { loadStripe } from '@stripe/stripe-js/pure'
import { useMutation } from '@tanstack/react-query'
import { useTranslations } from 'next-intl'

import { formError, FormRefusal } from '@pravahaone/core/react'
import { paymentErrorKey } from '@pravahaone/payload-store/lib'
import { useThemeTokens, type ThemeTokens } from '@pravahaone/theme/react'
import { FormStatus } from '@pravahaone/ui/components/feedback/form-status'
import { Button } from '@pravahaone/ui/components/ui/button'

// One Stripe.js load per publishable key for the life of the page, and
// none until the payment step mounts: the pure entry does not load the
// script on import, so a checkout that never reaches the card loads nothing.
const stripeLoads = new Map<string, Promise<null | Stripe>>()
const stripeFor = (publishableKey: string) => {
  let load = stripeLoads.get(publishableKey)
  if (!load) {
    load = loadStripe(publishableKey)
    stripeLoads.set(publishableKey, load)
  }
  return load
}

// The languages Stripe draws its element in that a site is likely to be
// in. A page in any other is given Stripe's own choice, which follows the
// browser: Stripe has no Hindi, Bengali, Tamil or Telugu.
const STRIPE_LOCALES = new Set([
  'ar',
  'bg',
  'cs',
  'da',
  'de',
  'el',
  'en',
  'es',
  'et',
  'fi',
  'fil',
  'fr',
  'he',
  'hr',
  'hu',
  'id',
  'it',
  'ja',
  'ko',
  'lt',
  'lv',
  'ms',
  'mt',
  'nb',
  'nl',
  'pl',
  'pt',
  'ro',
  'ru',
  'sk',
  'sl',
  'sv',
  'th',
  'tr',
  'vi',
  'zh',
])
const stripeLocale = (locale: string): StripeElementLocale =>
  STRIPE_LOCALES.has(locale) ? (locale as StripeElementLocale) : 'auto'

/**
 * The element in the site's own colors, corners and type. Stripe draws it
 * in its iframe from values, not from the page's CSS, so the theme is read
 * off the page (`useThemeTokens`); until it has been, Stripe's stock theme
 * for the scheme stands in.
 */
const appearanceFor = (
  dark: boolean,
  tokens: null | ThemeTokens,
): Appearance => {
  const theme = dark ? ('night' as const) : ('stripe' as const)
  if (!tokens) return { theme }
  return {
    rules: {
      '.Input': { borderColor: tokens.border, boxShadow: 'none' },
      '.Input:focus': {
        borderColor: tokens.accent,
        boxShadow: `0 0 0 1px ${tokens.accent}`,
      },
      '.Tab': { borderColor: tokens.border, boxShadow: 'none' },
      '.Tab--selected': { borderColor: tokens.accent },
    },
    theme,
    variables: {
      borderRadius: tokens.radius,
      colorBackground: tokens.surfaceRaised,
      colorDanger: tokens.danger,
      colorPrimary: tokens.accent,
      colorText: tokens.ink,
      colorTextSecondary: tokens.inkMuted,
      fontFamily: tokens.fontFamily,
    },
  }
}

const PaymentForm = ({
  onPaid,
  returnUrl,
  total,
}: {
  onPaid: (paymentIntentId: string) => Promise<void>
  returnUrl: string
  total: string
}) => {
  const t = useTranslations('store.pay')
  const stripe = useStripe()
  const elements = useElements()
  const pay = useMutation({
    mutationFn: async () => {
      if (!stripe || !elements) return
      const result = await stripe.confirmPayment({
        confirmParams: { return_url: returnUrl },
        elements,
        redirect: 'if_required',
      })
      // A hold at checkout ends in `requires_capture`; a payment made
      // again after a decline in `succeeded`. Both are the customer done,
      // as is an intent paid before its order was recorded, which Stripe
      // refuses to confirm again and returns with its error.
      const intent = result.error
        ? result.error.payment_intent
        : result.paymentIntent
      const paid =
        intent?.status === 'succeeded' || intent?.status === 'requires_capture'
      if (result.error && !paid) {
        const key = paymentErrorKey(result.error)
        throw new FormRefusal(key ? t(`errors.${key}`) : t('failed'))
      }
      if (!intent || !paid) throw new FormRefusal(t('processing'))
      await onPaid(intent.id)
    },
  })

  const submit = (event: SubmitEvent<HTMLFormElement>) => {
    event.preventDefault()
    pay.mutate()
  }

  return (
    <form className="flex flex-col gap-4" onSubmit={submit}>
      <PaymentElement options={{ layout: 'tabs' }} />
      <FormStatus error={formError(pay.error, t('failed'))} notice={null} />
      <Button disabled={!stripe || !elements || pay.isPending} type="submit">
        {pay.isPending ? t('paying') : t('submit', { total })}
      </Button>
    </form>
  )
}

/**
 * The payment step: Stripe's Payment Element for the PaymentIntent the
 * server opened (a hold at checkout, a charge when paying again after a
 * decline), confirmed in the browser, then recorded by the server. The card is entered in Stripe's own
 * iframe and never reaches the platform. A payment method that leaves
 * the page comes back to `returnUrl` with the intent in the query, which
 * the checkout confirms on arrival.
 */
export const CheckoutPaymentStep = ({
  clientSecret,
  dark,
  locale,
  onPaid,
  publishableKey,
  returnUrl,
  total,
}: {
  clientSecret: string
  /** Whether the page is in its dark scheme; the element follows. */
  dark: boolean
  /** The page's language; the element is in it where Stripe has it. */
  locale: string
  onPaid: (paymentIntentId: string) => Promise<void>
  publishableKey: string
  returnUrl: string
  /** The total, formatted, for the button. */
  total: string
}) => {
  const stripe = useMemo(() => stripeFor(publishableKey), [publishableKey])
  const tokens = useThemeTokens()
  const options = useMemo(
    () => ({
      appearance: appearanceFor(dark, tokens),
      clientSecret,
      locale: stripeLocale(locale),
    }),
    [clientSecret, dark, locale, tokens],
  )
  return (
    <Elements key={clientSecret} options={options} stripe={stripe}>
      <PaymentForm onPaid={onPaid} returnUrl={returnUrl} total={total} />
    </Elements>
  )
}
