'use client'

import { useState } from 'react'
import { useMutation } from '@tanstack/react-query'
import { useTranslations } from 'next-intl'

import { buildDateTimeFormatOptions } from '@pravahaone/core/lib'
import {
  getFormErrorMessage,
  FormRefusal,
  useRefusalMessage,
} from '@pravahaone/core/react'
import { useFormattingLocale, useSiteFormatter } from '@pravahaone/next/content'
import { formatAmount } from '@pravahaone/payload-payment/lib'
import { PROFILE_FIELD_REFUSALS } from '@pravahaone/payload-profile/lib'
import { checkInAttendees } from '@pravahaone/payload-reservation/api'
import {
  buildTicketPath,
  type CheckInRegistration,
} from '@pravahaone/payload-reservation/lib'
import { Badge } from '@pravahaone/ui/components/ui/badge'
import { Button, buttonVariants } from '@pravahaone/ui/components/ui/button'

import { formatSessionName } from './format-session-name'

export type TicketSheetProps = {
  /**
   * Whether the check-in button takes the focus: it sits over the camera,
   * not under the search a scanner types into.
   */
  autoFocus?: boolean
  /**
   * The event whose desk list this is: a ticket for another event is named,
   * not checked in.
   */
  eventId: string
  locale: string
  /**
   * Called after a check-in, with the names checked in as the desk's
   * language lists them.
   */
  onCheckedIn: (names: string) => void
  /** Called when the desk puts the ticket away without checking anyone in. */
  onDismiss: () => void
  registration: CheckInRegistration
}

/**
 * A scanned ticket's registration as the desk checks it in, whether the
 * code came from the camera or from a scanner typing into the list's
 * search. Everyone not yet in is ticked for the session the desk is
 * working, and one tap checks the ticked names in. It says what is owing
 * or missing, or held on a card to be charged on arrival, and links to the
 * desk screen for it. A ticket for another event, or a registration that
 * holds no seat, is named and offers no check-in.
 */
export function TicketSheet({
  autoFocus = false,
  eventId,
  locale,
  onCheckedIn,
  onDismiss,
  registration,
}: TicketSheetProps) {
  const t = useTranslations('reservation.checkIn')
  const tt = useTranslations('reservation.ticket')
  const tc = useTranslations('reservation.common')
  const format = useSiteFormatter()
  const formatAs = useFormattingLocale()
  const refusal = useRefusalMessage(PROFILE_FIELD_REFUSALS)
  const [unticked, setUnticked] = useState<string[]>([])

  const holds =
    registration.status === 'confirmed' || registration.status === 'attended'
  const elsewhere = registration.event.id !== eventId
  const session =
    registration.sessions.find(
      (candidate) => candidate.id === registration.currentSession,
    ) ?? registration.sessions[0]
  const admits = holds && !elsewhere && Boolean(session)
  // The session's check-in opens its window before the start; the sheet
  // shows a fresh answer, so its moment is the clock.
  const notYet =
    session?.opensAt !== undefined &&
    Date.parse(registration.asOf) < Date.parse(session.opensAt)
  const rows = registration.checkIns.filter(
    (row) => row.session === session?.id,
  )
  const outstanding = registration.attendees.filter(
    (attendee) => !rows.some((row) => row.attendee === attendee.id),
  )
  const chosen = outstanding.filter(
    (attendee) => !unticked.includes(attendee.id),
  )
  // A bank debit in flight is not owing: the sheet says it is processing.
  const processing = registration.payment.status === 'processing'
  const owing = processing
    ? 0
    : Math.max(registration.payment.agreed - registration.payment.paid, 0)

  // The ticked names, checked in for the session the desk is working.
  const admit = useMutation({
    mutationFn: async ({
      attendees,
      session,
    }: {
      attendees: typeof chosen
      session: string
    }) => {
      const outcome = await checkInAttendees(registration.id, {
        attendees: attendees.map((attendee) => attendee.id),
        session,
      })
      if (!outcome.ok) {
        throw new FormRefusal(refusal(outcome.refused, t('failed')))
      }
    },
    onSuccess: (_, { attendees }) =>
      onCheckedIn(
        new Intl.ListFormat(locale, { type: 'conjunction' }).format(
          attendees.map((attendee) => attendee.name),
        ),
      ),
  })
  const error = getFormErrorMessage(admit.error, tc('unreachable'))

  return (
    <div
      className="flex flex-col gap-3 text-sm"
      data-ticket={registration.code}
    >
      <div className="flex flex-wrap items-center gap-2">
        <p className="text-base font-semibold">{registration.name}</p>
        <Badge variant={holds ? 'default' : 'secondary'}>
          {tt(`status_${registration.status}` as never)}
        </Badge>
        {registration.hosted ? (
          <Badge variant="outline">{t('hosted')}</Badge>
        ) : null}
      </div>
      {elsewhere ? (
        <p className="font-medium" role="alert">
          {t('otherEvent', { title: registration.event.title })}
        </p>
      ) : !holds ? (
        <p className="font-medium" role="status">
          {registration.status === 'pending'
            ? t('waiting')
            : registration.status === 'waitlisted'
              ? t('waitlisted')
              : t('notAdmissible', {
                  status: tt(`status_${registration.status}` as never),
                })}
        </p>
      ) : null}
      {owing > 0 ? (
        <p>
          {t('owes', {
            amount: formatAmount(
              owing,
              registration.payment.currency,
              formatAs,
            ),
          })}
        </p>
      ) : null}
      {processing ? <p>{tt('payment_processing')}</p> : null}
      {registration.waiver || !registration.event.asksWaiver ? null : (
        <p>{t('waiverMissing')}</p>
      )}
      {admits && session ? (
        <fieldset className="flex flex-col gap-2">
          <legend className="sr-only">
            {formatSessionName(session, format, registration.event.timezone)}
          </legend>
          {registration.attendees.map((attendee) => {
            const inAlready = rows.some((row) => row.attendee === attendee.id)
            const inputId = `scan-${registration.id}-${attendee.id}`
            return (
              <div className="flex items-center gap-3" key={attendee.id}>
                {inAlready ? (
                  <>
                    <span aria-hidden>✓</span>
                    <span>{attendee.name}</span>
                    {attendee.minor ? (
                      <Badge variant="outline">{t('minor')}</Badge>
                    ) : null}
                  </>
                ) : (
                  <>
                    <input
                      checked={!unticked.includes(attendee.id)}
                      className="size-5"
                      id={inputId}
                      onChange={(change) =>
                        setUnticked((current) =>
                          change.target.checked
                            ? current.filter((id) => id !== attendee.id)
                            : [...current, attendee.id],
                        )
                      }
                      type="checkbox"
                    />
                    <label htmlFor={inputId}>{attendee.name}</label>
                    {attendee.minor ? (
                      <Badge variant="outline">{t('minor')}</Badge>
                    ) : null}
                  </>
                )}
              </div>
            )
          })}
        </fieldset>
      ) : null}
      {error ? (
        <p className="text-destructive" role="alert">
          {error}
        </p>
      ) : null}
      <div className="flex flex-wrap items-center gap-2">
        {admits && session?.opensAt && notYet && outstanding.length > 0 ? (
          <p className="w-full">
            {t('opensAt', {
              time: format.dateTime(
                new Date(session.opensAt),
                buildDateTimeFormatOptions(
                  { dateStyle: 'medium', timeStyle: 'short' },
                  registration.event.timezone,
                ),
              ),
            })}
          </p>
        ) : admits && session && outstanding.length > 0 ? (
          <Button
            autoFocus={autoFocus}
            disabled={admit.isPending || chosen.length === 0}
            onClick={() =>
              admit.mutate({ attendees: chosen, session: session.id })
            }
            type="button"
          >
            {registration.sessions.length > 1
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
        ) : admits ? (
          <p className="w-full">{t('allIn')}</p>
        ) : null}
        <a
          className={buttonVariants({ size: 'sm', variant: 'outline' })}
          href={buildTicketPath(locale, registration.code)}
        >
          {t('openCheckInScreen')}
        </a>
        <Button onClick={onDismiss} size="sm" type="button" variant="ghost">
          {t('notNow')}
        </Button>
      </div>
    </div>
  )
}
