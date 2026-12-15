'use client'

import { useTranslations } from 'next-intl'

import { useFormattingLocale } from '@pravahaone/next/content'
import {
  formatAmount,
  parseAmount,
  getMinorUnits,
} from '@pravahaone/payload-payment/lib'
import {
  PricingError,
  quoteBooking,
  type Pricing,
  type PricingProblem,
} from '@pravahaone/payload-reservation/lib'

/** The `reservation.money` translator, handed to the helpers below. */
type Translate = ReturnType<typeof useTranslations<'reservation.money'>>

// A price's unit as the messages choose on it: each sentence that names a
// unit is whole per unit, so a language words "per person per night" as it
// likes and nothing is appended to a translated sentence.
const UNIT_KEYS: Record<string, string> = {
  'per-party': 'party',
  'per-party-per-night': 'partyNight',
  'per-person': 'person',
  'per-party-per-session': 'partySession',
  'per-person-per-night': 'personNight',
  'per-person-per-session': 'personSession',
}

/** What the booking is, for the sentence that says it costs nothing. */
export type PriceSubject = 'booking' | 'registration' | 'stay'

/**
 * Returns the total a price comes to for the booking, or why it cannot be
 * told yet: the problem `quote` named, and the bound it missed where there
 * is one, in the currency's smallest unit. The component words it.
 */
export const getQuoteResult = (
  pricing: null | Pricing | undefined,
  args: {
    chosen?: null | number
    guestCount: number
    nights?: number
    sessions?: number
  },
): { amount?: number; bound?: number; problem?: PricingProblem } => {
  try {
    return { amount: quoteBooking(pricing, args) }
  } catch (error) {
    return error instanceof PricingError
      ? { bound: error.amount, problem: error.problem }
      : {}
  }
}

/**
 * A price in one line, for a list of what a house charges: a fixed amount
 * per its unit, or the least a guest may choose.
 */
export function PriceSummary({
  currency,
  pricing,
}: {
  /** The plugin's currency, for a price that names none. */
  currency: string
  pricing: null | Pricing
}) {
  const t = useTranslations('reservation.money')
  const formatAs = useFormattingLocale()
  const mode = pricing?.mode ?? 'free'
  if (mode === 'free' || mode === 'inherit') return <>{t('freeShort')}</>
  const unit = UNIT_KEYS[pricing?.unit ?? 'per-person'] ?? 'person'
  const getAmount = (amount: number) =>
    formatAmount(amount, pricing?.currency ?? currency, formatAs)
  return (
    <>
      {mode === 'fixed'
        ? t('fixed', { amount: getAmount(pricing?.amount ?? 0), unit })
        : t('fromAmount', { amount: getAmount(pricing?.minimum ?? 0), unit })}
    </>
  )
}

/**
 * What a booking costs, with the guest's choice where the price asks for
 * one: a fixed price shows its total; a sliding scale takes an amount
 * between its bounds; a suggested amount takes any amount above its
 * minimum. Amounts are entered in the major unit and kept in the smallest.
 *
 * Where the price invites a donation, is paid now and the form takes one
 * (`onDonation`), the guest may add a donation beside the price: never part
 * of the total, charged with it on the Stripe page and recorded on its own.
 */
export function PriceChooser({
  chosen,
  currency: pluginCurrency,
  donation = 0,
  guestCount,
  idPrefix,
  nights = 1,
  onChosen,
  onDonation,
  pricing,
  sessions = 1,
  subject = 'booking',
}: {
  chosen: null | number
  /** The plugin's currency, for a price that names none. */
  currency: string
  /** The donation beside the price, in the smallest unit. */
  donation?: number
  guestCount: number
  idPrefix: string
  nights?: number
  onChosen: (amount: null | number) => void
  /**
   * Where the form takes a donation: called with what the guest typed, in
   * the smallest unit.
   */
  onDonation?: (amount: number) => void
  pricing: null | Pricing | undefined
  /** The sessions a registration holds, for a price per session. */
  sessions?: number
  subject?: PriceSubject
}) {
  const t = useTranslations('reservation.money')
  const formatAs = useFormattingLocale()
  const mode = pricing?.mode ?? 'free'
  if (mode === 'free' || mode === 'inherit') {
    return (
      <p className="text-sm text-muted-foreground">{t('free', { subject })}</p>
    )
  }
  const currency = pricing?.currency ?? pluginCurrency
  const unit = UNIT_KEYS[pricing?.unit ?? 'per-person'] ?? 'person'
  const total = getQuoteResult(pricing, {
    chosen,
    guestCount,
    nights,
    sessions,
  })
  const amountOf = (amount: number) => formatAmount(amount, currency, formatAs)
  // The yen has no minor unit and the dinar three: a typed amount is scaled
  // by the currency's own.
  const units = getMinorUnits(currency)
  // A message chooses on these: an amount, or `none` where the price has none.
  const suggested = pricing?.amount ? amountOf(pricing.amount) : 'none'
  const minimum = pricing?.minimum ? amountOf(pricing.minimum) : 'none'

  return (
    <div className="flex flex-col gap-2">
      <span className="text-sm font-medium">{t('price', { subject })}</span>
      {mode === 'fixed' ? (
        <p className="text-sm">
          {t('fixed', { amount: amountOf(pricing?.amount ?? 0), unit })}
        </p>
      ) : (
        <div className="flex flex-col gap-1">
          <label className="text-sm" htmlFor={`${idPrefix}-amount`}>
            {mode === 'sliding'
              ? t('sliding', {
                  // A sliding scale with no top is worded as a floor alone.
                  maximum:
                    typeof pricing?.maximum === 'number'
                      ? amountOf(pricing.maximum)
                      : 'none',
                  minimum: amountOf(pricing?.minimum ?? 0),
                  suggested,
                  unit,
                })
              : t('chosenAmount', { minimum, suggested, unit })}
          </label>
          <input
            aria-describedby={`${idPrefix}-total`}
            // Invalid once something is typed: empty, it is still to fill.
            aria-invalid={chosen !== null && total.problem ? true : undefined}
            className="w-40 rounded-md border px-3 py-2 text-sm"
            id={`${idPrefix}-amount`}
            inputMode="decimal"
            min={0}
            onChange={(event) =>
              onChosen(parseAmount(event.target.value, currency))
            }
            step={1 / units}
            type="number"
            // A number, which React holds against what is typed by value, so
            // "1.0" and "12.0" stay as they are typed.
            value={chosen === null ? '' : chosen / units}
          />
        </div>
      )}
      <p
        aria-live="polite"
        className="text-sm text-muted-foreground"
        id={`${idPrefix}-total`}
      >
        {total.amount !== undefined
          ? t('total', {
              amount: amountOf(total.amount),
              settlement: pricing?.settlement === 'now' ? 'now' : 'onArrival',
            })
          : total.problem
            ? t(`problems.${total.problem}`, {
                amount: total.bound === undefined ? '' : amountOf(total.bound),
              })
            : t('unpriced')}
      </p>
      {subject === 'stay' &&
      !(
        onDonation &&
        pricing?.invitesDonation &&
        pricing.settlement === 'now'
      ) ? (
        // A stay's price is asked to help cover its costs; a donation beyond
        // it is the guest's own, taken at the house when not on this page.
        <p className="text-sm text-muted-foreground">{t('stayDonation')}</p>
      ) : null}
      {onDonation &&
      pricing?.invitesDonation &&
      pricing.settlement === 'now' ? (
        <div className="flex flex-col gap-1">
          <label className="text-sm" htmlFor={`${idPrefix}-donation`}>
            {t('donation.label')}
          </label>
          <input
            className="w-40 rounded-md border px-3 py-2 text-sm"
            id={`${idPrefix}-donation`}
            inputMode="decimal"
            min={0}
            onChange={(event) =>
              onDonation(
                Math.max(0, parseAmount(event.target.value, currency) ?? 0),
              )
            }
            step={1 / units}
            type="number"
            value={donation > 0 ? donation / units : ''}
          />
          <p className="text-sm text-muted-foreground">{t('donation.note')}</p>
          {donation > 0 && total.amount !== undefined ? (
            <p className="text-sm text-muted-foreground">
              {t('totalWithDonation', {
                amount: amountOf(total.amount + donation),
              })}
            </p>
          ) : null}
        </div>
      ) : null}
    </div>
  )
}

/**
 * Returns one line on where a booking's money stands, for the account
 * lists, in the reader's language: the caller passes its `reservation.money`
 * translator and the locale amounts are written in (`useFormattingLocale`).
 */
export const formatPaymentLabel = (
  payment:
    | null
    | undefined
    | {
        amountAgreed?: null | number
        amountPaid?: null | number
        currency?: null | string
        status?: null | string
      },
  t: Translate,
  locale: string,
  /** The plugin's currency, for money that names none. */
  pluginCurrency: string,
): null | string => {
  if (!payment?.status || payment.status === 'none') return null
  const currency = payment.currency ?? pluginCurrency
  const amount = formatAmount(payment.amountAgreed ?? 0, currency, locale)
  if (payment.status === 'paid') return t('standing.paid', { amount })
  if (payment.status === 'processing') {
    return t('standing.processing', { amount })
  }
  return t('standing.due', { amount })
}

/**
 * What a booking's money asks of its owner, worded by
 * `reservation.money.actions`.
 */
export type MoneyAction = 'payNow'

/** Returns the action a booking's money asks of its owner, or `null`. */
export const getMoneyAction = (
  status: null | string | undefined,
  payment:
    | null
    | undefined
    | {
        settlement?: null | string
        status?: null | string
      },
): MoneyAction | null =>
  status === 'confirmed' &&
  payment?.settlement === 'now' &&
  payment.status === 'due'
    ? 'payNow'
    : null
