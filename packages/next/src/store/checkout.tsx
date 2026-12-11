'use client'

import {
  useCallback,
  useEffect,
  useEffectEvent,
  useMemo,
  useRef,
  useState,
} from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { useMutation } from '@tanstack/react-query'
import { Minus, Plus, Trash2 } from 'lucide-react'
import { useTranslations } from 'next-intl'

import {
  useCart,
  useCurrency,
  useEcommerce,
  usePayments,
} from '@payloadcms/plugin-ecommerce/client/react'
import { convertLexicalToPlaintext } from '@payloadcms/richtext-lexical/plaintext'

import { browserZone } from '@pravahaone/core/api'
import type { CountryCode } from '@pravahaone/core/lib'
import { turnstileEnabled, useRefusalMessage } from '@pravahaone/core/react'
import { Media, useFormattingLocale } from '@pravahaone/next/content'
import { useCurrentUser } from '@pravahaone/payload-profile/client/react'
import { PROFILE_FIELD_REFUSALS } from '@pravahaone/payload-profile/lib'
import { useCartQuote } from '@pravahaone/payload-store/client/react'
import {
  checkoutPath,
  guestOrderPath,
  ordersPath,
  PICKUP_PAYMENT_METHOD,
  priceOf,
  productPath,
  type FulfillmentRequest,
} from '@pravahaone/payload-store/lib'
import type {
  Media as MediaType,
  PickupLocation,
  VariantOption,
  VariantType,
} from '@pravahaone/payload-store/types'
import { useColorScheme } from '@pravahaone/theme/react'
import { FormStatus } from '@pravahaone/ui/components/feedback/form-status'
import { Button } from '@pravahaone/ui/components/ui/button'

import {
  CheckoutFulfillmentStep,
  type FulfillmentChoice,
} from './checkout-fulfillment-step'
import {
  CheckoutGuestDetails,
  type GuestDetails,
} from './checkout-guest-details'
import { CheckoutPaymentStep } from './checkout-payment-step'
import { CheckoutSummary } from './checkout-summary'
import { prefillCheckoutAddress } from './prefill-checkout-address'
import { guestCartSecret } from './store-provider'

function isObject<T>(
  value: null | number | string | T | undefined,
): value is T {
  return typeof value === 'object' && value !== null
}

type NonNullableImage = {
  media: MediaType | string
  isPrimary?: boolean | null
  id?: string | null
}

/** The choice as the server prices and records it, once it says enough to. */
const fulfillmentOf = (choice: FulfillmentChoice): FulfillmentRequest | null =>
  choice.method === 'pickup'
    ? choice.pickupLocationId
      ? { method: 'pickup', pickupLocationId: choice.pickupLocationId }
      : null
    : choice.given
      ? { address: choice.given, method: 'ship' }
      : choice.address?.id
        ? { method: 'ship', addressId: choice.address.id }
        : null

/** Whether a guest's address reads as one: the server checks it again. */
const looksLikeEmail = (value: string) =>
  /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value)

/** Where an order placed sends the customer: a guest to the order's page, by its key; a member to their orders. */
const placedPath = (
  locale: string,
  placed: { orderID?: number | string; orderKey?: string },
) =>
  placed.orderKey && placed.orderID !== undefined
    ? `${guestOrderPath(locale, placed.orderID, placed.orderKey)}&placed=${encodeURIComponent(String(placed.orderID))}`
    : ordersPath(locale, placed.orderID)

/** What Stripe puts in the query when a payment method leaves the page and returns. */
/**
 * The reason a payment step failed, in words. The plugin's client throws the
 * response body as the error's message, a JSON envelope; `refusal` words
 * what the server named in it, and anything else is the fallback, which is
 * what the customer most often needs to read.
 */
const reasonOf = (
  error: unknown,
  fallback: string,
  refusal: (body: unknown, fallback: string) => string,
): string => {
  if (!(error instanceof Error) || !error.message) return fallback
  try {
    return refusal(JSON.parse(error.message), fallback)
  } catch {
    return fallback
  }
}

type Payment = {
  clientSecret: string
  paymentIntentID: string
  /** Where a payment method that leaves the page comes back to. */
  returnUrl: string
  total: number
}

/** The card step as it was opened, for the price inputs it was opened on. */
type Opened = Payment & { for: object }

/** What the server prices and records an order with; a guest says who buys. */
type PaymentRequest = {
  /** A guest's answer to the page's challenge. */
  captchaToken?: null | string
  contactPhone: null | string
  coupon: null | string
  customerEmail?: string
  customerName?: null | string
  fulfillment: FulfillmentRequest
  locale: string
  /** The browser's zone, which a guest's mail reads its times on. */
  timeZone: null | string
}

/**
 * What an order placed answers: a guest's comes with the key its page opens by.
 */
type Placed = { orderID?: number | string; orderKey?: string }

/** A step of paying, as the checkout asks the server for it. */
type PayStep =
  | { kind: 'card'; paymentIntentID: string }
  | { kind: 'pickup'; request: PaymentRequest }
  | { for: object; kind: 'start'; request: PaymentRequest; total: number }

type CheckoutProps = {
  defaultCountry: CountryCode
  locale: string
  pickupLocations: PickupLocation[]
  /**
   * The PaymentIntent the page arrived with, read from its query on the
   * server (`returnedIntentOf`): a payment method that left the page and
   * came back.
   */
  returnedIntent?: null | string
  /** The site's key for Stripe.js; without one there is no payment step. */
  stripePublishableKey?: string
}

/**
 * The checkout, for a signed-in customer or a guest, once the session is read, so a member never sees a guest's fields
 * first.
 */
export const Checkout = (props: CheckoutProps) => {
  const t = useTranslations('store.checkout')
  const { isLoading } = useCurrentUser()
  return isLoading ? (
    <p className="text-sm opacity-70">{t('loading')}</p>
  ) : (
    <CheckoutForm {...props} />
  )
}

/**
 * The cart with its quantities, who buys where it is a guest, the
 * fulfillment step, the summary the server prices, and the payment step. The
 * estimate is fetched whenever the fulfillment or the
 * coupon changes and shown before any card is asked for; the payment
 * step opens a PaymentIntent for the same cart priced the same way, and
 * any change after that closes the step until it is opened again, so
 * the card is only ever charged the total on screen. Once Stripe has
 * confirmed the payment the server records the order and the customer
 * lands on their orders, a guest on the order's own page with the cart
 * let go. One shared error region serves every cart
 * action: a failure is a network blip, and the control stays where it
 * was for the retry.
 */
const CheckoutForm = ({
  defaultCountry,
  locale,
  pickupLocations,
  returnedIntent = null,
  stripePublishableKey,
}: CheckoutProps) => {
  const router = useRouter()
  const { user } = useCurrentUser()
  const {
    cart,
    decrementItem,
    incrementItem,
    isLoading: cartLoading,
    removeItem,
  } = useCart()
  const { confirmOrder, initiatePayment } = usePayments()
  const { clearSession } = useEcommerce()
  const { currency, formatCurrency: formatIn } = useCurrency()
  const t = useTranslations('store.checkout')
  const refusal = useRefusalMessage(PROFILE_FIELD_REFUSALS)
  const formatAs = useFormattingLocale()
  const formatCurrency = useCallback(
    (amount: number) => formatIn(amount, { locale: formatAs }),
    [formatIn, formatAs],
  )
  const { resolved: colorScheme } = useColorScheme()

  // A line's quantity changed, or the line removed; the line is busy
  // until the cart says it is done. Decrementing at one removes the line,
  // the plugin's own default.
  const changeItem = useMutation({
    mutationFn: ({
      change,
      itemId,
    }: {
      change: 'decrement' | 'increment' | 'remove'
      itemId: string
    }) =>
      change === 'remove'
        ? removeItem(itemId)
        : change === 'increment'
          ? incrementItem(itemId)
          : decrementItem(itemId),
  })
  const pendingItemId = changeItem.isPending
    ? changeItem.variables.itemId
    : null
  const itemError = !changeItem.isError
    ? null
    : changeItem.variables?.change === 'remove'
      ? t('removeFailed')
      : t('quantityFailed')

  const [choice, setChoice] = useState<FulfillmentChoice>(() => ({
    method: 'ship',
    pickupLocationId: null,
    address: null,
    contactPhone: user ? (prefillCheckoutAddress(user).phone ?? '') : '',
    given: null,
  }))
  // A guest says who buys: the address the order is sent to, and a name,
  // and answers the page's challenge, which each opened payment spends.
  const [guest, setGuest] = useState<GuestDetails>({
    captchaToken: null,
    email: '',
    name: '',
  })
  const resetCaptcha = useRef<(() => void) | null>(null)
  // The phone arrives with the user, after the first render: the account's
  // fills an empty field once for each member, never over what was typed.
  const [phoneFilledFor, setPhoneFilledFor] = useState(user?.id ?? null)
  if (user && phoneFilledFor !== user.id) {
    setPhoneFilledFor(user.id)
    if (!choice.contactPhone) {
      setChoice({
        ...choice,
        contactPhone: prefillCheckoutAddress(user).phone ?? '',
      })
    }
  }
  const [couponCode, setCouponCode] = useState('')
  const [opened, setOpened] = useState<null | Opened>(null)
  const [payWhenCollected, setPayWhenCollected] = useState(false)
  // The order placed, the browser on its way to the orders page.
  const [leaving, setLeaving] = useState(false)
  const fulfillment = useMemo(() => fulfillmentOf(choice), [choice])
  const itemCount = (cart?.items ?? []).length

  // A step of paying: the card step opened for the cart priced as it is,
  // a card payment recorded by the server from its PaymentIntent, or an
  // order placed to be paid when it is collected, which has no card step:
  // the server prices the cart again and records the order as due. An
  // order placed takes the customer to their orders.
  const pay = useMutation({
    mutationFn: async (step: PayStep): Promise<{ opened: Opened } | Placed> => {
      if (step.kind === 'card') {
        return (await confirmOrder('stripe', {
          additionalData: { paymentIntentID: step.paymentIntentID },
        })) as Placed
      }
      if (step.kind === 'pickup') {
        const transaction = (await initiatePayment(PICKUP_PAYMENT_METHOD, {
          additionalData: step.request,
        })) as { transactionID?: number | string }
        if (!transaction.transactionID) throw new Error(t('startFailed'))
        return (await confirmOrder(PICKUP_PAYMENT_METHOD, {
          additionalData: { transactionID: transaction.transactionID },
        })) as Placed
      }
      const started = (await initiatePayment('stripe', {
        additionalData: step.request,
      })) as { clientSecret?: string; paymentIntentID?: string }
      if (!started.clientSecret || !started.paymentIntentID) {
        throw new Error(t('startFailed'))
      }
      return {
        opened: {
          clientSecret: started.clientSecret,
          for: step.for,
          paymentIntentID: started.paymentIntentID,
          returnUrl: `${window.location.origin}${checkoutPath(locale)}`,
          total: step.total,
        },
      }
    },
    onSuccess: (result) => {
      if ('opened' in result) {
        setOpened(result.opened)
        return
      }
      setLeaving(true)
      // A guest's cart is spent; the next visit opens a new one.
      if (result.orderKey) clearSession()
      router.push(placedPath(locale, result))
    },
    onSettled: (_result, _error, attempt) => {
      if (user || attempt.kind === 'card') return
      setGuest((current) => ({ ...current, captchaToken: null }))
      resetCaptcha.current?.()
    },
  })
  const step = pay.isPending ? pay.variables.kind : null

  // A payment method that left the page returns with the intent in the
  // query. The order is recorded from it once the cart it was for is
  // restored, once rather than on every read of it, and the page says the
  // order is being placed until that ends; a failure is reported and the
  // payment step comes back.
  const [returnError, setReturnError] = useState<null | string>(null)
  const recordReturnedOrder = useEffectEvent((paymentIntentID: string) =>
    confirmOrder('stripe', { additionalData: { paymentIntentID } })
      .then((placed) => {
        if ((placed as Placed).orderKey) clearSession()
        router.push(placedPath(locale, placed as Placed))
      })
      .catch((error: unknown) =>
        setReturnError(reasonOf(error, t('recordFailed'), refusal)),
      ),
  )
  const cartId = cart?.id
  // StrictMode runs effects twice in development; an intent is confirmed once.
  const confirmed = useRef<null | string>(null)
  useEffect(() => {
    if (cartId == null || !returnedIntent) return
    if (confirmed.current === returnedIntent) return
    confirmed.current = returnedIntent
    void recordReturnedOrder(returnedIntent)
  }, [returnedIntent, cartId])
  const placing =
    (step !== null && step !== 'start') ||
    leaving ||
    (returnedIntent !== null && returnError === null)
  const starting = step === 'start'
  const paymentError = pay.error
    ? reasonOf(
        pay.error,
        pay.variables?.kind === 'card' ? t('recordFailed') : t('startFailed'),
        refusal,
      )
    : returnError

  // What the price is made from. A quote, and the payment step opened on
  // one, belong to the inputs they were made for: anything that changes the
  // price is a new object here, the payment step closes, and the quote is
  // asked for again. The cart's lines change the price too; the cart object
  // is the signal.
  const quoteInputs = useMemo(
    () =>
      fulfillment && itemCount > 0 && (user || cart?.id != null)
        ? { cart, couponCode, fulfillment, locale, user }
        : null,
    [cart, couponCode, fulfillment, itemCount, locale, user],
  )

  // The cart the page shows is priced: a member's by its id, a guest's by
  // its id and the secret it was opened with.
  const quote = useCartQuote(
    quoteInputs && {
      cart: quoteInputs.cart,
      cartID: quoteInputs.cart?.id,
      coupon: quoteInputs.couponCode,
      fulfillment: quoteInputs.fulfillment,
      locale: quoteInputs.locale,
      ...(quoteInputs.user ? {} : { secret: guestCartSecret() }),
    },
  )

  // The last quote stays on screen while the next is asked for.
  const quoting =
    quoteInputs !== null && (quote.isPending || quote.isPlaceholderData)
  const quoteResponse = quoteInputs ? (quote.data ?? null) : null
  const payment = opened?.for === quoteInputs ? opened : null

  const onChoice = useCallback((next: FulfillmentChoice) => setChoice(next), [])

  const total = quoteResponse?.quote.total
  const buyerKnown = Boolean(user) || looksLikeEmail(guest.email.trim())
  const challenged =
    Boolean(user) || !turnstileEnabled || Boolean(guest.captchaToken)
  const ready =
    typeof total === 'number' &&
    total > 0 &&
    fulfillment !== null &&
    buyerKnown &&
    challenged &&
    (choice.method === 'pickup' || choice.contactPhone.trim() !== '')

  // The server says whether this order may be paid when it is collected;
  // a choice made for a pickup does not survive a change to shipping.
  const mayPayAtPickup = quoteResponse?.payAtPickup === true
  const atPickup = mayPayAtPickup && payWhenCollected

  // What the server is asked to price and record the order with.
  const request = fulfillment && {
    contactPhone: choice.contactPhone.trim() || null,
    coupon: couponCode || null,
    ...(user
      ? {}
      : {
          captchaToken: guest.captchaToken,
          customerEmail: guest.email.trim(),
          customerName: guest.name.trim() || null,
        }),
    fulfillment,
    locale,
    timeZone: browserZone(),
  }

  const items = cart?.items ?? []

  return (
    <div className="flex flex-col gap-10">
      <section className="flex flex-col gap-3">
        <h2 className="text-lg font-medium">{t('cart')}</h2>
        {cartLoading ? (
          <p className="text-sm opacity-70">{t('cartLoading')}</p>
        ) : items.length === 0 ? (
          <p className="text-sm opacity-70">{t('cartEmpty')}</p>
        ) : (
          <ul className="flex flex-col gap-3">
            {items.map((item) => {
              const product = isObject(item.product) ? item.product : null
              const productId = product ? product.id : item.product
              const variant = isObject(item.variant) ? item.variant : null
              const variantId = variant ? variant.id : item.variant

              // "Size: Large, Color: Red": each option with the label of
              // its type, which the cart query resolves three hops deep.
              const resolvedOptions: VariantOption[] = (
                variant?.options ?? []
              ).filter(isObject<VariantOption>)
              const variantOptionsLabel = resolvedOptions
                .map((option) => {
                  const typeLabel = isObject<VariantType>(option.variantType)
                    ? option.variantType.label
                    : null
                  return typeLabel
                    ? `${typeLabel}: ${option.label}`
                    : option.label
                })
                .join(', ')

              const unitPrice = variant
                ? priceOf(variant, currency.code)
                : priceOf(product, currency.code)
              const lineTotal =
                typeof unitPrice === 'number'
                  ? unitPrice * item.quantity
                  : undefined

              // A variant's own images and description win over the
              // product's; the variant's admin title never shows.
              const images: NonNullableImage[] =
                variant?.images && variant.images.length > 0
                  ? variant.images
                  : (product?.images ?? [])
              const primaryImage =
                images.find(
                  (image): image is NonNullableImage & { media: MediaType } =>
                    Boolean(image.isPrimary) &&
                    typeof image.media === 'object' &&
                    image.media !== null,
                ) ??
                images.find(
                  (image): image is NonNullableImage & { media: MediaType } =>
                    typeof image.media === 'object' && image.media !== null,
                )

              const description =
                variant?.description ||
                (product?.description
                  ? convertLexicalToPlaintext({ data: product.description })
                  : '')

              const title = product ? product.title : 'Item'
              // `?variant=` lands the customer back on the exact variant.
              const href = product?.slug
                ? `${productPath(locale, product.slug)}${
                    variant ? `?variant=${variant.id}` : ''
                  }`
                : null

              const itemId = item.id ?? undefined

              return (
                <li
                  className="flex gap-4 rounded-md border p-3"
                  key={itemId ?? `${productId}-${variantId ?? ''}`}
                >
                  <div className="relative size-16 shrink-0 overflow-hidden rounded-md bg-muted">
                    {primaryImage ? (
                      <Media
                        alt=""
                        fill
                        imgClassName="object-cover"
                        pictureClassName="block"
                        resource={primaryImage.media}
                        size="64px"
                      />
                    ) : null}
                  </div>

                  <div className="flex min-w-0 flex-1 flex-col gap-1">
                    <div className="flex items-start justify-between gap-2">
                      {href ? (
                        <Link
                          className="font-medium hover:underline"
                          href={href}
                        >
                          {title}
                        </Link>
                      ) : (
                        <span className="font-medium">{title}</span>
                      )}

                      {itemId ? (
                        <button
                          aria-label={t('remove', { title })}
                          className="flex size-8 shrink-0 items-center justify-center rounded-md text-muted-foreground transition-colors hover:bg-accent hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none disabled:opacity-50"
                          disabled={pendingItemId === itemId}
                          onClick={() =>
                            changeItem.mutate({ change: 'remove', itemId })
                          }
                          type="button"
                        >
                          <Trash2 aria-hidden className="size-4" />
                        </button>
                      ) : null}
                    </div>

                    {variantOptionsLabel ? (
                      <p className="text-sm text-muted-foreground">
                        {variantOptionsLabel}
                      </p>
                    ) : null}

                    {description ? (
                      <p className="line-clamp-2 text-sm text-muted-foreground">
                        {description}
                      </p>
                    ) : null}

                    {itemId ? (
                      <div className="mt-1 flex items-center justify-between gap-2">
                        <div className="flex items-center gap-2">
                          <button
                            aria-label={t('decrease', { title })}
                            className="flex size-7 shrink-0 items-center justify-center rounded-md border text-muted-foreground transition-colors hover:bg-accent hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none disabled:opacity-50"
                            disabled={pendingItemId === itemId}
                            onClick={() =>
                              changeItem.mutate({ change: 'decrement', itemId })
                            }
                            type="button"
                          >
                            <Minus aria-hidden className="size-3.5" />
                          </button>

                          <span className="min-w-6 text-center text-sm text-muted-foreground">
                            {item.quantity}
                          </span>

                          <button
                            aria-label={t('increase', { title })}
                            className="flex size-7 shrink-0 items-center justify-center rounded-md border text-muted-foreground transition-colors hover:bg-accent hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none disabled:opacity-50"
                            disabled={pendingItemId === itemId}
                            onClick={() =>
                              changeItem.mutate({ change: 'increment', itemId })
                            }
                            type="button"
                          >
                            <Plus aria-hidden className="size-3.5" />
                          </button>
                        </div>

                        {typeof lineTotal === 'number' ? (
                          <span className="text-sm font-medium">
                            {formatCurrency(lineTotal)}
                            {item.quantity > 1 && (
                              <span className="ms-1 font-normal text-muted-foreground">
                                {t('each', {
                                  price: formatCurrency(unitPrice as number),
                                })}
                              </span>
                            )}
                          </span>
                        ) : null}
                      </div>
                    ) : (
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-sm text-muted-foreground">
                          {t('quantity', { count: item.quantity })}
                        </span>

                        {typeof lineTotal === 'number' ? (
                          <span className="text-sm font-medium">
                            {formatCurrency(lineTotal)}
                          </span>
                        ) : null}
                      </div>
                    )}
                  </div>
                </li>
              )
            })}
          </ul>
        )}

        <FormStatus error={itemError} notice={null} />
      </section>

      {user ? null : (
        <CheckoutGuestDetails
          onCaptchaReady={(reset) => {
            resetCaptcha.current = reset
          }}
          onCaptchaToken={(token) =>
            setGuest((current) => ({ ...current, captchaToken: token }))
          }
          onChange={setGuest}
          value={guest}
        />
      )}

      <section className="flex flex-col gap-3">
        <h2 className="text-lg font-medium">{t('delivery')}</h2>
        <CheckoutFulfillmentStep
          choice={choice}
          defaultCountry={defaultCountry}
          onChange={onChoice}
          pickupLocations={pickupLocations}
          user={user}
        />
      </section>

      <section className="flex flex-col gap-3">
        <h2 className="text-lg font-medium">{t('summary')}</h2>
        <CheckoutSummary
          couponCode={couponCode}
          format={formatCurrency}
          loading={quoting}
          onCouponChange={setCouponCode}
          response={quoteResponse}
        />
      </section>

      <section className="flex flex-col gap-3">
        <h2 className="text-lg font-medium">{t('payment')}</h2>
        {mayPayAtPickup && !placing && !payment ? (
          <fieldset className="flex flex-col gap-2 text-sm">
            <legend className="mb-1 font-medium">{t('payChoice')}</legend>
            <label className="flex items-center gap-2">
              <input
                checked={!payWhenCollected}
                name="pay-when"
                onChange={() => setPayWhenCollected(false)}
                type="radio"
              />
              {t('payByCard')}
            </label>
            <label className="flex items-center gap-2">
              <input
                checked={payWhenCollected}
                name="pay-when"
                onChange={() => setPayWhenCollected(true)}
                type="radio"
              />
              {t('payAtPickup')}
            </label>
          </fieldset>
        ) : null}
        {atPickup ? (
          placing ? (
            <p className="text-sm opacity-70">{t('placingOrder')}</p>
          ) : (
            <div className="flex flex-col gap-3">
              <p className="text-sm opacity-70">{t('payAtPickupNote')}</p>
              <Button
                className="self-start"
                disabled={!ready || quoting}
                onClick={() =>
                  request && pay.mutate({ kind: 'pickup', request })
                }
                type="button"
              >
                {t('placeOrder')}
              </Button>
            </div>
          )
        ) : !stripePublishableKey ? (
          <p className="text-sm opacity-70">{t('notConfigured')}</p>
        ) : placing ? (
          <p className="text-sm opacity-70">{t('recording')}</p>
        ) : payment ? (
          <CheckoutPaymentStep
            clientSecret={payment.clientSecret}
            dark={colorScheme === 'dark'}
            locale={locale}
            onPaid={(paymentIntentID) =>
              Promise.resolve(pay.mutate({ kind: 'card', paymentIntentID }))
            }
            publishableKey={stripePublishableKey}
            returnUrl={payment.returnUrl}
            total={formatCurrency(payment.total)}
          />
        ) : (
          <div className="flex flex-col gap-3">
            <p className="text-sm opacity-70">
              {ready
                ? t('authorized')
                : !buyerKnown
                  ? t('needEmail')
                  : !challenged
                    ? t('needCheck')
                    : choice.method === 'ship' && !choice.contactPhone.trim()
                      ? t('needPhone')
                      : t('needChoice')}
            </p>
            <Button
              className="self-start"
              disabled={!ready || starting || quoting}
              onClick={() =>
                request &&
                quoteInputs &&
                typeof total === 'number' &&
                pay.mutate({
                  for: quoteInputs,
                  kind: 'start',
                  request,
                  total,
                })
              }
              type="button"
            >
              {starting ? t('starting') : t('toPayment')}
            </Button>
          </div>
        )}
        <FormStatus error={paymentError} notice={null} />
      </section>
    </div>
  )
}
