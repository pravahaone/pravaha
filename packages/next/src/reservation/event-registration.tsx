'use client'

import { useRef, useState } from 'react'
import Link from 'next/link'
import { cn } from 'cn'
import { useLocale, useTranslations } from 'next-intl'

import {
  Turnstile,
  turnstileEnabled,
  useRefusalMessage,
} from '@pravahaone/core/react'
import { useSiteFormatter } from '@pravahaone/next/content'
import { useCurrentUser } from '@pravahaone/payload-profile/client/react'
import {
  requestRegistration,
  type PartyMember,
} from '@pravahaone/payload-reservation/api'
import { useStayPricing } from '@pravahaone/payload-reservation/client/react'
import {
  getEventNights,
  getStayDayBounds,
  countNights,
  type Pricing,
} from '@pravahaone/payload-reservation/lib'
import {
  showFormError,
  useFormValues,
  usePravahaForm,
} from '@pravahaone/ui/components/form/form'
import { buttonVariants } from '@pravahaone/ui/components/ui/button'

import { formatNowInTimezone } from './datetime-local'
import { MemberRegistration } from './member-registration'
import { NightsFields } from './nights-fields'
import { OneSessionChoice } from './one-session-choice'
import { PartyFields } from './party-fields'
import { PriceChooser } from './price-chooser'

/**
 * A session the page offers: its stored `startTime` and `endTime`, which the
 * nights are counted from, and in `label` the line a visitor reads, with the
 * time worded on the event's clock.
 */
type OfferedSession = {
  endTime: string
  id: string
  label: string
  startTime: string
}

/** The bed an event offers with a registration, as its page has it. */
type OfferedLodging = {
  /** Whether the bed covers the night after the last day. */
  lastNight?: 'after' | 'before' | null
  /** Whether the guest may move the event's own nights. */
  nights?: 'extendable' | 'fixed' | null
  offer: 'none' | 'optional' | 'required'
  /**
   * The event's own price for the bed; `inherit`, or none, is its stay
   * type's.
   */
  pricing?: null | Pricing
  /** The stay type a bed is booked as, for the price a bed inherits. */
  stayType?: null | number | string
}

/** What a visitor gives. */
type VisitorForm = {
  checkIn: string
  checkOut: string
  chosenAmount: null | number
  email: string
  /** The visitor's own gender, asked where they stay. */
  gender: string
  lodgingChosenAmount: null | number
  name: string
  party: PartyMember[]
  phone: string
  sessionIds: string[]
  staying: boolean
  waiverAccepted: boolean
}

/**
 * What `EventRegistration` is given: the event as its page has it, as
 * `EventDetail` builds them.
 */
export type EventRegistrationProps = {
  /** The account page with this event chosen. */
  accountHref: string
  /**
   * The page of the member's registrations, where their ticket is;
   * `accountHref` without its query by default.
   */
  registrationsHref?: string
  currency: string
  eventId: number | string
  /** The site's genders in the page's language, asked where a bed is. */
  genders: readonly { label: string; value: string }[]
  lodging: OfferedLodging
  /** The age an adult starts at; 0 where the site draws no line. */
  ageOfMajority: number
  /**
   * Whether each person in the party is named (`shouldAskPartyNames`);
   * otherwise adults and minors are counted.
   */
  names: boolean
  pricing: null | Pricing | undefined
  /**
   * Every session of an event attended as a whole, since the form sends
   * them all; otherwise only those yet to end.
   */
  sessions: readonly OfferedSession[]
  /**
   * The zone the event's nights are counted in: its location's, else the
   * site's.
   */
  timezone: string
  /** The event's waiver, by its page where it has one; none asks for none. */
  waiver: null | { slug?: null | string; title?: null | string }
  wholeEvent: boolean
  /** Whether a registration names exactly one session. */
  oneSession?: boolean
  /** Added to the button that takes a member to their account page. */
  className?: string
}

/**
 * The way to register on an event's page: a member goes to their account page
 * with the event chosen, or reads that they are registered; a visitor
 * registers
 * here by name and address with their party and a bed where the event
 * offers one, answers the page's challenge, and is sent their ticket. A
 * bed paid online is asked from an account, so an event whose every
 * registration books one sends a visitor to sign in.
 */
export const EventRegistration = (props: EventRegistrationProps) => {
  const t = useTranslations('reservation.event')
  const { isLoading, user } = useCurrentUser()
  const { lodging } = props
  const ownPricing =
    lodging.pricing?.mode && lodging.pricing.mode !== 'inherit'
      ? lodging.pricing
      : null
  const stayPricing = useStayPricing({
    asked: !user && lodging.offer !== 'none' && !ownPricing,
    stayType: lodging.stayType,
  })
  const bedPricing = ownPricing ?? stayPricing
  // A bed paid online is paid from an account page a visitor does not have.
  const bedOnline =
    bedPricing?.mode !== 'free' && bedPricing?.settlement === 'now'
  if (isLoading) return null
  const toAccount = (
    <Link
      className={cn(buttonVariants(), props.className)}
      href={props.accountHref}
    >
      {t('register')}
    </Link>
  )
  if (user) {
    return (
      <MemberRegistration
        accountHref={props.accountHref}
        eventId={props.eventId}
        registrationsHref={props.registrationsHref}
        userId={user.id}
      >
        {toAccount}
      </MemberRegistration>
    )
  }
  if (lodging.offer === 'required' && bedOnline) return toAccount
  return (
    <VisitorRegistration
      {...props}
      bedPricing={bedPricing}
      lodging={bedOnline ? { offer: 'none' } : lodging}
    />
  )
}

const VisitorRegistration = ({
  accountHref,
  bedPricing,
  currency,
  eventId,
  genders,
  lodging,
  ageOfMajority,
  names,
  pricing,
  sessions,
  timezone,
  waiver,
  wholeEvent,
  oneSession,
}: EventRegistrationProps & { bedPricing: null | Pricing }) => {
  const t = useTranslations('reservation.event')
  const tForm = useTranslations('reservation.registrations.form')
  const tCommon = useTranslations('reservation.common')
  const tParty = useTranslations('reservation.party')
  const format = useSiteFormatter()
  const locale = useLocale()
  const refusal = useRefusalMessage()
  const [captchaToken, setCaptchaToken] = useState<null | string>(null)
  const [notice, setNotice] = useState<null | string>(null)
  const resetCaptcha = useRef<(() => void) | null>(null)
  // One session, or the whole event, is chosen for the visitor.
  const fixed = wholeEvent || sessions.length === 1
  const attended = (value: VisitorForm) =>
    fixed ? sessions.map((session) => session.id) : value.sessionIds
  const staysOver = (value: VisitorForm) =>
    lodging.offer === 'required' ||
    (lodging.offer === 'optional' && value.staying)

  const form = usePravahaForm({
    defaultValues: {
      checkIn: '',
      checkOut: '',
      chosenAmount: null,
      email: '',
      gender: '',
      lodgingChosenAmount: null,
      name: '',
      party: [],
      phone: '',
      sessionIds: [],
      staying: false,
      waiverAccepted: false,
    } as VisitorForm,
    onSubmit: async ({ formApi, value }) => {
      const email = value.email.trim()
      const bed = staysOver(value)
      const outcome = await requestRegistration(
        {
          chosenAmount: value.chosenAmount,
          eventId,
          ...(bed && value.gender ? { gender: value.gender } : {}),
          guest: {
            email,
            name: value.name.trim(),
            ...(value.phone.trim() ? { phone: value.phone.trim() } : {}),
          },
          locale,
          lodging: bed
            ? {
                checkIn: value.checkIn || undefined,
                checkOut: value.checkOut || undefined,
                chosenAmount: value.lodgingChosenAmount,
                requested: true,
              }
            : { requested: false },
          party: value.party.map((member) => ({
            ageGroup: member.ageGroup,
            gender: (bed && member.gender) || undefined,
            name: names ? member.name : undefined,
            needsBed: bed && Boolean(member.needsBed),
          })),
          sessionIds: attended(value),
          waiverAccepted: value.waiverAccepted,
        },
        { captchaToken },
      ).catch(() => null)
      // A token is spent by the attempt, whatever it came to.
      setCaptchaToken(null)
      resetCaptcha.current?.()
      if (!outcome) return showFormError(formApi, tCommon('unreachable'))
      if (!outcome.ok) {
        return showFormError(
          formApi,
          refusal(outcome.refused, t('visitor.failed')),
        )
      }
      // The answer is the same whatever the address: what became of the
      // registration, and the way to pay, are in the mail.
      setNotice(t('visitor.sent', { email }))
      formApi.reset()
    },
    validators: {
      onSubmit: ({ value }) => {
        if (attended(value).length === 0) return t('visitor.chooseSessions')
        if (
          value.party.some(
            (member) => (names && !member.name) || !member.ageGroup,
          )
        ) {
          return tParty(names ? 'incomplete' : 'incompleteAgeGroup')
        }
        if (waiver && !value.waiverAccepted) {
          return {
            fields: { waiverAccepted: tForm('errors.waiver') },
            form: tForm('errors.waiver'),
          }
        }
        return turnstileEnabled && !captchaToken
          ? t('visitor.captcha')
          : undefined
      },
    },
  })
  const values = useFormValues(form)
  const bed = staysOver(values)
  const attendedSessions = sessions.filter((session) =>
    attended(values).includes(session.id),
  )
  const nights = getEventNights(attendedSessions, timezone, lodging.lastNight)
  // The days the server takes for the guest's own dates, for the fields.
  const bounds = getStayDayBounds({
    checkIn: values.checkIn,
    lastNight: lodging.lastNight,
    sessions: attendedSessions,
    timeZone: timezone,
    today: formatNowInTimezone(timezone).slice(0, 10),
  })
  // A night is a calendar day, shown as the day it names wherever it is read.
  const nightLabel = (day: string) =>
    format.dateTime(new Date(`${day}T00:00:00Z`), {
      dateStyle: 'medium',
      timeZone: 'UTC',
    })

  return (
    <form.AppForm>
      <form.FormRoot
        beforeSubmit={() => setNotice(null)}
        className="flex max-w-md flex-col gap-4"
      >
        <p className="text-sm text-muted-foreground">
          {t.rich('visitor.intro', {
            link: (chunks) => (
              <Link className="underline" href={accountHref}>
                {chunks}
              </Link>
            ),
          })}
        </p>
        <form.AppField name="name">
          {(field) => (
            <field.TextField
              autoComplete="name"
              id="visitor-name"
              label={t('visitor.name')}
              required
            />
          )}
        </form.AppField>
        <form.AppField name="email">
          {(field) => (
            <field.TextField
              autoComplete="email"
              id="visitor-email"
              label={t('visitor.email')}
              required
              type="email"
            />
          )}
        </form.AppField>
        <form.AppField name="phone">
          {(field) => (
            <field.TextField
              autoComplete="tel"
              id="visitor-phone"
              label={t('visitor.phone')}
              type="tel"
            />
          )}
        </form.AppField>

        {fixed ? null : (
          <fieldset className="flex flex-col gap-2">
            <legend className="mb-2 text-sm font-medium">
              {tForm('sessions')}
            </legend>
            <form.Field name="sessionIds">
              {(field) =>
                oneSession ? (
                  <OneSessionChoice
                    label={tForm('sessions')}
                    onChange={field.handleChange}
                    sessions={sessions}
                    value={field.state.value}
                  />
                ) : (
                  sessions.map((session) => (
                    <label
                      className="flex items-start gap-2 text-sm"
                      key={session.id}
                    >
                      <input
                        checked={field.state.value.includes(session.id)}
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
                      <span>{session.label}</span>
                    </label>
                  ))
                )
              }
            </form.Field>
          </fieldset>
        )}

        {lodging.offer === 'none' ? null : (
          <fieldset className="flex flex-col gap-2">
            <legend className="mb-2 text-sm font-medium">
              {tForm('lodging')}
            </legend>
            {lodging.offer === 'required' ? (
              <p className="text-sm text-muted-foreground">
                {tForm('lodgingRequired')}
              </p>
            ) : (
              <form.AppField name="staying">
                {(field) => (
                  <field.CheckboxField>{tForm('needBed')}</field.CheckboxField>
                )}
              </form.AppField>
            )}
            {bed && lodging.nights === 'extendable' ? (
              <NightsFields
                bounds={bounds}
                checkIn={values.checkIn}
                checkOut={values.checkOut}
                idPrefix="visitor"
                nights={nights}
                onChange={(part, day) => form.setFieldValue(part, day)}
              />
            ) : bed && nights.checkIn ? (
              <p className="text-sm text-muted-foreground">
                {tForm('nights', {
                  from: nightLabel(nights.checkIn),
                  to: nightLabel(nights.checkOut),
                })}
              </p>
            ) : null}
          </fieldset>
        )}

        {bed ? (
          <form.AppField name="gender">
            {(field) => (
              <field.SelectField
                id="visitor-gender"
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
              beds={bed}
              genders={genders}
              hint
              idPrefix="visitor-party"
              lodging={bed}
              names={names}
              ageOfMajority={ageOfMajority}
              onAdd={() =>
                field.pushValue({
                  ageGroup: '',
                  gender: '',
                  name: '',
                  needsBed: bed,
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

        {waiver ? (
          <form.AppField name="waiverAccepted">
            {(field) => (
              <field.CheckboxField>
                {tForm.rich('waiver', {
                  link: (chunks) =>
                    waiver.slug ? (
                      <a
                        className="underline"
                        href={`/${locale}/legal/${waiver.slug}`}
                        rel="noreferrer"
                        target="_blank"
                      >
                        {chunks}
                      </a>
                    ) : (
                      chunks
                    ),
                  stay: bed ? 'yes' : 'no',
                  title: waiver.title ?? tForm('theWaiver'),
                })}
              </field.CheckboxField>
            )}
          </form.AppField>
        ) : null}

        <PriceChooser
          chosen={values.chosenAmount}
          currency={currency}
          guestCount={values.party.length + 1}
          idPrefix="visitor"
          onChosen={(amount) => form.setFieldValue('chosenAmount', amount)}
          pricing={pricing}
          sessions={Math.max(1, attended(values).length)}
          subject="registration"
        />
        {bed ? (
          <PriceChooser
            chosen={values.lodgingChosenAmount}
            currency={currency}
            guestCount={
              values.party.filter((member) => member.needsBed).length + 1
            }
            idPrefix="visitor-lodging"
            nights={
              nights.checkIn
                ? countNights(
                    values.checkIn || nights.checkIn,
                    values.checkOut || nights.checkOut,
                  )
                : 1
            }
            onChosen={(amount) =>
              form.setFieldValue('lodgingChosenAmount', amount)
            }
            pricing={bedPricing}
            subject="stay"
          />
        ) : null}

        {/* The endpoint's action, so another form's token is refused here. */}
        <Turnstile
          action="register"
          onReady={(reset) => {
            resetCaptcha.current = reset
          }}
          onToken={setCaptchaToken}
        />

        <form.FormMessage notice={notice} />
        <form.SubmitButton
          className="self-start"
          pendingLabel={tCommon('submitting')}
        >
          {t('register')}
        </form.SubmitButton>
      </form.FormRoot>
    </form.AppForm>
  )
}
