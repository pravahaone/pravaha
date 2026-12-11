'use client'

/**
 * The customer's orders, newest first: the reference, when it was placed,
 * what is in it, what it cost, and where it stands: placed with the
 * card held, paid, shipped with the carrier's reference, collected,
 * cancelled, or refunded. Each opens to its details: every line charged,
 * the delivery address or pickup location with the contact phone, and
 * how it is paid: what a statement or a carrier's note can be checked
 * against, and for an order to be paid at pickup the organization's ways
 * to pay it. While an order is pending the customer may cancel it, and
 * after a hold declined they may pay again on the same card form as the
 * checkout. Reads through the collection API as
 * the signed-in customer, so the rows are their own; a guest's one order
 * by its link's key. An order just placed is
 * greeted by its reference at the top: the checkout names it in the
 * query, which the page reads on the server and hands down.
 */
import {
  useEffect,
  useEffectEvent,
  useRef,
  useState,
  type ComponentProps,
} from 'react'
import { useMutation } from '@tanstack/react-query'
import { ChevronDown } from 'lucide-react'
import { useTimeZone, useTranslations } from 'next-intl'

import {
  addressLines,
  countryLabel,
  zoneOptions,
  type CountryCode,
} from '@pravahaone/core/lib'
import {
  formError,
  FormRefusal,
  useReaderZone,
  useRefusalMessage,
} from '@pravahaone/core/react'
import {
  useFormattingLocale,
  useSiteFormatter,
  type SiteFormatter,
} from '@pravahaone/next/content'
import {
  PaymentWays,
  ReportedPayment,
  ReportPayment,
} from '@pravahaone/next/payment'
import { AccountGate, useAccountUser } from '@pravahaone/next/profile'
import { usePaymentInstructions } from '@pravahaone/payload-payment/client/react'
import {
  formatAmount,
  type PaymentInstruction,
} from '@pravahaone/payload-payment/lib'
import { PROFILE_FIELD_REFUSALS } from '@pravahaone/payload-profile/lib'
import {
  cancelOrder,
  markPaid,
  payAgain as openPayAgain,
  type CancelledMoney,
  type OrderRow,
} from '@pravahaone/payload-store/api'
import {
  useGuestOrder,
  useOrders,
} from '@pravahaone/payload-store/client/react'
import {
  guestOrderPath,
  orderNumberOf,
  ORDERS_PATH,
} from '@pravahaone/payload-store/lib'
import { useColorScheme } from '@pravahaone/theme/react'
import { FormStatus } from '@pravahaone/ui/components/feedback/form-status'
import { SettingsCard } from '@pravahaone/ui/components/layout/settings-card'
import { Badge } from '@pravahaone/ui/components/ui/badge'
import { Button } from '@pravahaone/ui/components/ui/button'

import { CheckoutPaymentStep } from './checkout-payment-step'

/** The `store.orders` translator, handed to the helpers below. */
type Translate = ReturnType<typeof useTranslations<'store.orders'>>

type BadgeVariant = NonNullable<ComponentProps<typeof Badge>['variant']>

/**
 * Returns the one word the row leads with: the order's state, or while it
 * is processing, the money's.
 */
const badgeOf = (
  order: OrderRow,
  t: Translate,
): { label: string; variant: BadgeVariant } => {
  switch (order.status ?? 'processing') {
    case 'cancelled':
      return { label: t('badge.cancelled'), variant: 'outline' }
    case 'completed':
      return { label: t('badge.completed'), variant: 'secondary' }
    case 'refunded':
      return { label: t('badge.refunded'), variant: 'destructive' }
    default:
      switch (order.payment?.status ?? 'authorized') {
        case 'failed':
          return { label: t('badge.paymentNeeded'), variant: 'destructive' }
        case 'paid':
          return { label: t('badge.paid'), variant: 'default' }
        case 'due':
          return { label: t('badge.payAtPickup'), variant: 'secondary' }
        default:
          return { label: t('badge.placed'), variant: 'default' }
      }
  }
}

/**
 * Returns whether the order is still in the store's hands and the customer
 * may cancel it: not while a payment they reported sending is open.
 */
const canCancel = (order: OrderRow): boolean =>
  (order.status ?? 'processing') === 'processing' &&
  (order.fulfillment?.status ?? 'pending') === 'pending' &&
  (order.payment?.status === 'authorized' ||
    order.payment?.status === 'paid' ||
    (order.payment?.status === 'due' && !order.payment.report))

/** Returns whether the hold was declined and the customer may pay again. */
const canPayAgain = (order: OrderRow): boolean =>
  (order.status ?? 'processing') === 'processing' &&
  (order.fulfillment?.status ?? 'pending') === 'pending' &&
  order.payment?.status === 'failed'

const titleOf = (
  product: null | string | undefined | { title?: null | string },
) => (typeof product === 'object' && product?.title ? product.title : null)

// ui-string: card brands are names, the same in every language
const CARD_BRAND_NAMES: Record<string, string> = {
  amex: 'American Express',
  diners: 'Diners Club',
  discover: 'Discover',
  jcb: 'JCB',
  mastercard: 'Mastercard',
  unionpay: 'UnionPay',
  visa: 'Visa',
}

/** A payment method as its message key. */
const METHOD_KEYS: Record<
  string,
  'bankTransfer' | 'card' | 'cash' | 'check' | 'other' | 'paypal' | 'zelle'
> = {
  // The platform's methods, whether Stripe took the money or staff
  // recorded it on an order paid when it was collected.
  card: 'card',
  'bank-transfer': 'bankTransfer',
  cash: 'cash',
  check: 'check',
  other: 'other',
  paypal: 'paypal',
  zelle: 'zelle',
}

/**
 * Returns the payment as a label: "Visa ending 4242", "Bank transfer (ACH,
 * wire)", or "Card" when nothing more was named.
 */
const paymentLabel = (payment: OrderRow['payment'], t: Translate): string => {
  const brand = payment?.cardBrand
    ? (CARD_BRAND_NAMES[payment.cardBrand] ?? payment.cardBrand)
    : null
  if (brand && payment?.cardLast4) {
    return t('cardEnding', { brand, last4: payment.cardLast4 })
  }
  if (brand) return brand
  if (!payment?.method) return t('methods.card')
  const key = METHOD_KEYS[payment.method]
  return key ? t(`methods.${key}`) : payment.method
}

/** Returns a day of the customer's own order, on the customer's clock. */
const dateLabel = (value: string, format: SiteFormatter, timeZone: string) =>
  format.dateTime(new Date(value), { dateStyle: 'medium', timeZone })

/**
 * Returns a moment of the order's money, a deadline too, as a time with its
 * zone named.
 */
const momentLabel = (value: string, format: SiteFormatter, timeZone: string) =>
  format.dateTime(
    new Date(value),
    zoneOptions(
      {
        dateStyle: 'medium',
        timeStyle: 'short',
      },
      timeZone,
    ),
  )

/**
 * Returns where the money stands, in a sentence: held, paid on a day,
 * declined, released, refunded.
 */
const paymentSentence = (
  order: OrderRow,
  currency: string,
  locale: string,
  format: SiteFormatter,
  t: Translate,
  timeZone: string,
): string => {
  const label = paymentLabel(order.payment, t)
  const payment = order.payment
  switch (payment?.status ?? (payment?.paidAt ? 'paid' : 'authorized')) {
    case 'paid':
      return payment?.paidAt
        ? t('sentence.paidAt', {
            date: momentLabel(payment.paidAt, format, timeZone),
            label,
          })
        : t('sentence.paid', { label })
    case 'failed':
      return payment?.payAgainBy
        ? t('sentence.declinedBy', {
            date: momentLabel(payment.payAgainBy, format, timeZone),
            label,
          })
        : t('sentence.declined', { label })
    case 'due':
      return t('sentence.dueAtPickup', {
        amount: formatAmount(
          order.lines?.total ?? order.amount ?? 0,
          currency,
          locale,
        ),
      })
    case 'released':
      // An order that was to be paid when collected never had a hold.
      return payment?.authorizedAt
        ? t('sentence.released', { label })
        : t('sentence.neverCharged')
    case 'refunded':
      return t('sentence.refunded', { label })
    default:
      return payment?.captureBy
        ? t('sentence.heldBy', {
            date: momentLabel(payment.captureBy, format, timeZone),
            label,
          })
        : t('sentence.held', { label })
  }
}

/**
 * The address as a parcel's label reads it: the name, the address in its
 * country's order, then the country.
 */
export const shippingAddressLines = (
  address: NonNullable<OrderRow['shippingAddress']>,
): string[] =>
  [
    [address.firstName, address.lastName].filter(Boolean).join(' '),
    ...addressLines({
      city: address.city,
      country: address.country,
      extendedAddress: address.addressLine2,
      postalCode: address.postalCode,
      state: address.state,
      streetAddress: address.addressLine1,
    }),
    address.country ? countryLabel(address.country as CountryCode) : null,
  ].filter((line): line is string => Boolean(line))

/** Returns how far the order has come, in words. */
const progressOf = (order: OrderRow, t: Translate): string => {
  if (order.status === 'refunded' || order.status === 'cancelled') return ''
  if (order.payment?.status === 'failed') {
    return t('progress.declined')
  }
  const status = order.fulfillment?.status ?? 'pending'
  if (status === 'collected') return t('progress.collected')
  if (status === 'shipped') {
    return order.fulfillment?.trackingReference
      ? t('progress.shippedTracking', {
          reference: order.fulfillment.trackingReference,
        })
      : t('progress.shipped')
  }
  if (order.fulfillmentMethod === 'pickup') {
    const at =
      typeof order.pickupLocation === 'object' && order.pickupLocation?.name
    return at
      ? t('progress.preparingCollectionAt', { location: at })
      : t('progress.preparingCollection')
  }
  return t('progress.preparingShipping')
}

/** What the orders page arrived with, read from its query on the server. */
type OrdersArrival = {
  /** The order the checkout just placed (`?placed=`). */
  placed?: null | string
  /** A payment made again that left the page and came back (`returnedPaymentOf`). */
  returnedPayment?: null | { intent: string; order: string }
}

/** What every orders page takes from the server. */
type OrdersPage = OrdersArrival & {
  /** The store's currency (`storeOptions(payload).currency.code`), for an order that names none. */
  currency: string
  locale: string
  /** The site's key for Stripe.js; without one there is no paying again. */
  stripePublishableKey?: string
}

/** The member's orders, on the account. */
export const OrdersSection = ({
  placed = null,
  returnedPayment = null,
  ...page
}: OrdersPage) => (
  <AccountGate locale={page.locale}>
    <MemberOrders {...page} placed={placed} returnedPayment={returnedPayment} />
  </AccountGate>
)

const MemberOrders = (props: Required<OrdersArrival> & OrdersPage) => {
  const { user } = useAccountUser()
  return (
    <OrdersContent
      {...props}
      payAgainReturn={(id) => `/${props.locale}${ORDERS_PATH}?pay-again=${id}`}
      source={useOrders(user.id)}
    />
  )
}

/**
 * A guest's order, opened by its link's key: the
 * same card as an account's orders, open, with the same acts on it, the
 * key carried on each; the payments reported ahead are an account's.
 */
export const GuestOrderSection = ({
  orderId,
  orderKey,
  placed = null,
  returnedPayment = null,
  ...page
}: OrdersPage & { orderId: string; orderKey: string }) => (
  <OrdersContent
    {...page}
    orderKey={orderKey}
    payAgainReturn={(id) =>
      `${guestOrderPath(page.locale, id, orderKey)}&pay-again=${encodeURIComponent(id)}`
    }
    placed={placed}
    returnedPayment={returnedPayment}
    source={useGuestOrder(orderId, orderKey)}
  />
)

/**
 * The details of one order, under its row: the items and lines, the
 * delivery, the payment. Every number is the order's own record, frozen
 * when it was paid.
 */
const OrderDetails = ({
  currency,
  guest,
  locale,
  onChanged,
  order,
  ways,
}: {
  /** The order's currency, or the store's where the order names none. */
  currency: string
  /**
   * Whether the order is a guest's, whose payment sent ahead nobody reports
   * here.
   */
  guest: boolean
  locale: string
  order: OrderRow
  /**
   * The organization's ways to pay outside the processor, for an order paid
   * at pickup.
   */
  ways: readonly PaymentInstruction[]
  /** Called once a payment is reported or taken back. */
  onChanged: () => void
}) => {
  const t = useTranslations('store.orders')
  const format = useSiteFormatter()
  const formatAs = useFormattingLocale()
  const timeZone = useReaderZone(useTimeZone())
  const money = (amount: number) => formatAmount(amount, currency, formatAs)
  const lines = order.lines
  const location =
    typeof order.pickupLocation === 'object' ? order.pickupLocation?.name : null
  return (
    <div className="grid gap-4 border-t pt-3 text-sm sm:grid-cols-2">
      <div className="flex flex-col gap-1">
        <h3 className="font-medium">{t('charges')}</h3>
        <dl className="grid grid-cols-[1fr_auto] gap-x-4 gap-y-0.5">
          {(order.items ?? []).map((item, index) => (
            <div className="contents" key={index}>
              <dt className="text-muted-foreground">
                {titleOf(item.product) ?? t('item')} × {item.quantity}
              </dt>
              <dd />
            </div>
          ))}
          <dt>{t('subtotal')}</dt>
          <dd className="text-end">{money(lines?.subtotal ?? 0)}</dd>
          {(lines?.discounts ?? []).map((discount, index) => (
            <div className="contents" key={index}>
              <dt>
                {discount.kind === 'coupon'
                  ? t('coupon', { label: discount.label })
                  : typeof discount.percent === 'number'
                    ? t('volume', { percent: String(discount.percent) })
                    : discount.label}
              </dt>
              <dd className="text-end">−{money(discount.amount)}</dd>
            </div>
          ))}
          {lines?.tax?.amount ? (
            <>
              <dt>{t('tax', { rate: String(lines.tax.rate ?? 0) })}</dt>
              <dd className="text-end">{money(lines.tax.amount)}</dd>
            </>
          ) : null}
          {order.fulfillmentMethod !== 'pickup' ? (
            <>
              <dt>{lines?.shipping?.label || t('shipping')}</dt>
              <dd className="text-end">
                {money(lines?.shipping?.amount ?? 0)}
              </dd>
            </>
          ) : null}
          <dt className="font-medium">{t('total')}</dt>
          <dd className="text-end font-medium">
            {money(lines?.total ?? order.amount ?? 0)}
          </dd>
        </dl>
      </div>
      <div className="flex flex-col gap-3">
        <div className="flex flex-col gap-1">
          <h3 className="font-medium">
            {order.fulfillmentMethod === 'pickup'
              ? t('collection')
              : t('delivery')}
          </h3>
          {order.fulfillmentMethod === 'pickup' ? (
            <p>
              {location ? t('collectAt', { location }) : t('collectInPerson')}
            </p>
          ) : order.shippingAddress ? (
            <address className="not-italic">
              {shippingAddressLines(order.shippingAddress).map((line) => (
                <span className="block" key={line}>
                  {line}
                </span>
              ))}
            </address>
          ) : null}
          {order.contactPhone ? (
            <p className="text-muted-foreground">
              {t('contact', { phone: order.contactPhone })}
            </p>
          ) : null}
        </div>
        <div className="flex flex-col gap-1">
          <h3 className="font-medium">{t('payment')}</h3>
          <p>
            {paymentSentence(order, currency, formatAs, format, t, timeZone)}
          </p>
          {order.payment?.status === 'due' && order.payment.report ? (
            <ReportedPayment
              locale={locale}
              onWithdrawn={onChanged}
              report={order.payment.report}
            />
          ) : order.payment?.status === 'due' ? (
            <>
              <PaymentWays
                heading={(row) =>
                  t('wayHeading', {
                    // A row of kind "other" carries its own name.
                    method:
                      row.method === 'other' || !METHOD_KEYS[row.method]
                        ? row.label
                        : t(`methods.${METHOD_KEYS[row.method]!}`),
                  })
                }
                rows={ways}
              />
              {!guest && (order.status ?? 'processing') === 'processing' ? (
                <ReportPayment
                  currency={currency}
                  doc={order.id}
                  instructions={ways}
                  locale={locale}
                  onReported={onChanged}
                  owing={
                    (order.lines?.total ?? order.amount ?? 0) -
                    (order.payment.entries ?? []).reduce(
                      (sum, entry) => sum + entry.amount,
                      0,
                    )
                  }
                  target="store.orders"
                />
              ) : null}
            </>
          ) : null}
        </div>
      </div>
    </div>
  )
}

type PayAgain = { clientSecret: string; orderId: string; total: number }

/** What a cancellation says, by what became of the money. */
const CANCELLED_KEYS = {
  none: 'cancelledUnpaid',
  refunded: 'cancelledRefunded',
  released: 'cancelledReleased',
} as const satisfies Record<CancelledMoney, string>

const OrdersContent = ({
  currency,
  locale,
  orderKey,
  payAgainReturn,
  placed,
  returnedPayment,
  source: { failed, orders, refresh },
  stripePublishableKey,
}: Required<OrdersArrival> &
  OrdersPage & {
    /** A guest's link's key, which every act on their order carries. */
    orderKey?: string
    /** The page a payment made again comes back to, for the order's id. */
    payAgainReturn: (id: string) => string
    source: ReturnType<typeof useOrders>
  }) => {
  const { resolved: colorScheme } = useColorScheme()
  const timeZone = useReaderZone(useTimeZone())
  const t = useTranslations('store.orders')
  const format = useSiteFormatter()
  const formatAs = useFormattingLocale()
  const refusal = useRefusalMessage(PROFILE_FIELD_REFUSALS)
  // What a payment recorded, or one that could not be, says.
  const [said, setSaid] = useState<null | { error?: string; notice?: string }>(
    null,
  )
  // The order shown open; a guest's page is their one order, open until
  // they close it ('').
  const [open, setOpen] = useState<null | string>(null)
  const [confirming, setConfirming] = useState<null | string>(null)
  const [payAgain, setPayAgain] = useState<null | PayAgain>(null)
  // How to pay an order at pickup: the organization's ways, offered for
  // orders, in the reader's language. None where the site wrote none.
  const ways = usePaymentInstructions({ locale, purpose: 'orders' })
  // A list that could not be read, or read again: the one already shown
  // stays beneath the word.
  const loadError = failed
    ? orders
      ? t('reloadFailed')
      : t('loadFailed')
    : null

  // An order cancelled, or a payment opened again; the row it is for is
  // busy until it is done.
  const act = useMutation({
    mutationFn: async ({
      kind,
      order,
    }: {
      kind: 'cancel' | 'pay'
      order: OrderRow
    }) => {
      const id = String(order.id)
      if (kind === 'cancel') {
        const cancelled = await cancelOrder(id, orderKey)
        if (!cancelled.ok) {
          throw new FormRefusal(refusal(cancelled.refused, t('cancelFailed')))
        }
        return { money: cancelled.result.money }
      }
      const opened = await openPayAgain(id, orderKey)
      if (!opened.ok) {
        throw new FormRefusal(refusal(opened.refused, t('startFailed')))
      }
      if (!opened.result.clientSecret) throw new FormRefusal(t('startFailed'))
      return { clientSecret: opened.result.clientSecret }
    },
    onMutate: () => setSaid(null),
    onSuccess: async (outcome, { order }) => {
      const id = String(order.id)
      if (outcome.clientSecret) {
        setPayAgain({
          clientSecret: outcome.clientSecret,
          orderId: id,
          total: order.lines?.total ?? order.amount ?? 0,
        })
        setOpen(id)
        return
      }
      setConfirming(null)
      await refresh()
    },
  })
  const busy = act.isPending ? String(act.variables.order.id) : null
  const cancelled =
    act.isSuccess && act.data.money
      ? {
          key: CANCELLED_KEYS[act.data.money],
          number: orderNumberOf(act.variables.order.id),
        }
      : null
  const notice = cancelled
    ? t(cancelled.key, { number: cancelled.number })
    : (said?.notice ?? null)
  const error =
    formError(
      act.error,
      act.variables?.kind === 'cancel' ? t('cancelFailed') : t('startFailed'),
    ) ??
    said?.error ??
    null

  // The server checks the payment with Stripe and records it; the list
  // is then read again, so the row shows what the server holds.
  const recordPaid = (orderId: string, paymentIntentID: string) =>
    markPaid(orderId, paymentIntentID, orderKey).then((recorded) => {
      if (!recorded.ok) {
        throw new FormRefusal(refusal(recorded.refused, t('paidNotRecorded')))
      }
      setPayAgain(null)
      act.reset()
      setSaid({ notice: t('paid', { number: orderNumberOf(orderId) }) })
      return refresh()
    })

  // A payment method that left the page returns with the intent in the
  // query; it is recorded once, on arrival.
  // StrictMode runs effects twice in development; the request goes once.
  const recorded = useRef(false)
  const recordReturnedPayment = useEffectEvent(() => {
    if (!returnedPayment || recorded.current) return
    recorded.current = true
    recordPaid(returnedPayment.order, returnedPayment.intent).catch(
      (caught: unknown) =>
        setSaid({ error: formError(caught, t('recordFailed')) ?? undefined }),
    )
  })
  useEffect(() => {
    recordReturnedPayment()
  }, [])

  const placedOrder = placed
    ? orders?.find((order) => String(order.id) === placed)
    : undefined

  return (
    <SettingsCard
      description={orderKey ? undefined : t('description')}
      title={
        orderKey && orders?.[0]
          ? t('order', { number: orderNumberOf(orders[0].id) })
          : t('title')
      }
    >
      {placedOrder && !notice ? (
        <FormStatus
          error={null}
          notice={t('placed', { number: orderNumberOf(placedOrder.id) })}
        />
      ) : null}
      <FormStatus error={error ?? loadError} notice={notice} />
      {orders === null && !loadError ? (
        <p className="text-sm opacity-70">{t('loading')}</p>
      ) : orders?.length === 0 ? (
        <p className="text-sm opacity-70">{t('empty')}</p>
      ) : orders ? (
        <ul className="flex flex-col gap-4">
          {orders.map((order) => {
            const id = String(order.id)
            const badge = badgeOf(order, t)
            const total = order.lines?.total ?? order.amount ?? 0
            const progress = progressOf(order, t)
            const expanded = open === id || (Boolean(orderKey) && open === null)
            const detailsId = `order-${order.id}-details`
            const paying = payAgain?.orderId === id
            return (
              <li
                className="flex flex-col gap-2 rounded-md border p-4"
                key={order.id}
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-col">
                    <span className="font-medium">
                      {t('order', { number: orderNumberOf(order.id) })}
                    </span>
                    <span className="text-sm text-muted-foreground">
                      {dateLabel(order.createdAt, format, timeZone)}
                    </span>
                  </div>
                  <div className="flex items-center gap-3">
                    <span className="font-medium">
                      {formatAmount(
                        total,
                        order.currency ?? currency,
                        formatAs,
                      )}
                    </span>
                    <Badge variant={badge.variant}>{badge.label}</Badge>
                  </div>
                </div>
                <ul className="text-sm text-muted-foreground">
                  {(order.items ?? []).map((item, index) => (
                    <li key={index}>
                      {titleOf(item.product) ?? t('item')} × {item.quantity}
                    </li>
                  ))}
                </ul>
                {progress ? <p className="text-sm">{progress}</p> : null}
                <div className="flex flex-wrap items-center gap-3">
                  <button
                    aria-controls={detailsId}
                    aria-expanded={expanded}
                    className="flex items-center gap-1 text-sm text-muted-foreground underline-offset-4 hover:text-foreground hover:underline"
                    onClick={() => setOpen(expanded ? '' : id)}
                    type="button"
                  >
                    {expanded ? t('hideDetails') : t('details')}
                    <ChevronDown
                      aria-hidden
                      className={`size-4 transition-transform ${expanded ? 'rotate-180' : ''}`}
                    />
                  </button>
                  {canPayAgain(order) && stripePublishableKey && !paying ? (
                    <Button
                      disabled={busy === id}
                      onClick={() => act.mutate({ kind: 'pay', order })}
                      size="sm"
                      type="button"
                    >
                      {busy === id ? t('starting') : t('payAgain')}
                    </Button>
                  ) : null}
                  {canCancel(order) && confirming !== id ? (
                    <Button
                      disabled={busy === id}
                      onClick={() => setConfirming(id)}
                      size="sm"
                      type="button"
                      variant="outline"
                    >
                      {t('cancelOrder')}
                    </Button>
                  ) : null}
                </div>
                {confirming === id ? (
                  <div
                    className="flex flex-wrap items-center gap-3 rounded-md border p-3 text-sm"
                    role="group"
                    aria-label={t('cancelOrderNumber', {
                      number: orderNumberOf(order.id),
                    })}
                  >
                    <span>
                      {order.payment?.status === 'paid'
                        ? t('confirmCancelPaid')
                        : order.payment?.status === 'due'
                          ? t('confirmCancelDue')
                          : t('confirmCancelHeld')}
                    </span>
                    <Button
                      disabled={busy === id}
                      onClick={() => act.mutate({ kind: 'cancel', order })}
                      size="sm"
                      type="button"
                      variant="destructive"
                    >
                      {busy === id ? t('cancelling') : t('confirmYes')}
                    </Button>
                    <Button
                      disabled={busy === id}
                      onClick={() => setConfirming(null)}
                      size="sm"
                      type="button"
                      variant="ghost"
                    >
                      {t('keep')}
                    </Button>
                  </div>
                ) : null}
                {expanded ? (
                  <div className="flex flex-col gap-4" id={detailsId}>
                    <OrderDetails
                      currency={order.currency ?? currency}
                      guest={Boolean(orderKey)}
                      locale={locale}
                      onChanged={() => void refresh()}
                      order={order}
                      ways={ways}
                    />
                    {paying && stripePublishableKey ? (
                      <div className="flex flex-col gap-2 border-t pt-3">
                        <h3 className="text-sm font-medium">{t('payAgain')}</h3>
                        <CheckoutPaymentStep
                          clientSecret={payAgain.clientSecret}
                          dark={colorScheme === 'dark'}
                          locale={locale}
                          onPaid={(paymentIntentId) =>
                            recordPaid(id, paymentIntentId)
                          }
                          publishableKey={stripePublishableKey}
                          returnUrl={`${window.location.origin}${payAgainReturn(id)}`}
                          total={formatAmount(
                            payAgain.total,
                            order.currency ?? currency,
                            formatAs,
                          )}
                        />
                      </div>
                    ) : null}
                  </div>
                ) : null}
              </li>
            )
          })}
        </ul>
      ) : null}
    </SettingsCard>
  )
}
