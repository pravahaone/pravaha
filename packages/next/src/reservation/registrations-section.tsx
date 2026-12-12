'use client'

import { Suspense, useState } from 'react'
import Link from 'next/link'
import { useSearchParams } from 'next/navigation'
import { useMutation } from '@tanstack/react-query'
import { useTimeZone, useTranslations } from 'next-intl'

import { dayInZone, zoneOptions, idOf } from '@pravahaone/core/lib'
import {
  formError,
  FormRefusal,
  useRefusalMessage,
} from '@pravahaone/core/react'
import { useFormattingLocale, useSiteFormatter } from '@pravahaone/next/content'
import {
  AccountGate,
  BothNamesDialog,
  useAccountUser,
} from '@pravahaone/next/profile'
import { timeZoneOf } from '@pravahaone/payload-location/lib'
import { usePaymentInstructions } from '@pravahaone/payload-payment/client/react'
import { PROFILE_FIELD_REFUSALS } from '@pravahaone/payload-profile/lib'
import {
  asksNames,
  cancelRegistration,
  requestRegistration,
  type OpenEvent,
  type PartyMember,
  type RegistrationRow,
} from '@pravahaone/payload-reservation/api'
import {
  useLinkedRegistrations,
  useOpenEvents,
  useRegistrations,
  useStayPricing,
} from '@pravahaone/payload-reservation/client/react'
import {
  awaitsVouch,
  CANCELLABLE_STATUSES,
  namesOnFile,
  paymentTimingOf,
  SEAT_HOLDING_STATUSES,
  type RegistrationStatus,
} from '@pravahaone/payload-reservation/lib'
import { FormStatus } from '@pravahaone/ui/components/feedback/form-status'
import {
  refuseForm,
  useFormValues,
  usePravahaForm,
} from '@pravahaone/ui/components/form/form'
import { SettingsCard } from '@pravahaone/ui/components/layout/settings-card'

import { CancelConfirm } from './cancel-confirm'
import { EditRegistrationPartyDialog } from './edit-registration-party-dialog'
import { DeclaredMethodField, OfflinePayment } from './how-to-pay'
import { LinkedBookings } from './linked-bookings'
import { NightsFields } from './nights-fields'
import { PartyFields, rowOf } from './party-fields'
import { PayNowButton } from './pay-now-button'
import { moneyAction, paymentLabel, PriceChooser } from './price-chooser'

/** A registration as the member fills it in. */
type RegistrationForm = {
  checkIn: string
  checkOut: string
  chosenAmount: null | number
  declaredMethod: string
  eventId: string
  /** The member's own gender, from their profile, asked where they stay. */
  gender: string
  gift: number
  lodgingChosenAmount: null | number
  party: PartyMember[]
  sessionIds: string[]
  staying: boolean
  waiverAccepted: boolean
}

const NO_REGISTRATION: RegistrationForm = {
  checkIn: '',
  checkOut: '',
  chosenAmount: null,
  declaredMethod: '',
  eventId: '',
  gender: '',
  gift: 0,
  lodgingChosenAmount: null,
  party: [],
  sessionIds: [],
  staying: false,
  waiverAccepted: false,
}

/**
 * The event's nights for the sessions chosen, as the server computes them,
 * for the date inputs: each session's day on the clock of the event's
 * location.
 */
export const resolveEventNights = (
  sessions: readonly Pick<
    OpenEvent['sessions'][number],
    'endTime' | 'startTime'
  >[],
  timeZone?: null | string,
) => {
  if (sessions.length === 0) return { checkIn: '', checkOut: '' }
  const day = (iso: string) => dayInZone(iso, timeZone)
  const starts = sessions.map((session) => day(session.startTime)).sort()
  const ends = sessions.map((session) => day(session.endTime)).sort()
  const lastEnd = new Date(`${ends[ends.length - 1]}T00:00:00Z`)
  lastEnd.setUTCDate(lastEnd.getUTCDate() + 1)
  return { checkIn: starts[0]!, checkOut: lastEnd.toISOString().slice(0, 10) }
}

/** The `reservation.registrations` translator, handed to the helpers below. */
type Translate = ReturnType<typeof useTranslations<'reservation.registrations'>>

const STAY_KEYS = {
  cancelled: 'stay.cancelled',
  completed: 'stay.completed',
  confirmed: 'stay.confirmed',
  pending: 'stay.pending',
} as const satisfies Record<string, string>

/**
 * Returns what the member sees of their bed: the linked stay's status, or
 * that none was booked.
 */
const stayLabel = (
  registration: RegistrationRow,
  t: Translate,
): null | string => {
  if (!registration.lodging?.requested) return null
  if (
    registration.reservation &&
    typeof registration.reservation === 'object'
  ) {
    const status = registration.reservation.status
    return status in STAY_KEYS
      ? t(STAY_KEYS[status as keyof typeof STAY_KEYS])
      : t('stay.other', { status })
  }
  return registration.status === 'confirmed'
    ? t('stay.noBed')
    : t('stay.followsConfirmation')
}

const STATUS_KEYS = {
  attended: 'status.attended',
  cancelled: 'status.cancelled',
  confirmed: 'status.confirmed',
  pending: 'status.pending',
  waitlisted: 'status.waitlisted',
} as const satisfies Record<string, string>

/**
 * Returns a registration's status in the visitor's language; a value the
 * list does not know is shown as stored.
 */
const statusLabel = (status: string, t: Translate): string =>
  status in STATUS_KEYS
    ? t(STATUS_KEYS[status as keyof typeof STATUS_KEYS])
    : status

const CHECKOUT_NOTICE_KEYS = {
  cancelled: 'checkout.cancelled',
  paid: 'checkout.paid',
} as const satisfies Record<string, string>

/**
 * The member's registrations on the account page: the form that asks for a
 * place at an open event (its sessions, the party, a bed where the event
 * offers one, the waiver and the price chosen) and each registration held,
 * with its status, its stay's status, its ticket, its money and the dialog
 * that changes its party.
 *
 * A whole-event policy selects every session and locks the choice; a full
 * session waitlists the request rather than refusing it; an event that
 * requires lodging asks for it without a choice. The account shell is
 * static, so what Stripe's page returned with (`checkout`) and the event to
 * preselect (`event`) are read from the query here, in the browser.
 */
export const RegistrationsSection = ({
  currency,
  genders,
  locale,
  ageOfMajority,
}: {
  /** The plugin's currency (`reservationOptions(payload).currency`), for money that names none. */
  currency: string
  /** The site's genders in the page's language, asked where a bed is. */
  genders: readonly { label: string; value: string }[]
  locale: string
  ageOfMajority: number
}) => (
  <AccountGate locale={locale}>
    <Suspense>
      <RegistrationsContent
        currency={currency}
        genders={genders}
        locale={locale}
        ageOfMajority={ageOfMajority}
      />
    </Suspense>
  </AccountGate>
)

const RegistrationsContent = ({
  currency,
  genders,
  locale,
  ageOfMajority,
}: {
  currency: string
  genders: readonly { label: string; value: string }[]
  locale: string
  ageOfMajority: number
}) => {
  const t = useTranslations('reservation.registrations')
  // The site's zone, from the request (`i18n/request.ts`), where a place is
  // not in hand.
  const siteZone = useTimeZone() ?? 'UTC'
  const refusal = useRefusalMessage(PROFILE_FIELD_REFUSALS)
  const tCommon = useTranslations('reservation.common')
  const tMoney = useTranslations('reservation.money')
  const tParty = useTranslations('reservation.party')
  const format = useSiteFormatter()
  const formatAs = useFormattingLocale()
  // In the visitor's language, on the place's clock with its zone named:
  // the London traveler reads a Nairobi event in Nairobi's time.
  const SHOWN = { dateStyle: 'medium', timeStyle: 'short' } as const
  const dateLabel = (iso: string, place: unknown) =>
    format.dateTime(
      new Date(iso),
      zoneOptions(SHOWN, timeZoneOf(place) ?? siteZone),
    )
  const spanLabel = (start: string, end: string, place: unknown) =>
    format.dateTimeRange(
      new Date(start),
      new Date(end),
      zoneOptions(SHOWN, timeZoneOf(place) ?? siteZone),
    )
  // A night is a calendar day, shown as the day it names wherever it is read.
  const nightLabel = (day: string) =>
    format.dateTime(new Date(`${day}T00:00:00Z`), {
      dateStyle: 'medium',
      timeZone: 'UTC',
    })
  const searchParams = useSearchParams()
  const checkoutResult = searchParams.get('checkout') ?? undefined
  const initialEventId = searchParams.get('event') ?? undefined
  const { refresh, user } = useAccountUser()
  const events = useOpenEvents(locale)
  const { refresh: refreshRegistrations, registrations: registrations } =
    useRegistrations(user.id, locale)
  const linked = useLinkedRegistrations(user.id, locale)
  const [notice, setNotice] = useState<string | null>(
    checkoutResult && checkoutResult in CHECKOUT_NOTICE_KEYS
      ? t(
          CHECKOUT_NOTICE_KEYS[
            checkoutResult as keyof typeof CHECKOUT_NOTICE_KEYS
          ],
        )
      : null,
  )
  const instructions = usePaymentInstructions({ locale, purpose: 'bookings' })

  /**
   * Returns what a registration's values come to: the event chosen; the
   * sessions attended (a whole-event registration attends every one, chosen
   * in the list or preselected from its page); whether a waiver is asked and
   * which (`askedWaiver`); and whether a bed is asked for.
   */
  const factsOf = (value: RegistrationForm) => {
    const selectedEvent = (events ?? []).find(
      (candidate) => String(candidate.id) === value.eventId,
    )
    const attendedSessionIds =
      selectedEvent?.attendance === 'whole-event'
        ? selectedEvent.sessions.map((session) => session.id)
        : value.sessionIds
    const lodgingOffer = selectedEvent?.lodging?.offer ?? 'none'
    return {
      asksWaiver: Boolean(selectedEvent?.askedWaiver),
      attendedSessionIds,
      lodgingAsked:
        lodgingOffer === 'required' ||
        (lodgingOffer === 'optional' && value.staying),
      lodgingOffer,
      names: selectedEvent ? asksNames(selectedEvent) : true,
      selectedEvent,
      // Named and linked when the event's document has a page; otherwise
      // the sentence names it generically.
      waiver:
        typeof selectedEvent?.askedWaiver === 'object' &&
        selectedEvent.askedWaiver?.slug
          ? selectedEvent.askedWaiver
          : null,
    }
  }

  const form = usePravahaForm({
    defaultValues: {
      ...NO_REGISTRATION,
      eventId: initialEventId ?? '',
      gender: user.gender ?? '',
    },
    onSubmit: async ({ formApi, value }) => {
      const { attendedSessionIds, lodgingAsked, names } = factsOf(value)
      try {
        const outcome = await requestRegistration({
          chosenAmount: value.chosenAmount,
          declaredMethod: value.declaredMethod || undefined,
          eventId: value.eventId,
          ...(lodgingAsked && value.gender ? { gender: value.gender } : {}),
          gift: value.gift > 0 ? value.gift : undefined,
          locale,
          lodging: lodgingAsked
            ? {
                checkIn: value.checkIn || undefined,
                checkOut: value.checkOut || undefined,
                chosenAmount: value.lodgingChosenAmount,
                requested: true,
              }
            : { requested: false },
          waiverAccepted: value.waiverAccepted,
          party: value.party.map((member) => ({
            account: idOf(member.account) ?? undefined,
            ageGroup: member.ageGroup,
            gender: (lodgingAsked && member.gender) || undefined,
            name: names ? member.name : undefined,
            needsBed: lodgingAsked && Boolean(member.needsBed),
          })),
          sessionIds: attendedSessionIds,
        })

        if (!outcome.ok) {
          refuseForm(formApi, refusal(outcome.refused, t('errors.submit')))
          return
        }

        const placed = outcome.result
        if (placed.checkoutUrl) {
          window.location.assign(placed.checkoutUrl)
          return
        }
        setNotice(
          placed.status === 'waitlisted'
            ? t('placed.waitlisted')
            : placed.status === 'pending'
              ? t('placed.pending')
              : placed.reservation
                ? t('placed.confirmedWithStay')
                : t('placed.confirmed'),
        )
        // Emptied, the event too; the defaults keep the event the page was
        // opened for, which a later render would otherwise restore.
        formApi.reset(NO_REGISTRATION, { keepDefaultValues: true })
        await refreshRegistrations()
      } catch {
        refuseForm(formApi, t('errors.submit'))
      }
    },
    validators: {
      onSubmit: ({ value }) => {
        const { asksWaiver, attendedSessionIds, names } = factsOf(value)
        if (!namesOnFile(user)) return t('errors.names')
        if (!value.eventId || attendedSessionIds.length === 0) {
          return t('errors.choose')
        }
        if (
          value.party.some(
            (member) => (names && !member.name) || !member.ageGroup,
          )
        ) {
          return tParty(names ? 'incomplete' : 'incompleteAgeGroup')
        }
        return asksWaiver && !value.waiverAccepted
          ? {
              fields: { waiverAccepted: t('errors.waiver') },
              form: t('errors.waiver'),
            }
          : undefined
      },
    },
  })

  const values = useFormValues(form)
  const {
    asksWaiver,
    attendedSessionIds,
    lodgingAsked,
    lodgingOffer,
    names,
    selectedEvent,
    waiver,
  } = factsOf(values)
  const waiverSlug = waiver?.slug
  const waiverTitle = waiver?.title
  const nights = resolveEventNights(
    (selectedEvent?.sessions ?? []).filter((session) =>
      attendedSessionIds.includes(session.id),
    ),
    selectedEvent?.location?.timeZone,
  )
  const nightCount =
    nights.checkIn && nights.checkOut
      ? Math.max(
          1,
          Math.round(
            (Date.parse(`${values.checkOut || nights.checkOut}T00:00:00Z`) -
              Date.parse(`${values.checkIn || nights.checkIn}T00:00:00Z`)) /
              (24 * 60 * 60 * 1000),
          ),
        )
      : 1
  // The stay type's price, for a bed whose event inherits it.
  const lodgingMode = selectedEvent?.lodging?.pricing?.mode
  const stayPricing = useStayPricing({
    asked:
      Boolean(selectedEvent) &&
      lodgingOffer !== 'none' &&
      (!lodgingMode || lodgingMode === 'inherit'),
    stayType: idOf(selectedEvent?.lodging?.stayTypes?.[0]),
  })
  const lodgingPricing =
    selectedEvent?.lodging?.pricing?.mode &&
    selectedEvent.lodging.pricing.mode !== 'inherit'
      ? selectedEvent.lodging.pricing
      : stayPricing
  const stayingCount =
    values.party.filter((member) => member.needsBed).length + 1

  // What a checkout that would not open says, beside a cancellation's.
  const [unopened, setUnopened] = useState<null | string>(null)
  const cancel = useMutation({
    mutationFn: async (registration: RegistrationRow) => {
      const outcome = await cancelRegistration(registration.id)
      if (!outcome.ok) {
        throw new FormRefusal(refusal(outcome.refused, t('errors.cancel')))
      }
    },
    onMutate: () => setUnopened(null),
    onSuccess: () => refreshRegistrations(),
  })
  const busyRegistrationId = cancel.isPending ? cancel.variables.id : null
  const sayUnopened = (message: string) => {
    cancel.reset()
    setUnopened(message)
  }

  return (
    <div className="flex flex-col gap-6">
      <SettingsCard description={t('form.description')} title={t('form.title')}>
        {events?.length === 0 ? (
          <p className="text-sm text-muted-foreground">{t('form.none')}</p>
        ) : (
          <form.AppForm>
            <form.FormRoot
              beforeSubmit={() => setNotice(null)}
              className="flex flex-col gap-4"
            >
              <form.AppField name="eventId">
                {(field) => (
                  <field.SelectField
                    id="registration-event"
                    // Remounted once the options exist: a value set before
                    // its option is rendered is not applied again when the
                    // option arrives, so a preselected event would show as
                    // none.
                    key={events ? 'loaded' : 'loading'}
                    label={t('form.event')}
                    onValueChange={() => form.setFieldValue('sessionIds', [])}
                    options={(events ?? []).map((eventOption) => ({
                      label: `${eventOption.title}${
                        eventOption.location
                          ? ` · ${eventOption.location.name}`
                          : ''
                      }`,
                      value: String(eventOption.id),
                    }))}
                    placeholder={t('form.chooseEvent')}
                  />
                )}
              </form.AppField>

              {selectedEvent ? (
                <fieldset className="flex flex-col gap-2">
                  <legend className="mb-2 text-sm font-medium">
                    {t('form.sessions')}
                  </legend>
                  {selectedEvent.sessions.length === 0 ? (
                    <p className="text-sm text-muted-foreground">
                      {t('form.noSessions')}
                    </p>
                  ) : (
                    <form.Field name="sessionIds">
                      {(field) =>
                        selectedEvent.sessions.map((session) => (
                          <label
                            className="flex items-start gap-2 text-sm"
                            key={session.id}
                          >
                            <input
                              checked={attendedSessionIds.includes(session.id)}
                              disabled={
                                selectedEvent.attendance === 'whole-event'
                              }
                              onChange={() =>
                                field.handleChange(
                                  field.state.value.includes(session.id)
                                    ? field.state.value.filter(
                                        (id) => id !== session.id,
                                      )
                                    : [...field.state.value, session.id],
                                )
                              }
                              type="checkbox"
                            />
                            <span>
                              {session.label ? `${session.label}: ` : ''}
                              {spanLabel(
                                session.startTime,
                                session.endTime,
                                selectedEvent.location,
                              )}
                            </span>
                          </label>
                        ))
                      }
                    </form.Field>
                  )}
                </fieldset>
              ) : null}

              {selectedEvent && lodgingOffer !== 'none' ? (
                <fieldset className="flex flex-col gap-2">
                  <legend className="mb-2 text-sm font-medium">
                    {t('form.lodging')}
                  </legend>
                  {lodgingOffer === 'required' ? (
                    <p className="text-sm text-muted-foreground">
                      {t('form.lodgingRequired')}
                    </p>
                  ) : (
                    <form.AppField name="staying">
                      {(field) => (
                        <field.CheckboxField>
                          {t('form.needBed')}
                        </field.CheckboxField>
                      )}
                    </form.AppField>
                  )}
                  {lodgingAsked ? (
                    selectedEvent.lodging?.nights === 'extendable' ? (
                      <NightsFields
                        checkIn={values.checkIn}
                        checkOut={values.checkOut}
                        idPrefix="registration"
                        nights={nights}
                        onChange={(part, day) => form.setFieldValue(part, day)}
                      />
                    ) : nights.checkIn ? (
                      <p className="text-sm text-muted-foreground">
                        {t('form.nights', {
                          from: nightLabel(nights.checkIn),
                          to: nightLabel(nights.checkOut),
                        })}
                      </p>
                    ) : null
                  ) : null}
                </fieldset>
              ) : null}

              {lodgingAsked ? (
                <form.AppField name="gender">
                  {(field) => (
                    <field.SelectField
                      id="registration-gender"
                      label={tParty('gender')}
                      options={[...genders]}
                      placeholder={tParty('choose')}
                    />
                  )}
                </form.AppField>
              ) : null}

              <form.Field mode="array" name="party">
                {(field) => (
                  <PartyFields
                    beds={lodgingAsked}
                    genders={genders}
                    hint
                    idPrefix="registration-party"
                    lodging={lodgingAsked}
                    names={names}
                    ageOfMajority={ageOfMajority}
                    onAdd={() =>
                      field.pushValue({
                        ageGroup: '',
                        gender: '',
                        name: '',
                        needsBed: lodgingAsked,
                      })
                    }
                    onPick={(person) =>
                      field.pushValue({
                        ...rowOf(person),
                        needsBed: lodgingAsked,
                      })
                    }
                    onRemove={(index) => field.removeValue(index)}
                    onUpdate={(index, changes) =>
                      field.replaceValue(index, {
                        ...field.state.value[index]!,
                        ...changes,
                      })
                    }
                    party={field.state.value}
                  />
                )}
              </form.Field>

              {selectedEvent && asksWaiver ? (
                <form.AppField name="waiverAccepted">
                  {(field) => (
                    <field.CheckboxField>
                      {t.rich('form.waiver', {
                        link: (chunks) =>
                          waiverSlug ? (
                            <a
                              className="underline"
                              href={`/${locale}/legal/${waiverSlug}`}
                              rel="noreferrer"
                              target="_blank"
                            >
                              {chunks}
                            </a>
                          ) : (
                            chunks
                          ),
                        stay: lodgingAsked ? 'yes' : 'no',
                        title: waiverTitle ?? t('form.theWaiver'),
                      })}
                    </field.CheckboxField>
                  )}
                </form.AppField>
              ) : null}

              {selectedEvent ? (
                <PriceChooser
                  chosen={values.chosenAmount}
                  currency={currency}
                  gift={values.gift}
                  guestCount={values.party.length + 1}
                  idPrefix="registration"
                  onChosen={(amount) =>
                    form.setFieldValue('chosenAmount', amount)
                  }
                  onGift={(amount) => form.setFieldValue('gift', amount)}
                  pricing={selectedEvent.pricing}
                  sessions={Math.max(1, attendedSessionIds.length)}
                  subject="registration"
                />
              ) : null}
              {awaitsVouch(selectedEvent?.pricing, {
                amountAgreed: 1,
                settlement: selectedEvent?.pricing?.settlement ?? 'on-arrival',
              }) &&
              selectedEvent?.pricing?.mode &&
              selectedEvent.pricing.mode !== 'free' ? (
                <p className="text-sm text-muted-foreground">
                  {t('form.vouchNote')}
                </p>
              ) : null}
              <DeclaredMethodField
                id="registration-pay-by"
                instructions={instructions}
                onChange={(method) =>
                  form.setFieldValue('declaredMethod', method)
                }
                pricing={selectedEvent?.pricing}
                value={values.declaredMethod}
              />
              {selectedEvent && lodgingAsked ? (
                <PriceChooser
                  chosen={values.lodgingChosenAmount}
                  currency={currency}
                  guestCount={stayingCount}
                  idPrefix="registration-lodging"
                  nights={nightCount}
                  onChosen={(amount) =>
                    form.setFieldValue('lodgingChosenAmount', amount)
                  }
                  pricing={lodgingPricing}
                  subject="stay"
                />
              ) : null}

              {namesOnFile(user) ? null : (
                // A registration names its guest by both names; sign-up asks
                // for as little as it can, so they are asked for here.
                <div className="flex flex-wrap items-center gap-2 text-sm">
                  <span>{t('form.namesNeeded')}</span>
                  <BothNamesDialog onSaved={() => refresh()} user={user} />
                </div>
              )}

              <form.FormMessage notice={notice} />

              <form.SubmitButton
                className="self-start"
                pendingLabel={tCommon('submitting')}
                variant="outline"
              >
                {t('form.submit')}
              </form.SubmitButton>
            </form.FormRoot>
          </form.AppForm>
        )}
      </SettingsCard>

      {registrations && registrations.length > 0 ? (
        <SettingsCard
          description={t('list.description')}
          title={t('list.title')}
        >
          <ul className="flex flex-col gap-3">
            {registrations.map((registration) => {
              const cancellable = CANCELLABLE_STATUSES.includes(
                registration.status as RegistrationStatus,
              )
              const busy = busyRegistrationId === registration.id
              return (
                <li
                  className="flex flex-wrap items-center justify-between gap-4 text-sm"
                  key={registration.id}
                >
                  <span>
                    <span className="font-medium">
                      {registration.event?.title ?? t('list.untitledEvent')}
                    </span>
                    <span className="text-muted-foreground">
                      {' · '}
                      {dateLabel(
                        registration.startTime,
                        registration.event?.location,
                      )}
                      {' · '}
                      {tCommon('guests', { count: registration.guestCount })}
                    </span>
                  </span>
                  <span className="flex items-center gap-2">
                    <span className="text-muted-foreground">
                      {statusLabel(registration.status, t)}
                      {stayLabel(registration, t)
                        ? ` · ${stayLabel(registration, t)}`
                        : ''}
                      {paymentLabel(
                        registration.payment,
                        tMoney,
                        formatAs,
                        currency,
                      )
                        ? ` · ${paymentLabel(registration.payment, tMoney, formatAs, currency)}`
                        : ''}
                    </span>
                    {registration.ticketCode &&
                      SEAT_HOLDING_STATUSES.includes(
                        registration.status as RegistrationStatus,
                      ) && (
                        <Link
                          className="text-sm underline"
                          href={`/${locale}/events/check-in/${registration.ticketCode}`}
                        >
                          {t('list.ticket')}
                        </Link>
                      )}
                    {moneyAction(registration.status, registration.payment) && (
                      <PayNowButton
                        collection="registrations"
                        id={registration.id}
                        action={moneyAction(
                          registration.status,
                          registration.payment,
                        )!}
                        locale={locale}
                        onError={sayUnopened}
                      />
                    )}
                    {cancellable && (
                      <>
                        <EditRegistrationPartyDialog
                          event={
                            events?.find(
                              (candidate) =>
                                String(candidate.id) ===
                                String(registration.event?.id),
                            ) ?? null
                          }
                          genders={genders}
                          locale={locale}
                          ageOfMajority={ageOfMajority}
                          onSaved={refreshRegistrations}
                          registration={registration}
                        />
                        <CancelConfirm
                          busy={busy}
                          onConfirm={() => cancel.mutate(registration)}
                          question={t('list.confirmCancel')}
                        />
                      </>
                    )}
                  </span>
                  {registration.status !== 'cancelled' ? (
                    <OfflinePayment
                      currency={currency}
                      id={registration.id}
                      instructions={instructions}
                      locale={locale}
                      onChanged={refreshRegistrations}
                      payment={registration.payment}
                      target="reservation.registrations"
                    />
                  ) : null}
                  {paymentTimingOf(registration.payment) ? (
                    <p className="basis-full text-xs text-muted-foreground">
                      {tMoney(
                        `timing.${paymentTimingOf(registration.payment)}`,
                      )}
                    </p>
                  ) : null}
                </li>
              )
            })}
          </ul>
          <FormStatus
            error={formError(cancel.error, tCommon('unreachable')) ?? unopened}
          />
        </SettingsCard>
      ) : null}
      <LinkedBookings bookings={linked} collection="registrations" />
    </div>
  )
}
