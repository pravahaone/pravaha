'use client'

import { useLocale, useTranslations } from 'next-intl'

import { formatAmount, minorUnitsOf } from '@pravahaone/payload-payment/lib'
import {
  PricingError,
  quote,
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
export const quoteLabel = (
  pricing: null | Pricing | undefined,
  args: {
    chosen?: null | number
    guestCount: number
    nights?: number
    sessions?: number
  },
): { amount?: number; bound?: number; problem?: PricingProblem } => {
  try {
    return { amount: quote(pricing, args) }
  } catch (error) {
    return error instanceof PricingError
      ? { bound: error.amount, problem: error.problem }
      : {}
  }
}

/** An amount typed in the currency's major unit, kept in the smallest; blank is none. */
const smallestUnitsOf = (typed: string, units: number): null | number => {
  const value = typed.trim()
  if (value === '') return null
  const major = Number(value)
  return Number.isFinite(major) ? Math.round(major * units) : null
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
  const locale = useLocale()
  const mode = pricing?.mode ?? 'free'
  if (mode === 'free' || mode === 'inherit') return <>{t('freeShort')}</>
  const unit = UNIT_KEYS[pricing?.unit ?? 'per-person'] ?? 'person'
  const amountOf = (amount: number) =>
    formatAmount(amount, pricing?.currency ?? currency, locale)
  return (
    <>
      {mode === 'fixed'
        ? t('fixed', { amount: amountOf(pricing?.amount ?? 0), unit })
        : t('fromAmount', { amount: amountOf(pricing?.minimum ?? 0), unit })}
    </>
  )
}

/**
 * What a booking costs, and the guest's choice where the price asks for
 * one: a fixed price shows its total; a sliding scale takes an amount
 * between its bounds; a donation takes any amount above its floor,
 * suggesting one. Where the price invites a gift and is paid now, and the
 * form takes one (`onGift`), a gift beside the price: nothing unless the
 * guest adds it, never part of the total, charged with it on the Stripe
 * page and recorded as a donation. Amounts are entered in the currency's
 * major unit and kept in the smallest.
 */
export function PriceChooser({
  chosen,
  currency: pluginCurrency,
  gift = 0,
  guestCount,
  idPrefix,
  nights = 1,
  onChosen,
  onGift,
  pricing,
  sessions = 1,
  subject = 'booking',
}: {
  chosen: null | number
  /** The plugin's currency, for a price that names none. */
  currency: string
  /** The gift beside the price, in the smallest unit. */
  gift?: number
  guestCount: number
  idPrefix: string
  nights?: number
  onChosen: (amount: null | number) => void
  /** Where the form takes a gift: what the guest typed, in the smallest unit. */
  onGift?: (amount: number) => void
  pricing: null | Pricing | undefined
  /** The sessions a registration holds, for a price per session. */
  sessions?: number
  subject?: PriceSubject
}) {
  const t = useTranslations('reservation.money')
  const locale = useLocale()
  const mode = pricing?.mode ?? 'free'
  if (mode === 'free' || mode === 'inherit') {
    return (
      <p className="text-sm text-muted-foreground">{t('free', { subject })}</p>
    )
  }
  const currency = pricing?.currency ?? pluginCurrency
  const unit = UNIT_KEYS[pricing?.unit ?? 'per-person'] ?? 'person'
  const total = quoteLabel(pricing, { chosen, guestCount, nights, sessions })
  const amountOf = (amount: number) => formatAmount(amount, currency, locale)
  // The yen has no minor unit and the dinar three: a typed amount is scaled
  // by the currency's own.
  const units = minorUnitsOf(currency)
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
              : t('donation', { minimum, suggested, unit })}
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
              onChosen(smallestUnitsOf(event.target.value, units))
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
      !(onGift && pricing?.invitesGift && pricing.settlement === 'now') ? (
        // A stay asks a contribution toward its costs; a gift beyond it is
        // the guest's own, taken at the house when not on this page.
        <p className="text-sm text-muted-foreground">{t('stayGift')}</p>
      ) : null}
      {onGift && pricing?.invitesGift && pricing.settlement === 'now' ? (
        <div className="flex flex-col gap-1">
          <label className="text-sm" htmlFor={`${idPrefix}-gift`}>
            {t('gift.label')}
          </label>
          <input
            className="w-40 rounded-md border px-3 py-2 text-sm"
            id={`${idPrefix}-gift`}
            inputMode="decimal"
            min={0}
            onChange={(event) =>
              onGift(
                Math.max(0, smallestUnitsOf(event.target.value, units) ?? 0),
              )
            }
            step={1 / units}
            type="number"
            value={gift > 0 ? gift / units : ''}
          />
          <p className="text-sm text-muted-foreground">{t('gift.note')}</p>
          {gift > 0 && total.amount !== undefined ? (
            <p className="text-sm text-muted-foreground">
              {t('withGift', { amount: amountOf(total.amount + gift) })}
            </p>
          ) : null}
        </div>
      ) : null}
    </div>
  )
}

/**
 * One line on where a booking's money stands, for the account lists, in the
 * reader's language: the caller passes its `reservation.money` translator
 * and its locale.
 */
export const paymentLabel = (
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

/** What a booking's money asks for from its owner, to be worded by `reservation.money.actions`. */
export type MoneyAction = 'payNow'

/** The button a booking's money asks for from its owner, or nothing. */
export const moneyAction = (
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
