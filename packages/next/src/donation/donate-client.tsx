'use client'

import { useRef, useState } from 'react'
import Link from 'next/link'
import { useSearchParams } from 'next/navigation'
import { useQueryClient } from '@tanstack/react-query'
import { Heart } from 'lucide-react'
import { useTranslations } from 'next-intl'

import {
  Turnstile,
  turnstileEnabled,
  useHydrated,
  useRefusalMessage,
} from '@pravahaone/core/react'
import { useFormattingLocale } from '@pravahaone/next/content'
import { ReportedDonations, PaymentReportForm } from '@pravahaone/next/payment'
import { startDonationCheckout } from '@pravahaone/payload-donation/api'
import {
  useDonationLocations,
  useRecurringDonations,
  useWaysToDonate,
} from '@pravahaone/payload-donation/client/react'
import {
  getCoveredFee,
  DONATION_DONATIONS_TARGET,
  buildDonationPath,
  isRecurringDonationRunning,
  type ProcessingFeeRates,
} from '@pravahaone/payload-donation/lib'
import { getOpenPaymentReportsKey } from '@pravahaone/payload-payment/client/react'
import {
  formatAmount,
  parseAmount,
  getMinorUnits,
  formatAmountInput,
} from '@pravahaone/payload-payment/lib'
import { useCurrentUser } from '@pravahaone/payload-profile/client/react'
import {
  PROFILE_FIELD_REFUSALS,
  buildSignInPath,
} from '@pravahaone/payload-profile/lib'
import { FormStatus } from '@pravahaone/ui/components/feedback/form-status'
import {
  showFormError,
  useFormValues,
  usePravahaForm,
} from '@pravahaone/ui/components/form/form'
import {
  Alert,
  AlertDescription,
  AlertTitle,
} from '@pravahaone/ui/components/ui/alert'
import { Button, buttonVariants } from '@pravahaone/ui/components/ui/button'

/**
 * Returns the amount, frequency and fee choice that a link or a sign-in
 * brought back in the query; an amount that is not valid is `null`.
 */
const askedFor = (params: URLSearchParams, units: number) => {
  const amount = Number(params.get('amount'))
  const frequency = params.get('frequency')
  return {
    amount: Number.isInteger(amount) && amount >= units ? amount : null,
    coverFee: params.get('cover') === '1',
    frequency: frequency === 'monthly' ? 'monthly' : 'one-time',
  } as const
}

/**
 * Returns the amount a donor chose, in the currency's smallest unit: what
 * they typed (`parseAmount`; NaN, so never valid, when it is not a number),
 * else the preset.
 */
const getAmount = (
  {
    amountCents,
    customAmount,
  }: {
    amountCents: number
    customAmount: string
  },
  currency: string,
) =>
  customAmount
    ? (parseAmount(customAmount, currency) ?? Number.NaN)
    : amountCents

/**
 * Returns whether an amount may be a card donation: a whole number of the
 * smallest unit, one major unit or more.
 */
const isValidAmount = (amount: number, units: number) =>
  Number.isFinite(amount) && amount >= units

/**
 * The card form of the donate page. It starts a hosted checkout session and
 * follows the URL it is given: the form never touches card details, and no
 * donation is recorded until the processor's webhook confirms it. A visitor
 * may donate too; the processor's page asks their email.
 *
 * A donor who already gives monthly is told so beside the monthly choice,
 * and a second monthly donation is named as such on the button. Where the
 * organization offers it, the donor may add the processor's fee (unticked
 * by default); the button then names the total. The server works the fee
 * out again and never takes it from the form.
 */
const CardForm = ({
  accountPath,
  currency,
  donationFor,
  feeRates,
  locale,
  presetAmounts,
}: {
  /** The path of the account page that lists the member's donations. */
  accountPath: string
  /**
   * The currency the form asks in. A recurring donation in another currency
   * is changed in the processor's billing portal.
   */
  currency: string
  /**
   * The slug of the location the donation is for; `null` gives it to the
   * main location.
   */
  donationFor: null | string
  /** The rates a donor may cover the fee at; `null` where it is not offered. */
  feeRates: null | ProcessingFeeRates
  locale: string
  /** The amounts offered, in whole units of `currency`. */
  presetAmounts: readonly number[]
}) => {
  const t = useTranslations('donation.donate')
  const formatAs = useFormattingLocale()
  const refusal = useRefusalMessage(PROFILE_FIELD_REFUSALS)
  const {
    isLoading: userLoading,
    refresh: refreshUser,
    user,
  } = useCurrentUser()
  const searchParams = useSearchParams()
  const canceled = searchParams.get('canceled') === '1'
  const units = getMinorUnits(currency)
  // The site's amounts in the smallest unit, as the form keeps an amount.
  const presets = presetAmounts.map((amount) => amount * units)
  const asked = askedFor(searchParams, units)
  const askedPreset = asked.amount !== null && presets.includes(asked.amount)

  // The browser is on its way to the checkout: the button says so.
  const [leaving, setLeaving] = useState(false)
  // A visitor's answer to the challenge, spent by each attempt.
  const [captchaToken, setCaptchaToken] = useState<null | string>(null)
  const resetCaptcha = useRef<(() => void) | null>(null)
  // What covering the processor's fee adds to a donation; nothing where it is
  // not offered.
  const getFee = (amount: number, frequency: 'monthly' | 'one-time') =>
    isValidAmount(amount, units) && feeRates
      ? getCoveredFee(amount, feeRates, frequency)
      : 0

  // How often and how much decide the fee, the total and where a visitor
  // is sent back to, so the four are one form.
  const form = usePravahaForm({
    defaultValues: {
      amountCents: askedPreset ? asked.amount : (presets[1] ?? presets[0]!),
      coverFee: asked.coverFee,
      customAmount:
        asked.amount !== null && !askedPreset
          ? formatAmountInput(asked.amount, currency)
          : '',
      frequency: asked.frequency as 'monthly' | 'one-time',
    },
    validators: {
      onSubmit: ({ value }) =>
        isValidAmount(getAmount(value, currency), units)
          ? undefined
          : t('minimum', {
              amount: formatAmount(units, currency, formatAs, {
                trimWhole: true,
              }),
            }),
    },
    onSubmit: async ({ formApi, value }) => {
      const amount = getAmount(value, currency)
      try {
        const result = await startDonationCheckout({
          amount,
          captchaToken,
          coverFee: value.coverFee && getFee(amount, value.frequency) > 0,
          frequency: value.frequency,
          locale,
          location: donationFor,
        })
        // A token is spent by the attempt, whatever it came to.
        resetCaptcha.current?.()
        if (!result.ok || !result.url) {
          // Any refusal on a signed-in page re-reads the member: a lapsed
          // session then reads as a visitor's, and the challenge shows.
          if (user) void refreshUser()
          showFormError(
            formApi,
            refusal(result.refused ?? {}, t('checkoutFailed')),
          )
          return
        }
        window.location.assign(result.url)
        setLeaving(true)
      } catch {
        resetCaptcha.current?.()
        showFormError(formApi, t('checkoutFailed'))
      }
    },
  })
  // Most donors have no recurring donation; a failed read leaves the form
  // as it is for everyone else.
  const { data: recurring } = useRecurringDonations(user?.id)
  // A plan Stripe may still charge, a card that failed (`past_due`) too.
  const activeRecurring = recurring?.find(isRecurringDonationRunning) ?? null

  const values = useFormValues(form)
  const { coverFee, customAmount, frequency } = values
  const effectiveAmount = getAmount(values, currency)
  const valid = isValidAmount(effectiveAmount, units)
  const fee = getFee(effectiveAmount, frequency)
  const covering = coverFee && fee > 0
  const shown = formatAmount(
    valid ? effectiveAmount + (covering ? fee : 0) : 0,
    currency,
    formatAs,
    { trimWhole: true },
  )
  const another = frequency === 'monthly' && activeRecurring !== null

  return (
    <form.AppForm>
      <form.FormRoot className="flex flex-col gap-6">
        {canceled ? <FormStatus notice={t('canceled')} /> : null}

        <div className="flex flex-col gap-3">
          <form.Field name="frequency">
            {(field) => (
              <div
                className="flex gap-2"
                role="group"
                aria-label={t('frequency')}
              >
                {(['one-time', 'monthly'] as const).map((option) => (
                  <Button
                    aria-pressed={field.state.value === option}
                    key={option}
                    onClick={() => field.handleChange(option)}
                    type="button"
                    variant={
                      field.state.value === option ? 'default' : 'outline'
                    }
                  >
                    {option === 'monthly' ? t('monthly') : t('oneTime')}
                  </Button>
                ))}
              </div>
            )}
          </form.Field>

          {another && activeRecurring ? (
            <Alert data-existing-recurring="">
              <Heart aria-hidden className="size-4" />
              <AlertTitle>{t('existingTitle')}</AlertTitle>
              <AlertDescription>
                {t('existing', {
                  amount: formatAmount(
                    activeRecurring.amount,
                    activeRecurring.currency,
                    formatAs,
                  ),
                  interval: activeRecurring.interval,
                })}
              </AlertDescription>
              <div className="mt-2 group-has-[>svg]/alert:col-start-2">
                <Link
                  className={buttonVariants({ size: 'sm', variant: 'outline' })}
                  href={`/${locale}${accountPath}`}
                >
                  {t('manage')}
                </Link>
              </div>
            </Alert>
          ) : null}
        </div>

        <form.Field name="amountCents">
          {(field) => (
            <div
              className="grid grid-cols-2 gap-3 sm:grid-cols-4"
              role="group"
              aria-label={t('amount')}
            >
              {presets.map((preset) => {
                const chosen = !customAmount && field.state.value === preset
                return (
                  <Button
                    aria-pressed={chosen}
                    key={preset}
                    onClick={() => {
                      field.handleChange(preset)
                      form.setFieldValue('customAmount', '')
                    }}
                    type="button"
                    variant={chosen ? 'default' : 'outline'}
                  >
                    {formatAmount(preset, currency, formatAs, {
                      trimWhole: true,
                    })}
                  </Button>
                )
              })}
            </div>
          )}
        </form.Field>

        <form.AppField name="customAmount">
          {(field) => (
            <field.TextField
              id="custom-amount"
              inputMode="decimal"
              label={t('custom')}
              placeholder={formatAmount(0, currency, formatAs)}
              step="any"
              type="number"
            />
          )}
        </form.AppField>

        {fee > 0 ? (
          <div className="flex flex-col gap-1">
            <form.AppField name="coverFee">
              {(field) => (
                <field.CheckboxField className="mt-0.5">
                  {t('coverFee', {
                    amount: formatAmount(effectiveAmount, currency, formatAs, {
                      trimWhole: true,
                    }),
                    fee: formatAmount(fee, currency, formatAs),
                  })}
                </field.CheckboxField>
              )}
            </form.AppField>
            {/* The fee is worked out at the card rates; Stripe's page may
                offer a bank debit, which costs less to take. */}
            <p className="text-sm text-muted-foreground">{t('coverFeeNote')}</p>
          </div>
        ) : null}

        {userLoading || user ? null : (
          // The endpoint's action, so another form's token is refused here.
          <Turnstile
            action="give"
            onReady={(reset) => {
              resetCaptcha.current = reset
            }}
            onToken={setCaptchaToken}
          />
        )}

        <form.FormMessage />

        {userLoading ? (
          <p className="text-sm opacity-70">{t('loading')}</p>
        ) : (
          <form.SubmitButton
            disabled={leaving || (!user && turnstileEnabled && !captchaToken)}
            pendingLabel={t('redirecting')}
            size="lg"
          >
            {leaving
              ? t('redirecting')
              : another
                ? t('submitAnother', { amount: shown })
                : t('submit', { amount: shown, frequency })}
          </form.SubmitButton>
        )}
        {/* The way to pay is chosen on Stripe's page, after this one. */}
        <p className="text-sm text-muted-foreground">{t('timing')}</p>
      </form.FormRoot>
    </form.AppForm>
  )
}

/**
 * The "Donated by Zelle or check? Tell us" section. For a signed-in donor,
 * the form that reports a donation sent outside the processor for the
 * chosen location, with the reported donations the bank has not shown yet;
 * for a visitor, a link to sign in. Renders nothing when the organization
 * takes neither Zelle nor check here.
 */
const ReportDonation = ({
  currency,
  donationFor,
  locale,
  ways,
}: {
  currency: string
  donationFor: null | string
  locale: string
  ways: readonly { kind: string }[]
}) => {
  const t = useTranslations('donation.donate')
  const { user } = useCurrentUser()
  const queryClient = useQueryClient()
  const offered = ways.map((way) => ({ method: way.kind }))
  if (
    !offered.some((way) => way.method === 'zelle' || way.method === 'check')
  ) {
    return null
  }
  if (!user) {
    return (
      <p className="text-sm">
        <Link
          className="underline"
          href={buildSignInPath(locale, buildDonationPath(locale, 'donate'))}
        >
          {t('reportSignIn')}
        </Link>
      </p>
    )
  }
  return (
    <section className="flex flex-col gap-4">
      <PaymentReportForm
        currency={currency}
        details={donationFor ? { location: donationFor } : undefined}
        donation
        instructions={offered}
        locale={locale}
        onReported={() =>
          queryClient.invalidateQueries({
            queryKey: getOpenPaymentReportsKey(
              user.id,
              DONATION_DONATIONS_TARGET,
            ),
          })
        }
        target={DONATION_DONATIONS_TARGET}
      />
      <ReportedDonations
        locale={locale}
        member={user.id}
        target={DONATION_DONATIONS_TARGET}
      />
    </section>
  )
}

/**
 * The donate page: a few words of the organization's own, the card form, the
 * other ways to donate, each worded from what the organization filled in,
 * and what the legal entity behind the chosen location says of its tax
 * status, so the page cannot disagree with the receipt that follows. With
 * several locations the donor chooses one at the top, and everything below
 * follows the choice.
 */
export const DonateClient = ({
  accountPath,
  currency,
  locale,
  presetAmounts,
}: {
  /**
   * The path of the account page that lists the member's donations (the
   * plugin's `accountPath`).
   */
  accountPath: string
  /**
   * The plugin's currency (`getDonationOptions(payload).currency`), which
   * the form asks in.
   */
  currency: string
  locale: string
  /** The plugin's `presetAmounts`, in whole units of `currency`. */
  presetAmounts: readonly number[]
}) => {
  const t = useTranslations('donation.donate')
  const searchParams = useSearchParams()
  // The page is prerendered without its query, and hydration keeps the
  // prerender's attributes where the first render differs: the form seeded
  // from the address is mounted again once hydrated, so what the address
  // asked for is what the page shows.
  const hydrated = useHydrated()
  // Where the donation is for: the active locations, the main one
  // chosen unless the link that brought the donor here named another
  // (`?for=<slug>`). One location, or none read, and nothing is asked: the
  // server gives the donation to the main location.
  const { data: places = [] } = useDonationLocations(locale)
  const asked = searchParams.get('for')
  // The donor's own choice, kept only for the link it was made under: a
  // link that names another location starts from that one.
  const [picked, setPicked] = useState<null | {
    asked: null | string
    slug: string
  }>(null)
  const donationFor =
    (picked?.asked === asked ? picked.slug : null) ??
    places.find((place) => place.slug === asked)?.slug ??
    places.find((place) => place.main)?.slug ??
    null

  // What the page says round the form, for the location chosen. Nothing
  // read, nothing said: donating by card is never held up by it.
  const { data: said } = useWaysToDonate({ locale, location: donationFor })

  return (
    <div className="flex flex-col gap-10">
      {said?.introduction ? (
        <p className="whitespace-pre-line">{said.introduction}</p>
      ) : null}

      {places.length > 1 ? (
        <div className="flex flex-col gap-2">
          <p className="text-sm font-medium" id="donation-for-label">
            {t('donationFor')}
          </p>
          <div
            aria-labelledby="donation-for-label"
            className="flex flex-wrap gap-2"
            role="group"
          >
            {places.map((place) => (
              <Button
                aria-pressed={donationFor === place.slug}
                key={place.slug}
                onClick={() => setPicked({ asked, slug: place.slug })}
                type="button"
                variant={donationFor === place.slug ? 'default' : 'outline'}
              >
                {place.name}
              </Button>
            ))}
          </div>
        </div>
      ) : null}

      <section aria-labelledby="donate-by-card" className="flex flex-col gap-4">
        <h2 className="text-lg font-medium" id="donate-by-card">
          {t('cardHeading')}
        </h2>
        <CardForm
          accountPath={accountPath}
          currency={currency}
          donationFor={donationFor}
          key={hydrated ? 'live' : 'prerendered'}
          feeRates={said?.processingFee ?? null}
          locale={locale}
          presetAmounts={presetAmounts}
        />
      </section>

      {said?.ways.length ? (
        <section
          aria-labelledby="other-ways-to-donate"
          className="flex flex-col gap-4"
        >
          <h2 className="text-lg font-medium" id="other-ways-to-donate">
            {t('otherHeading')}
          </h2>
          <dl className="flex flex-col gap-4" data-ways-to-donate>
            {said.ways.map((way, index) => (
              <div
                className="rounded-lg border border-border p-4"
                data-way={way.kind}
                key={`${way.kind}-${index}`}
              >
                <dt className="font-medium">{way.label}</dt>
                <dd className="mt-1 flex flex-col gap-2 text-sm">
                  <span className="whitespace-pre-line">
                    {way.lines.join('\n')}
                  </span>
                  {way.note ? (
                    <span className="whitespace-pre-line opacity-80">
                      {way.note}
                    </span>
                  ) : null}
                  {way.qr ? (
                    // The organization's own code to scan, at a thumb's width.
                    // eslint-disable-next-line @next/next/no-img-element
                    <img
                      alt=""
                      className="size-36 rounded-sm border bg-white object-contain p-1"
                      src={way.qr}
                    />
                  ) : null}
                  {way.link ? (
                    <span>
                      <a
                        className={buttonVariants({
                          size: 'sm',
                          variant: 'outline',
                        })}
                        href={way.link}
                        rel="noreferrer"
                        target="_blank"
                      >
                        {t('openLink')}: {way.label}
                      </a>
                    </span>
                  ) : null}
                </dd>
              </div>
            ))}
          </dl>
        </section>
      ) : null}

      <ReportDonation
        currency={currency}
        donationFor={donationFor}
        locale={locale}
        ways={said?.ways ?? []}
      />

      {said?.statement ? (
        <p className="text-sm opacity-80" data-tax-statement>
          {said.statement}
        </p>
      ) : null}
    </div>
  )
}
