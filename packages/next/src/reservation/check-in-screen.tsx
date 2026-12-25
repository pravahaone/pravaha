'use client'

import { useEffect, useState, useTransition } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { useMutation } from '@tanstack/react-query'
import { useTranslations } from 'next-intl'

import type { Outcome } from '@pravahaone/core/api'
import { buildDateTimeFormatOptions, getRefusal } from '@pravahaone/core/lib'
import { useRefusalMessage } from '@pravahaone/core/react'
import {
  useFormattingLocale,
  useSiteFormatter,
  type SiteFormatter,
} from '@pravahaone/next/content'
import {
  formatAmount,
  parseAmount,
  formatAmountInput,
} from '@pravahaone/payload-payment/lib'
import { PROFILE_FIELD_REFUSALS } from '@pravahaone/payload-profile/lib'
import {
  changeRegistration,
  checkInAttendees as checkInAtDesk,
  recordCheckInPayment,
  recordCheckInWaiver,
  undoCheckIn,
} from '@pravahaone/payload-reservation/api'
import type {
  CheckInContact,
  CheckInRegistration,
  CheckInSession,
} from '@pravahaone/payload-reservation/lib'
import { FormStatus } from '@pravahaone/ui/components/feedback/form-status'
import { PageHeader } from '@pravahaone/ui/components/layout/page-header'
import { Section } from '@pravahaone/ui/components/layout/section'
import { Badge } from '@pravahaone/ui/components/ui/badge'
import { Button } from '@pravahaone/ui/components/ui/button'

import {
  CheckInPaymentForm,
  type CheckInPayment,
} from './check-in-payment-form'
import { formatSessionName } from './format-session-name'
import { formatSessionStart } from './format-session-time'

// On the venue's clock (the event's location's zone), whatever the phone's.
const timeLabel = (iso: string, format: SiteFormatter, timeZone: string) =>
  format.dateTime(
    new Date(iso),
    buildDateTimeFormatOptions({ timeStyle: 'short' }, timeZone),
  )

const dateLabel = (iso: string, format: SiteFormatter, timeZone: string) =>
  format.dateTime(
    new Date(iso),
    buildDateTimeFormatOptions({ dateStyle: 'medium' }, timeZone),
  )

const dateTimeLabel = (iso: string, format: SiteFormatter, timeZone: string) =>
  format.dateTime(
    new Date(iso),
    buildDateTimeFormatOptions(
      {
        dateStyle: 'medium',
        timeStyle: 'short',
      },
      timeZone,
    ),
  )

/**
 * Returns a language's name in the page's language: `bn` reads "Bangla" on
 * an English page.
 */
const languageName = (code: string, locale: string): string => {
  try {
    return (
      new Intl.DisplayNames([locale], { type: 'language' }).of(code) ?? code
    )
  } catch {
    return code
  }
}

/** The people who look after bookings, each with a way to reach them. */
const ConfirmerList = ({ people }: { people: CheckInContact[] }) => (
  <ul className="mt-1 flex flex-col gap-1">
    {people.map((person) => (
      <li className="flex flex-wrap gap-x-3" key={person.email}>
        <span className="font-medium">{person.name ?? person.email}</span>
        <a className="underline" href={`mailto:${person.email}`}>
          {person.email}
        </a>
        {person.phone ? (
          <a className="underline" href={`tel:${person.phone}`}>
            {person.phone}
          </a>
        ) : null}
      </li>
    ))}
  </ul>
)

export type CheckInScreenProps = {
  /** Where the event's desk list lives. */
  eventCheckInHref: string
  locale: string
  registration: CheckInRegistration
  /** The ticket as the guest sees it, for staff to show or print. */
  ticketHref: string
}

/**
 * The desk's view of one registration: who it brings, ticked per session as
 * they arrive, the money and a way to take it, the waiver as accepted, and
 * the codes read back. Every action posts to the module's endpoints and
 * reads the page again, so the screen always shows the registration as
 * stored.
 *
 * A registration that holds no seat says so and offers no ticks. One that
 * waits for a vouch offers the money as its way in, since payment in full
 * confirms it, and names who can confirm it without. Of several sessions,
 * the one under way, else the next, is open and named on its button. A bed
 * booked with it is shown, with its room once the house's coordinator has
 * confirmed it.
 */
export function CheckInScreen({
  eventCheckInHref,
  locale,
  registration: registration,
  ticketHref,
}: CheckInScreenProps) {
  const t = useTranslations('reservation.checkIn')
  const tt = useTranslations('reservation.ticket')
  const tc = useTranslations('reservation.common')
  const format = useSiteFormatter()
  const formatAs = useFormattingLocale()
  const refusal = useRefusalMessage(PROFILE_FIELD_REFUSALS)
  const router = useRouter()
  const [pending, startTransition] = useTransition()
  const [error, setError] = useState<null | string>(null)
  const [notice, setNotice] = useState<null | string>(null)
  // Set when a party is refused because the event is full, so the screen
  // names who can seat it.
  const [overCapacity, setOverCapacity] = useState(false)
  // The clock a session's check-in opens by: the answer's moment, then the
  // browser's, each half minute.
  const [now, setNow] = useState(() => Date.parse(registration.asOf))
  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 30_000)
    return () => clearInterval(timer)
  }, [])

  const holds =
    registration.status === 'confirmed' || registration.status === 'attended'
  const waiting = registration.status === 'pending'
  const owing = Math.max(
    registration.payment.agreed - registration.payment.paid,
    0,
  )

  // Who is unticked per session: everyone not yet in is ticked unless the
  // desk unticks them, so a name added after the page loaded is ticked too.
  const [unticked, setUnticked] = useState<Record<string, string[]>>({})
  const [newcomer, setNewcomer] = useState({
    ageGroup: 'adult' as 'adult' | 'minor',
    name: '',
    reason: '',
  })

  // One desk action at a time: its buttons wait for the request, then for
  // the refresh (`pending`), so a second click cannot post it twice.
  const running = useMutation({
    mutationFn: (run: () => Promise<boolean>) => run(),
  })
  const busy = pending || running.isPending

  const act = <T,>(
    request: () => Promise<Outcome<T>>,
    done: string | ((result: T) => string),
  ): Promise<boolean> =>
    running.mutateAsync(async () => {
      setError(null)
      setNotice(null)
      setOverCapacity(false)
      try {
        const outcome = await request()
        if (!outcome.ok) {
          setError(refusal(outcome.refused, t('failed')))
          setOverCapacity(
            getRefusal(outcome.refused)?.key ===
              'reservation.refusals.checkIn.overCapacity',
          )
          return false
        }
        setNotice(typeof done === 'string' ? done : done(outcome.result))
        startTransition(() => router.refresh())
        return true
      } catch {
        setError(tc('unreachable'))
        return false
      }
    })

  const checkIn = (sessionId: string, attendees: string[]) =>
    act(
      () => checkInAtDesk(registration.id, { attendees, session: sessionId }),
      t('checkedIn'),
    )

  const undo = (checkInId: string) =>
    act(() => undoCheckIn(registration.id, checkInId), t('undone'))

  const pay = ({ amount, method, reference }: CheckInPayment) => {
    const minor = parseAmount(amount, registration.payment.currency) ?? 0
    // The server refuses this too, but a refusal carries no amount, so the
    // page that lets the desk type one says the bound.
    if (minor > owing) {
      setNotice(null)
      setError(
        t('moreThanOwing', {
          amount: formatAmount(owing, registration.payment.currency, formatAs),
        }),
      )
      return Promise.resolve(false)
    }
    return act(
      () =>
        recordCheckInPayment(registration.id, {
          amount: minor,
          method,
          reference,
        }),
      (result) =>
        !waiting || result.status === 'pending'
          ? t('paymentRecorded')
          : result.status === 'confirmed'
            ? t('paidAndConfirmed')
            : t('paidButFull'),
    )
  }

  const recordWaiver = () =>
    act(
      () => recordCheckInWaiver(registration.id, { locale }),
      t('waiverRecorded'),
    )

  const addToParty = () =>
    act(
      () =>
        changeRegistration(registration.id, {
          locale,
          party: [
            ...registration.party,
            { ageGroup: newcomer.ageGroup, name: newcomer.name.trim() },
          ],
          reason: newcomer.reason,
        }),
      t('partyAdded'),
    ).then(() => setNewcomer({ ageGroup: 'adult', name: '', reason: '' }))

  const toggle = (sessionId: string, attendeeId: string, on: boolean) =>
    setUnticked((current) => {
      const now = current[sessionId] ?? []
      return {
        ...current,
        [sessionId]: on
          ? now.filter((id) => id !== attendeeId)
          : [...new Set([...now, attendeeId])],
      }
    })

  // The session the desk is working is opened and named on its button;
  // the others are folded away, so a tick lands on the right day.
  const current =
    registration.sessions.find(
      (session) => session.id === registration.currentSession,
    ) ?? registration.sessions[0]
  const others = registration.sessions.filter((session) => session !== current)
  const named = registration.sessions.length > 1

  const sessionBlock = (session: CheckInSession) => {
    const rows = registration.checkIns.filter(
      (row) => row.session === session.id,
    )
    const outstanding = registration.attendees.filter(
      (attendee) => !rows.some((row) => row.attendee === attendee.id),
    )
    const chosen = outstanding
      .filter((attendee) => !(unticked[session.id] ?? []).includes(attendee.id))
      .map((attendee) => attendee.id)
    return (
      <fieldset
        className="rounded-md border p-4"
        key={session.id}
        data-session={session.id}
      >
        <legend className="px-1 text-sm font-medium">
          {session.label ? `${session.label}: ` : ''}
          {formatSessionStart(session, format, registration.event.timezone)}
        </legend>
        <ul className="flex flex-col gap-2 text-sm">
          {registration.attendees.map((attendee) => {
            const row = rows.find(
              (candidate) => candidate.attendee === attendee.id,
            )
            const inputId = `in-${session.id}-${attendee.id}`
            return (
              <li
                className="flex flex-wrap items-center gap-3"
                key={attendee.id}
              >
                {row ? (
                  <>
                    <span aria-hidden>✓</span>
                    <span className="font-medium">{attendee.name}</span>
                    {attendee.accountName ? (
                      <span className="text-muted-foreground">
                        {t('linkedAccount', { name: attendee.accountName })}
                      </span>
                    ) : null}
                    {attendee.minor ? (
                      <Badge variant="outline">{t('minor')}</Badge>
                    ) : null}
                    <span className="text-muted-foreground">
                      {t('inAt', {
                        by: row.by,
                        time: timeLabel(
                          row.at,
                          format,
                          registration.event.timezone,
                        ),
                      })}
                    </span>
                    <Button
                      disabled={busy}
                      onClick={() => undo(row.id)}
                      size="sm"
                      type="button"
                      variant="ghost"
                    >
                      {t('undo')}
                    </Button>
                  </>
                ) : (
                  <>
                    <input
                      checked={chosen.includes(attendee.id)}
                      className="size-4"
                      id={inputId}
                      onChange={(event) =>
                        toggle(session.id, attendee.id, event.target.checked)
                      }
                      type="checkbox"
                    />
                    <label htmlFor={inputId}>{attendee.name}</label>
                    {attendee.minor ? (
                      <Badge variant="outline">{t('minor')}</Badge>
                    ) : null}
                    {attendee.registrant ? (
                      <span className="text-muted-foreground">
                        {t('registrant')}
                      </span>
                    ) : null}
                  </>
                )}
              </li>
            )
          })}
        </ul>
        {outstanding.length > 0 &&
        session.opensAt &&
        now < Date.parse(session.opensAt) ? (
          <p className="mt-3 text-sm text-muted-foreground">
            {t('opensAt', {
              time: dateTimeLabel(
                session.opensAt,
                format,
                registration.event.timezone,
              ),
            })}
          </p>
        ) : outstanding.length > 0 ? (
          <Button
            className="mt-3"
            disabled={busy || chosen.length === 0}
            onClick={() => checkIn(session.id, chosen)}
            size="sm"
            type="button"
          >
            {named
              ? t('checkInFor', {
                  count: chosen.length,
                  session: formatSessionName(
                    session,
                    format,
                    registration.event.timezone,
                  ),
                })
              : t('checkIn', { count: chosen.length })}
          </Button>
        ) : (
          <p className="mt-3 text-sm text-muted-foreground">{t('allIn')}</p>
        )}
      </fieldset>
    )
  }

  return (
    // A desk page: the site's notices, footer and toasts are hidden on it.
    <article className="flex flex-col gap-6" data-quiet-chrome>
      <PageHeader lede={registration.event.title} title={registration.name} />

      <Section as="div" flush="top">
        <div className="flex flex-wrap items-center gap-3 text-sm">
          <Badge variant={holds ? 'default' : 'secondary'}>
            {tt(`status_${registration.status}` as never)}
          </Badge>
          {registration.hosted ? (
            <Badge variant="outline">{t('hosted')}</Badge>
          ) : null}
          <span>
            {t('checkInCodeIs')}{' '}
            <code className="font-mono">{registration.checkInCode}</code>
          </span>
          {registration.email ? <span>{registration.email}</span> : null}
          {registration.phone ? <span>{registration.phone}</span> : null}
          <Link className="underline" href={eventCheckInHref}>
            {t('backToList')}
          </Link>
          <Link className="underline" href={ticketHref}>
            {t('viewTicket')}
          </Link>
        </div>
        {registration.overrideReason ? (
          <p className="mt-2 text-sm text-muted-foreground">
            {registration.overrideReason}
          </p>
        ) : null}
        {waiting ? (
          <div className="mt-3 text-sm" role="status">
            <p className="font-medium">{t('waiting')}</p>
            {registration.confirmers.length > 0 ? (
              <>
                <p className="mt-2">{t('whoCanConfirm')}</p>
                <ConfirmerList people={registration.confirmers} />
              </>
            ) : (
              <p className="mt-2">{t('askBookings')}</p>
            )}
          </div>
        ) : registration.status === 'waitlisted' ? (
          <div className="mt-3 text-sm" role="status">
            <p className="font-medium">{t('waitlisted')}</p>
            {registration.confirmers.length > 0 ? (
              <>
                <p className="mt-2">{t('whoCanApprove')}</p>
                <ConfirmerList people={registration.confirmers} />
              </>
            ) : (
              <p className="mt-2">{t('askBookingsToApprove')}</p>
            )}
          </div>
        ) : !holds ? (
          <p className="mt-3 text-sm font-medium" role="status">
            {t('notAdmissible', {
              status: tt(`status_${registration.status}` as never),
            })}
          </p>
        ) : null}
      </Section>

      <FormStatus error={error} notice={notice} />

      {holds ? (
        <Section as="div">
          <h2 className="mb-3 text-base font-semibold">{t('arrivals')}</h2>
          <div className="flex flex-col gap-5">
            {current ? sessionBlock(current) : null}
            {others.length > 0 ? (
              <details className="rounded-md border p-4">
                <summary className="cursor-pointer text-sm font-medium">
                  {t('otherSessions', { count: others.length })}
                </summary>
                <div className="mt-4 flex flex-col gap-5">
                  {others.map((session) => sessionBlock(session))}
                </div>
              </details>
            ) : null}
          </div>
          <form
            method="post"
            className="mt-4 flex flex-wrap items-end gap-3 text-sm"
            onSubmit={(event) => {
              event.preventDefault()
              void addToParty()
            }}
          >
            <label className="flex flex-col gap-1">
              <span>{t('addToParty')}</span>
              <input
                className="rounded-md border px-2 py-1"
                name="newcomerName"
                onChange={(event) =>
                  setNewcomer({ ...newcomer, name: event.target.value })
                }
                required
                type="text"
                value={newcomer.name}
              />
            </label>
            <label className="flex flex-col gap-1">
              <span>{t('ageGroup')}</span>
              <select
                className="rounded-md border px-2 py-1"
                name="newcomerAge"
                onChange={(event) =>
                  setNewcomer({
                    ...newcomer,
                    ageGroup: event.target.value as 'adult' | 'minor',
                  })
                }
                value={newcomer.ageGroup}
              >
                <option value="adult">{t('adult')}</option>
                <option value="minor">{t('minor')}</option>
              </select>
            </label>
            <label className="flex flex-col gap-1">
              <span>
                {registration.mayOverrideCapacity
                  ? t('reasonIfFull')
                  : t('reasonIfLarge')}
              </span>
              <input
                className="w-56 rounded-md border px-2 py-1"
                name="newcomerReason"
                onChange={(event) =>
                  setNewcomer({ ...newcomer, reason: event.target.value })
                }
                type="text"
                value={newcomer.reason}
              />
            </label>
            <Button disabled={busy} size="sm" type="submit" variant="outline">
              {t('addName')}
            </Button>
          </form>
          {overCapacity ? (
            <div className="mt-3 text-sm">
              {registration.confirmers.length > 0 ? (
                <>
                  <p>{t('whoCanSeat')}</p>
                  <ConfirmerList people={registration.confirmers} />
                </>
              ) : (
                <p>{t('askBookingsToSeat')}</p>
              )}
            </div>
          ) : null}
        </Section>
      ) : null}

      {registration.stay ? (
        <Section as="div">
          <h2 className="mb-3 text-base font-semibold">{t('stay')}</h2>
          <p className="text-sm">
            {registration.stay.stay === null
              ? t('stayNone')
              : registration.stay.stay.room
                ? t('stayRoom', {
                    house: registration.stay.stay.house,
                    room: registration.stay.stay.room,
                  })
                : t('stayAwaiting', { house: registration.stay.stay.house })}
          </p>
          {registration.stay.stay ? (
            <p className="text-sm text-muted-foreground">
              {dateLabel(
                registration.stay.stay.arrival,
                format,
                registration.event.timezone,
              )}{' '}
              –{' '}
              {dateLabel(
                registration.stay.stay.departure,
                format,
                registration.event.timezone,
              )}
            </p>
          ) : null}
        </Section>
      ) : null}

      <Section as="div">
        <h2 className="mb-3 text-base font-semibold">{tt('payment')}</h2>
        {registration.payment.agreed > 0 ? (
          <dl className="grid grid-cols-[max-content_1fr] gap-x-6 gap-y-1 text-sm">
            <dt className="font-medium">{t('agreed')}</dt>
            <dd>
              {formatAmount(
                registration.payment.agreed,
                registration.payment.currency,
                formatAs,
              )}
            </dd>
            <dt className="font-medium">{t('paid')}</dt>
            <dd>
              {formatAmount(
                registration.payment.paid,
                registration.payment.currency,
                formatAs,
              )}
              {registration.status === 'waitlisted' &&
              registration.payment.status === 'due'
                ? null
                : ` · ${tt(`payment_${registration.payment.status}` as never)}`}
            </dd>
            {registration.payment.entries.length > 0 ? (
              <>
                <dt className="font-medium">{t('payments')}</dt>
                <dd>
                  <ul className="flex flex-col gap-0.5">
                    {registration.payment.entries.map((entry) => (
                      <li key={entry.id}>
                        {formatAmount(
                          entry.amount,
                          registration.payment.currency,
                          formatAs,
                        )}{' '}
                        · {t(`method_${entry.method}` as never)} ·{' '}
                        {dateTimeLabel(
                          entry.at,
                          format,
                          registration.event.timezone,
                        )}
                        {entry.by ? ` · ${entry.by}` : ''}
                        {entry.reference ? ` · ${entry.reference}` : ''}
                      </li>
                    ))}
                  </ul>
                </dd>
              </>
            ) : null}
          </dl>
        ) : (
          <p className="text-sm">{tt('payment_none')}</p>
        )}
        {owing > 0 &&
        registration.payment.status !== 'processing' &&
        (holds || waiting) ? (
          <CheckInPaymentForm
            initialAmount={formatAmountInput(
              owing,
              registration.payment.currency,
            )}
            onTake={pay}
            pending={busy}
          />
        ) : null}
      </Section>

      <Section as="div">
        <h2 className="mb-3 text-base font-semibold">{t('waiver')}</h2>
        {registration.waiver ? (
          <p className="text-sm">
            {t('waiverAccepted', {
              by: registration.waiver.acceptedBy ?? registration.name,
              date: registration.waiver.acceptedAt
                ? dateTimeLabel(
                    registration.waiver.acceptedAt,
                    format,
                    registration.event.timezone,
                  )
                : '-',
              locale: languageName(
                registration.waiver.locale ?? locale,
                locale,
              ),
            })}{' '}
            {registration.waiver.title ? (
              <Link className="underline" href={`${ticketHref}#waiver`}>
                {registration.waiver.title}
              </Link>
            ) : null}
          </p>
        ) : !registration.event.asksWaiver ? (
          <p className="text-sm text-muted-foreground">{t('noWaiver')}</p>
        ) : (
          <div className="flex flex-wrap items-center gap-3 text-sm">
            <span className="font-medium">{t('waiverMissing')}</span>
            <Button
              disabled={busy}
              onClick={() => recordWaiver()}
              size="sm"
              type="button"
              variant="outline"
            >
              {t('recordWaiver')}
            </Button>
          </div>
        )}
      </Section>
    </article>
  )
}
