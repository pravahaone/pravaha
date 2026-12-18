'use client'

import {
  useCallback,
  useEffect,
  useEffectEvent,
  useId,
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

import { getBrowserZone } from '@pravahaone/core/api'
import type { CountryCode } from '@pravahaone/core/lib'
import {
  turnstileEnabled,
  useHydrated,
  useRefusalMessage,
} from '@pravahaone/core/react'
import { Media, useFormattingLocale } from '@pravahaone/next/content'
import { TermsCheckbox, type LegalLinks } from '@pravahaone/next/profile'
import { useCurrentUser } from '@pravahaone/payload-profile/client/react'
import { PROFILE_FIELD_REFUSALS } from '@pravahaone/payload-profile/lib'
import { confirmMemberOrder } from '@pravahaone/payload-store/api'
import { useCartQuote } from '@pravahaone/payload-store/client/react'
import {
  buildGuestOrderPath,
  buildOrdersPath,
  PICKUP_PAYMENT_METHOD,
  getPrice,
  buildProductPath,
  type FulfillmentRequest,
} from '@pravahaone/payload-store/lib'
import type {
  Media as MediaType,
  PickupLocation,
  VariantOption,
  VariantType,
} from '@pravahaone/payload-store/types'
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
import { CheckoutSummary } from './checkout-summary'
import { isPopulated } from './is-populated'
import { prefillCheckoutAddress } from './prefill-checkout-address'
import { getGuestCartSecret, getStoredGuestCart } from './store-provider'

type NonNullableImage = {
  media: MediaType | string
  isPrimary?: boolean | null
  id?: string | null
}

/**
 * Returns the choice as the server prices and records it, once it says
 * enough to.
 */
const buildFulfillmentRequest = (
  choice: FulfillmentChoice,
): FulfillmentRequest | null =>
  choice.method === 'pickup'
    ? choice.pickupLocationId
      ? { method: 'pickup', pickupLocationId: choice.pickupLocationId }
      : null
    : choice.given
      ? { address: choice.given, method: 'ship' }
      : choice.address?.id
        ? { method: 'ship', addressId: choice.address.id }
        : null

/** Returns whether a guest's email address looks like one; checked again. */
const looksLikeEmail = (value: string) =>
  /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value)

/**
 * Returns where a placed order sends the customer: a guest to the order's
 * page, by its key; a member to their orders.
 */
const buildPlacedOrderPath = (
  locale: string,
  placed: { orderID?: number | string; orderKey?: string },
) =>
  placed.orderKey && placed.orderID !== undefined
    ? `${buildGuestOrderPath(locale, placed.orderID, placed.orderKey)}&placed=${encodeURIComponent(String(placed.orderID))}`
    : buildOrdersPath(locale, placed.orderID)

/**
 * Returns the reason a payment step failed, in words. The plugin's client
 * throws the response body, a JSON envelope, as the error's message;
 * `refusal` words what the server named in it, and anything else is the
 * fallback, which is what the customer most often needs to read.
 */
const getErrorReason = (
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

/** What the server prices and records an order with; a guest says who buys. */
type PaymentRequest = {
  /**
   * Whether the site's terms of use were ticked, sent where they are
   * published.
   */
  acceptedTerms?: boolean
  /** A guest's answer to the page's challenge. */
  captchaToken?: null | string
  contactPhone: null | string
  coupon: null | string
  customerEmail?: string
  customerName?: null | string
  fulfillment: FulfillmentRequest
  locale: string
  /** What the customer wants the store to know. */
  note: null | string
  /** The browser's zone, which a guest's mail reads its times on. */
  timezone: null | string
}

/**
 * What an order placed answers: a guest's comes with the key its page opens by.
 */
type Placed = { orderID?: number | string; orderKey?: string }

/** A step of paying, as the checkout asks the server for it. */
type PayStep =
  | { kind: 'pickup'; request: PaymentRequest }
  | { kind: 'start'; request: PaymentRequest }

type CheckoutProps = {
  defaultCountry: CountryCode
  locale: string
  pickupLocations: PickupLocation[]
  /**
   * The Stripe Checkout session the page arrived with, read from its query
   * on the server (`getReturnedSession`): the customer is back from Stripe's
   * page.
   */
  returnedSession?: null | string
  /**
   * Whether the site takes card payments through Stripe; without it there is
   * no card payment.
   */
  stripeConfigured?: boolean
  /**
   * What the terms tick states and links to, where the site has published
   * terms; none asks for no tick.
   */
  terms?: LegalLinks | null
}

/**
 * The checkout, for a signed-in customer or a guest, once the session is
 * read, so a member never sees a guest's fields first.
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
 * The checkout form: the cart with its quantities, who buys where it is a
 * guest, the fulfillment step, the summary the server prices, and the
 * payment step, behind the terms tick where the site publishes terms. The
 * estimate is fetched again whenever the fulfillment or the coupon changes.
 *
 * The payment step opens a Stripe Checkout page for the same cart priced
 * the same way, where the customer enters their card. Back from it, the
 * server records the order and the customer lands on their orders, a guest
 * on the order's own page. One shared error region serves every cart
 * action, and the control stays where it was for a retry.
 */
const CheckoutForm = ({
  defaultCountry,
  locale,
  pickupLocations,
  returnedSession = null,
  stripeConfigured,
  terms = null,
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
  const tSummary = useTranslations('store.summary')
  const tRefusals = useTranslations('store.refusals')
  const refusal = useRefusalMessage(PROFILE_FIELD_REFUSALS)
  const formatAs = useFormattingLocale()
  const formatCurrency = useCallback(
    (amount: number) => formatIn(amount, { locale: formatAs }),
    [formatIn, formatAs],
  )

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
    note: '',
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
  const [payWhenCollected, setPayWhenCollected] = useState(false)
  // The order placed, the browser on its way to the orders page.
  const [leaving, setLeaving] = useState(false)
  // The browser on its way to Stripe's page.
  const [toStripe, setToStripe] = useState(false)
  const fulfillment = useMemo(() => buildFulfillmentRequest(choice), [choice])
  const itemCount = (cart?.items ?? []).length
  // The terms tick, where the site publishes terms: a step tried without
  // it goes nowhere, says what is missing and moves focus to the tick.
  const termsId = useId()
  const termsTick = useRef<HTMLElement>(null)
  const ticked = useRef(false)
  const [untick, setUntick] = useState(false)

  // A step of paying: Stripe's Checkout page opened for the cart priced as
  // it is, which the browser goes to, or an order placed to be paid when it
  // is collected, which has no card step: the server prices the cart again
  // and records the order as due. An order placed takes the customer to
  // their orders.
  const pay = useMutation({
    mutationFn: async (step: PayStep): Promise<{ url: string } | Placed> => {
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
      })) as { url?: string }
      if (!started.url) throw new Error(t('startFailed'))
      return { url: started.url }
    },
    onSuccess: (result) => {
      if ('url' in result) {
        setToStripe(true)
        window.location.assign(result.url)
        return
      }
      setLeaving(true)
      // The cart is spent; the next visit opens a new one.
      clearSession()
      router.push(buildPlacedOrderPath(locale, result))
    },
    onSettled: () => {
      if (user) return
      setGuest((current) => ({ ...current, captchaToken: null }))
      resetCaptcha.current?.()
    },
  })
  const step = pay.isPending ? pay.variables.kind : null

  // Stripe's page returns with the Checkout session in the query. The
  // order is recorded from it once, rather than on every read of it: a
  // member's by their account, a guest's once the cart it was for is
  // restored. The page says the order is being placed until that ends; a
  // failure is reported and the payment step comes back.
  const [returnError, setReturnError] = useState<null | string>(null)
  const recordReturnedOrder = useEffectEvent((sessionID: string) =>
    (user
      ? confirmMemberOrder(sessionID).then((confirmed) => {
          if (!confirmed.ok) throw new Error(JSON.stringify(confirmed.refused))
          return confirmed.result
        })
      : confirmOrder('stripe', { additionalData: { sessionID } })
    )
      .then((placed) => {
        clearSession()
        router.push(buildPlacedOrderPath(locale, placed as Placed))
      })
      .catch((error: unknown) =>
        setReturnError(getErrorReason(error, t('recordFailed'), refusal)),
      ),
  )
  const cartId = cart?.id
  // StrictMode runs effects twice in development; a session is confirmed
  // once.
  const confirmed = useRef<null | string>(null)
  const member = Boolean(user)
  // A guest's order is recorded from the cart it was for. A browser that
  // holds no such cart, such as another one the guest came back in, cannot
  // record it; the payment's webhook records it instead, and the page says
  // so rather than wait.
  const hydrated = useHydrated()
  const unrecordable =
    hydrated && !member && returnedSession !== null && !getStoredGuestCart()
  useEffect(() => {
    if ((!member && cartId == null) || !returnedSession) return
    if (confirmed.current === returnedSession) return
    confirmed.current = returnedSession
    void recordReturnedOrder(returnedSession)
  }, [returnedSession, cartId, member])
  const placing =
    step === 'pickup' ||
    leaving ||
    (returnedSession !== null && returnError === null && !unrecordable)
  const starting = step === 'start' || toStripe
  const paymentError = pay.error
    ? getErrorReason(pay.error, t('startFailed'), refusal)
    : (returnError ?? (unrecordable ? t('recordFailed') : null))

  // What the price is made from. A quote belongs to the inputs it was made
  // for: anything that changes the price is a new object here, and the
  // quote is asked for again. The cart's lines change the price too; the
  // cart object is the signal.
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
      ...(quoteInputs.user ? {} : { secret: getGuestCartSecret() }),
    },
  )

  // The last quote stays on screen while the next is asked for.
  const quoting =
    quoteInputs !== null && (quote.isPending || quote.isPlaceholderData)
  // A refused quote shows its reason, never the last price.
  const quoteResponse =
    quoteInputs && !quote.isError ? (quote.data ?? null) : null
  const quoteRefused =
    quoteInputs && quote.isError
      ? getErrorReason(quote.error, tSummary('quoteFailed'), refusal)
      : null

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
    note: choice.note.trim() || null,
    timezone: getBrowserZone(),
  }

  const items = cart?.items ?? []

  const go = (next: PayStep) => {
    if (terms && !ticked.current) {
      setUntick(true)
      termsTick.current?.focus()
      return
    }
    pay.mutate({
      ...next,
      request: { ...next.request, ...(terms ? { acceptedTerms: true } : {}) },
    })
  }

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
              const product = isPopulated(item.product) ? item.product : null
              const productId = product ? product.id : item.product
              const variant = isPopulated(item.variant) ? item.variant : null
              const variantId = variant ? variant.id : item.variant

              // "Size: Large, Color: Red": each option with the label of
              // its type, which the cart query resolves three hops deep.
              const resolvedOptions: VariantOption[] = (
                variant?.options ?? []
              ).filter(isPopulated<VariantOption>)
              const variantOptionsLabel = resolvedOptions
                .map((option) => {
                  const typeLabel = isPopulated<VariantType>(option.variantType)
                    ? option.variantType.label
                    : null
                  return typeLabel
                    ? `${typeLabel}: ${option.label}`
                    : option.label
                })
                .join(', ')

              const unitPrice = variant
                ? getPrice(variant, currency.code)
                : getPrice(product, currency.code)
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
                ? `${buildProductPath(locale, product.slug)}${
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

                          <span
                            aria-live="polite"
                            className="min-w-6 text-center text-sm text-muted-foreground"
                          >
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
          refused={quoteRefused}
          response={quoteResponse}
        />
      </section>

      <section className="flex flex-col gap-3">
        <h2 className="text-lg font-medium">{t('payment')}</h2>
        {mayPayAtPickup && !placing ? (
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
        {terms && !placing && (atPickup || stripeConfigured) ? (
          <TermsCheckbox
            error={untick ? tRefusals('termsNeeded') : null}
            id={termsId}
            links={terms}
            onCheckedChange={(checked) => {
              ticked.current = checked
            }}
            statement="checkout"
            ref={(node) => {
              termsTick.current = node
              // A tick shown again starts unticked.
              if (!node) ticked.current = false
            }}
          />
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
                onClick={() => request && go({ kind: 'pickup', request })}
                type="button"
              >
                {t('placeOrder')}
              </Button>
            </div>
          )
        ) : !stripeConfigured ? (
          <p className="text-sm opacity-70">{t('notConfigured')}</p>
        ) : placing ? (
          <p className="text-sm opacity-70">{t('recording')}</p>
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
              onClick={() => request && go({ kind: 'start', request })}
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
