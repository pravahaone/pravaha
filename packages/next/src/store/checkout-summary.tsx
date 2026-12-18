'use client'

import { useState } from 'react'
import { useTranslations } from 'next-intl'

import type { QuoteResponse } from '@pravahaone/payload-store/api'
import type { CouponRefusal } from '@pravahaone/payload-store/lib'
import { FormStatus } from '@pravahaone/ui/components/feedback/form-status'
import { Button } from '@pravahaone/ui/components/ui/button'
import { Input } from '@pravahaone/ui/components/ui/input'
import { Label } from '@pravahaone/ui/components/ui/label'

/** A refusal as its message key. */
const REFUSAL_KEYS = {
  expired: 'expired',
  inactive: 'inactive',
  'not-yet-valid': 'notYetValid',
  'someone-elses': 'someoneElses',
  unknown: 'unknown',
  'used-up': 'usedUp',
} as const satisfies Record<CouponRefusal, string>

/**
 * The estimate before the card is asked for: the coupon box and the
 * lines the server priced (subtotal, each discount, tax, shipping and
 * the total), or why the order cannot be completed yet, the server's
 * reason where it refused to price it. The lines are the server's;
 * nothing here computes a price.
 */
export const CheckoutSummary = ({
  couponCode,
  format,
  loading,
  onCouponChange,
  refused,
  response,
}: {
  couponCode: string
  format: (amount: number) => string
  loading: boolean
  onCouponChange: (code: string) => void
  /** Why the server refused to price the order, in words. */
  refused: null | string
  response: null | QuoteResponse
}) => {
  const t = useTranslations('store.summary')
  const [draft, setDraft] = useState(couponCode)
  const quote = response?.quote

  return (
    <div className="flex flex-col gap-4">
      <form
        method="post"
        className="flex items-end gap-2"
        onSubmit={(event) => {
          event.preventDefault()
          onCouponChange(draft.trim())
        }}
      >
        <div className="flex flex-1 flex-col gap-1.5">
          <Label htmlFor="checkout-coupon">{t('couponCode')}</Label>
          <Input
            id="checkout-coupon"
            onChange={(event) => setDraft(event.target.value)}
            value={draft}
          />
        </div>
        <Button disabled={loading} type="submit" variant="outline">
          {t('apply')}
        </Button>
      </form>
      <FormStatus
        error={
          response?.couponRefusal
            ? t(`refusals.${REFUSAL_KEYS[response.couponRefusal]}`)
            : null
        }
        notice={
          response?.coupon && !couponCode
            ? t('couponApplied', { code: response.coupon.code })
            : null
        }
      />

      {quote ? (
        <dl className="flex flex-col gap-1 text-sm">
          <div className="flex justify-between">
            <dt className="text-muted-foreground">{t('subtotal')}</dt>
            <dd>{format(quote.subtotal)}</dd>
          </div>
          {quote.discounts.map((discount) => (
            <div
              className="flex justify-between"
              key={`${discount.kind}-${discount.label}`}
            >
              <dt className="text-muted-foreground">
                {discount.kind === 'coupon'
                  ? t('coupon', { label: discount.label })
                  : t('volume', { percent: String(discount.percent ?? 0) })}
              </dt>
              <dd>−{format(discount.amount)}</dd>
            </div>
          ))}
          <div className="flex justify-between">
            <dt className="text-muted-foreground">
              {quote.tax.included
                ? quote.tax.rate
                  ? t('taxIncludedRate', { rate: String(quote.tax.rate) })
                  : t('taxIncluded')
                : quote.tax.rate
                  ? t('taxRate', { rate: String(quote.tax.rate) })
                  : t('tax')}
            </dt>
            <dd>{format(quote.tax.amount)}</dd>
          </div>
          <div className="flex justify-between">
            <dt className="text-muted-foreground">
              {quote.shipping.available
                ? quote.shipping.pickup
                  ? t('pickup')
                  : quote.shipping.label
                : t('shipping')}
            </dt>
            <dd>
              {quote.shipping.available
                ? quote.shipping.amount === 0
                  ? t('free')
                  : format(quote.shipping.amount)
                : quote.shipping.reason === 'too-heavy'
                  ? t('tooHeavy')
                  : t('unavailable')}
            </dd>
          </div>
          {/* A changed coupon, quantity or address changes the total: a
              screen reader hears the new one. */}
          <div
            aria-atomic="true"
            aria-live="polite"
            className="mt-1 flex justify-between border-t border-border pt-2 font-medium"
          >
            <dt>{t('total')}</dt>
            <dd>
              {typeof quote.total === 'number' ? format(quote.total) : '-'}
            </dd>
          </div>
        </dl>
      ) : refused && !loading ? null : (
        <p className="text-sm text-muted-foreground">
          {loading ? t('pricing') : t('chooseFirst')}
        </p>
      )}
      {/* On the page while the order is priced, so the reason it cannot be
          is announced when it comes. */}
      <FormStatus error={!quote && refused && !loading ? refused : null} />
    </div>
  )
}
