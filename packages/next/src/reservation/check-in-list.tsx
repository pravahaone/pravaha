'use client'

import { useEffect, useMemo, useRef, useState, useTransition } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { useTranslations } from 'next-intl'

import { buildDateTimeFormatOptions } from '@pravahaone/core/lib'
import { useRefusalMessage } from '@pravahaone/core/react'
import {
  useFormattingLocale,
  useSiteFormatter,
  type SiteFormatter,
} from '@pravahaone/next/content'
import { formatAmount } from '@pravahaone/payload-payment/lib'
import { PROFILE_FIELD_REFUSALS } from '@pravahaone/payload-profile/lib'
import {
  fetchCheckInAnswerByCode,
  registerWalkIn as registerWalkIn,
} from '@pravahaone/payload-reservation/api'
import type {
  CheckInRegistration,
  CheckInRow,
} from '@pravahaone/payload-reservation/lib'
import {
  SEAT_HOLDING_STATUSES,
  parseScannedTicketCode,
  buildTicketPath,
} from '@pravahaone/payload-reservation/lib'
import { FormStatus } from '@pravahaone/ui/components/feedback/form-status'
import {
  showFormError,
  usePravahaForm,
} from '@pravahaone/ui/components/form/form'
import { PageHeader } from '@pravahaone/ui/components/layout/page-header'
import { Section } from '@pravahaone/ui/components/layout/section'
import { Badge } from '@pravahaone/ui/components/ui/badge'
import { Button } from '@pravahaone/ui/components/ui/button'

import { PrintButton } from './print-button'
import { TicketScanner } from './ticket-scanner'
import { TicketSheet } from './ticket-sheet'

const normalizeCode = (typed: string) =>
  typed.replace(/[\s-]/g, '').toUpperCase()

/** Returns a session's start on the venue's clock, whatever the phone's. */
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

type WalkInRow = { ageGroup: 'adult' | 'minor'; name: string }

/** A walk-in as the desk types it in. */
type WalkIn = {
  email: string
  name: string
  party: WalkInRow[]
  phone: string
  reason: string
  sessionIds: string[]
}

const noWalkIn = (sessionIds: string[]): WalkIn => ({
  email: '',
  name: '',
  party: [],
  phone: '',
  reason: '',
  sessionIds,
})

export type CheckInListProps = {
  /**
   * The plugin's currency (`getReservationOptions(payload).currency`), for
   * money that names none.
   */
  currency: string
  checkInHref: string
  /**
   * The event, with the zone its location keeps
   * (`CheckInRegistration['event']`).
   */
  event: CheckInRegistration['event']
  /**
   * The most people one registration may bring here (`getLargestParty`);
   * a walk-in past it asks for a reason. None: no cap.
   */
  largestParty?: null | number
  locale: string
  rows: CheckInRow[]
}

/**
 * One event's desk list: every registration that is not cancelled,
 * searched by name, party, email or desk code, each opening its desk
 * screen; a desk code typed whole opens that screen at once. A ticket's
 * code or URL typed into the search by a barcode scanner, or read by the
 * camera, shows its party to check in without leaving the list.
 *
 * Printed, the list is the attendance sheet for a day without a network:
 * every name, a box per session, and the state of the money. A walk-in is
 * registered from the form at the foot as a hosted guest, whatever account
 * they hold.
 */
export function CheckInList({
  currency,
  checkInHref,
  event,
  largestParty = null,
  locale,
  rows,
}: CheckInListProps) {
  const t = useTranslations('reservation.checkIn')
  const tt = useTranslations('reservation.ticket')
  const tc = useTranslations('reservation.common')
  const format = useSiteFormatter()
  const formatAs = useFormattingLocale()
  const refusal = useRefusalMessage(PROFILE_FIELD_REFUSALS)
  const router = useRouter()
  const [pending, startTransition] = useTransition()
  const [query, setQuery] = useState('')
  const [owingOnly, setOwingOnly] = useState(false)
  const [error, setError] = useState<null | string>(null)
  const [notice, setNotice] = useState<null | string>(null)
  const [scanned, setScanned] = useState<CheckInRegistration | null>(null)
  const search = useRef<HTMLInputElement>(null)
  const sheet = useRef<HTMLDivElement>(null)

  // A scanned party is brought into view under the search, which keeps the
  // focus; on a phone it would otherwise open below the fold.
  useEffect(() => {
    if (scanned) sheet.current?.scrollIntoView({ block: 'nearest' })
  }, [scanned])

  const [walkInNotice, setWalkInNotice] = useState<null | string>(null)

  const needle = query.trim().toLowerCase()
  const shown = useMemo(
    () =>
      rows.filter(
        (row) =>
          (!owingOnly || row.owing > 0) &&
          (!needle ||
            [
              row.name,
              row.email ?? '',
              row.checkInCode ?? '',
              ...row.party.map((member) => member.name),
            ].some((text) => text.toLowerCase().includes(needle))),
      ),
    [needle, owingOnly, rows],
  )
  const owingTotal = rows.reduce((total, row) => total + row.owing, 0)

  // Two tickets scanned within one round trip: the later scan's answer is
  // the one shown, whichever arrives last.
  const latestLookUp = useRef(0)
  // A scanner types the ticket's URL into the search and presses Enter:
  // the party shows under the search, and the search keeps the focus for
  // the next ticket.
  const lookUp = async (code: string) => {
    const asked = ++latestLookUp.current
    setError(null)
    setNotice(null)
    try {
      const outcome = await fetchCheckInAnswerByCode(code, locale)
      if (asked !== latestLookUp.current) return
      if (!outcome.ok) {
        setError(refusal(outcome.refused, t('failed')))
        return
      }
      setQuery('')
      setScanned(outcome.result)
    } catch {
      if (asked === latestLookUp.current) setError(tc('unreachable'))
    } finally {
      search.current?.focus()
    }
  }

  const jump = () => {
    const ticket = parseScannedTicketCode(query)
    if (ticket) {
      void lookUp(ticket)
      return
    }
    const hit = rows.find((row) => row.checkInCode === normalizeCode(query))
    if (hit) router.push(buildTicketPath(locale, hit.code))
    else if (/^(RSV-|https?:)/i.test(query.trim())) {
      setNotice(null)
      setError(t('notATicket'))
    }
  }

  // The registrant and every named row: past the event's limit, the desk
  // gives a reason, which is recorded.
  const pastLargest = (party: WalkInRow[]) =>
    largestParty !== null &&
    party.filter((row) => row.name.trim()).length + 1 > largestParty

  const walkInForm = usePravahaForm({
    defaultValues: noWalkIn(event.sessions.map((session) => session.id)),
    onSubmit: async ({ formApi, value }) => {
      try {
        const outcome = await registerWalkIn({
          eventId: event.id,
          guest: { email: value.email, name: value.name, phone: value.phone },
          locale,
          party: value.party.filter((row) => row.name.trim()),
          ...(pastLargest(value.party) ? { reason: value.reason } : {}),
          sessionIds: value.sessionIds,
        })
        if (!outcome.ok) {
          showFormError(formApi, refusal(outcome.refused, t('failed')))
          return
        }
        const placed = outcome.result
        setWalkInNotice(
          placed.status === 'confirmed'
            ? t('walkInPlaced')
            : t('walkInWaitlisted'),
        )
        // The sessions stay chosen for the next walk-in.
        formApi.reset(noWalkIn(value.sessionIds), { keepDefaultValues: true })
        if (placed.status === 'confirmed') {
          router.push(buildTicketPath(locale, placed.code))
        } else {
          startTransition(() => router.refresh())
        }
      } catch {
        showFormError(formApi, tc('unreachable'))
      }
    },
  })

  const totals = event.sessions.map((session) => {
    const coming = rows.filter(
      (row) =>
        row.sessions.includes(session.id) &&
        (row.status === 'confirmed' || row.status === 'attended'),
    )
    const expected = coming.reduce((sum, row) => sum + row.guestCount, 0)
    // The minors among them, for meals where they take no seat.
    const minors = coming.reduce(
      (sum, row) => sum + row.party.filter((member) => member.minor).length,
      0,
    )
    return {
      adults: expected - minors,
      checkedIn: rows.reduce(
        (sum, row) => sum + (row.checkedIn[session.id] ?? 0),
        0,
      ),
      minors,
      expected,
      session,
    }
  })

  return (
    // A desk page: the site's notices, footer and toasts are hidden on it.
    <article className="flex flex-col gap-6" data-quiet-chrome>
      <PageHeader lede={t('listLede')} title={event.title} />

      <Section as="div" flush="top">
        <div className="flex flex-wrap items-center gap-3 text-sm print:hidden">
          <Link className="underline" href={checkInHref}>
            {t('allEvents')}
          </Link>
          <PrintButton label={t('printList')} />
          <TicketScanner
            event={{ id: event.id, title: event.title }}
            locale={locale}
          />
        </div>
        <ul className="mt-3 flex flex-wrap gap-4 text-sm">
          {totals.map(({ adults, checkedIn, expected, minors, session }) => (
            <li key={session.id}>
              <span className="font-medium">
                {session.label ||
                  dateTimeLabel(session.startTime, format, event.timezone)}
              </span>
              : {t('inOfExpected', { checkedIn, expected })} (
              {t('adultsAndMinors', { adults, minors })})
            </li>
          ))}
        </ul>
      </Section>

      <Section as="div" className="print:hidden">
        <form
          method="post"
          className="flex flex-wrap items-end gap-3 text-sm"
          onSubmit={(event) => {
            event.preventDefault()
            jump()
          }}
          role="search"
        >
          <label className="flex grow flex-col gap-1">
            <span>{t('search')}</span>
            <input
              autoFocus
              className="rounded-md border px-2 py-1"
              name="q"
              onChange={(event) => setQuery(event.target.value)}
              ref={search}
              placeholder={t('searchHint')}
              type="search"
              value={query}
            />
          </label>
          <Button size="sm" type="submit" variant="outline">
            {t('open')}
          </Button>
          {owingTotal > 0 ? (
            <label className="flex items-center gap-2 print:hidden">
              <input
                checked={owingOnly}
                onChange={(event) => setOwingOnly(event.target.checked)}
                type="checkbox"
              />
              <span>
                {t('owingOnly', {
                  amount: formatAmount(
                    owingTotal,
                    rows[0]?.currency ?? currency,
                    formatAs,
                  ),
                })}
              </span>
            </label>
          ) : null}
        </form>
      </Section>

      {scanned ? (
        <Section as="div" className="print:hidden" flush="top" space="tight">
          <div ref={sheet}>
            <TicketSheet
              eventId={event.id}
              key={scanned.code}
              locale={locale}
              onCheckedIn={(names) => {
                setScanned(null)
                setNotice(t('checkedInNames', { names }))
                startTransition(() => router.refresh())
                search.current?.focus()
              }}
              onDismiss={() => {
                setScanned(null)
                search.current?.focus()
              }}
              registration={scanned}
            />
          </div>
        </Section>
      ) : null}

      <FormStatus error={error} notice={notice} />

      <Section as="div">
        {/* A phone scrolls the table, not the page: a page wider than the
            screen is zoomed out, and the scanner's dialog drawn off it. */}
        <div className="overflow-x-auto print:overflow-visible">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b">
                <th className="py-1 pe-3 text-start">{t('name')}</th>
                <th className="py-1 pe-3 text-start">{t('party')}</th>
                <th className="py-1 pe-3 text-start">{tt('status')}</th>
                <th className="py-1 pe-3 text-start">{tt('payment')}</th>
                <th className="py-1 pe-3 text-start">{tt('checkInCode')}</th>
                {event.sessions.map((session) => (
                  <th className="py-1 pe-3 text-start" key={session.id}>
                    {session.label ||
                      dateTimeLabel(session.startTime, format, event.timezone)}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {shown.map((row) => (
                <tr className="border-b align-top" key={row.id}>
                  <td className="py-2 pe-3">
                    <Link
                      className="underline"
                      href={buildTicketPath(locale, row.code)}
                    >
                      {row.name}
                    </Link>
                    {row.email ? (
                      <div className="text-muted-foreground print:hidden">
                        {row.email}
                      </div>
                    ) : null}
                  </td>
                  <td className="py-2 pe-3">
                    {row.party.length > 0
                      ? row.party
                          .map((member) =>
                            [
                              member.minor
                                ? t('minorName', { name: member.name })
                                : member.name,
                              member.accountName
                                ? ` (${t('linkedAccount', { name: member.accountName })})`
                                : '',
                            ].join(''),
                          )
                          .join(', ')
                      : '-'}
                  </td>
                  <td className="py-2 pe-3">
                    <Badge
                      variant={
                        row.status === 'confirmed' || row.status === 'attended'
                          ? 'default'
                          : 'secondary'
                      }
                    >
                      {tt(`status_${row.status}` as never)}
                    </Badge>
                  </td>
                  <td className="py-2 pe-3">
                    {/* A waitlisted guest owes nothing until a place is theirs. */}
                    {row.status === 'waitlisted' && row.paymentStatus === 'due'
                      ? null
                      : tt(`payment_${row.paymentStatus}` as never)}
                    {row.owing > 0 ? (
                      <div className="text-muted-foreground">
                        {formatAmount(row.owing, row.currency, formatAs)}
                        {row.declaredMethod && !row.reported
                          ? ` · ${t(`method_${row.declaredMethod}` as never)}`
                          : ''}
                      </div>
                    ) : null}
                    {row.reported ? (
                      <div className="text-muted-foreground">
                        {t('reportedLine', {
                          date: format.dateTime(
                            new Date(row.reported.at),
                            buildDateTimeFormatOptions(
                              { dateStyle: 'medium' },
                              event.timezone,
                            ),
                          ),
                          method: t(`method_${row.reported.method}` as never),
                          reference: row.reported.reference ?? '',
                        })}
                      </div>
                    ) : null}
                  </td>
                  <td className="py-2 pe-3 font-mono">{row.checkInCode}</td>
                  {event.sessions.map((session) => {
                    // Only a registration holding seats has anyone to tick;
                    // on paper, those already in are ticked.
                    const ticking =
                      row.sessions.includes(session.id) &&
                      SEAT_HOLDING_STATUSES.some(
                        (status) => status === row.status,
                      )
                    const arrived = Math.min(
                      row.checkedIn[session.id] ?? 0,
                      row.guestCount,
                    )
                    return (
                      <td className="py-2 pe-3" key={session.id}>
                        {ticking ? (
                          <>
                            <span className="print:hidden">
                              {arrived}/{row.guestCount}
                            </span>
                            <span
                              aria-hidden
                              className="hidden font-mono print:inline"
                            >
                              {'☑ '.repeat(arrived)}
                              {'☐ '.repeat(row.guestCount - arrived)}
                            </span>
                          </>
                        ) : (
                          '-'
                        )}
                      </td>
                    )
                  })}
                </tr>
              ))}
              {shown.length === 0 ? (
                <tr>
                  <td className="py-3" colSpan={5 + event.sessions.length}>
                    {t('nobody')}
                  </td>
                </tr>
              ) : null}
            </tbody>
          </table>
        </div>
      </Section>

      <Section as="div" className="print:hidden">
        <h2 className="mb-3 text-base font-semibold">{t('walkIn')}</h2>
        <walkInForm.AppForm>
          <walkInForm.FormRoot
            beforeSubmit={() => setWalkInNotice(null)}
            className="flex flex-col gap-3 text-sm"
          >
            <div className="grid gap-3 sm:grid-cols-3">
              <walkInForm.AppField name="name">
                {(field) => (
                  <field.TextField
                    id="walk-in-name"
                    label={t('name')}
                    required
                    type="text"
                  />
                )}
              </walkInForm.AppField>
              <walkInForm.AppField name="email">
                {(field) => (
                  <field.TextField
                    id="walk-in-email"
                    label={t('email')}
                    type="email"
                  />
                )}
              </walkInForm.AppField>
              <walkInForm.AppField name="phone">
                {(field) => (
                  <field.TextField
                    id="walk-in-phone"
                    label={t('phone')}
                    type="tel"
                  />
                )}
              </walkInForm.AppField>
            </div>
            {event.sessions.length > 1 ? (
              <walkInForm.Field name="sessionIds">
                {(field) => (
                  <fieldset className="flex flex-wrap gap-3">
                    <legend className="mb-1">{tt('sessions')}</legend>
                    {event.sessions.map((session) => (
                      <label
                        className="flex items-center gap-2"
                        key={session.id}
                      >
                        <input
                          checked={field.state.value.includes(session.id)}
                          onChange={(change) =>
                            field.handleChange(
                              change.target.checked
                                ? [...field.state.value, session.id]
                                : field.state.value.filter(
                                    (id) => id !== session.id,
                                  ),
                            )
                          }
                          type="checkbox"
                        />
                        {session.label ||
                          dateTimeLabel(
                            session.startTime,
                            format,
                            event.timezone,
                          )}
                      </label>
                    ))}
                  </fieldset>
                )}
              </walkInForm.Field>
            ) : null}
            <walkInForm.Field mode="array" name="party">
              {(field) => (
                <div className="flex flex-col gap-2">
                  {field.state.value.map((row, index) => (
                    <div className="flex flex-wrap gap-2" key={index}>
                      <input
                        aria-label={t('partyName')}
                        className="rounded-md border px-2 py-1"
                        onChange={(change) =>
                          field.replaceValue(index, {
                            ...row,
                            name: change.target.value,
                          })
                        }
                        type="text"
                        value={row.name}
                      />
                      <select
                        aria-label={t('ageGroup')}
                        className="rounded-md border px-2 py-1"
                        onChange={(change) =>
                          field.replaceValue(index, {
                            ...row,
                            ageGroup: change.target
                              .value as WalkInRow['ageGroup'],
                          })
                        }
                        value={row.ageGroup}
                      >
                        <option value="adult">{t('adult')}</option>
                        <option value="minor">{t('minor')}</option>
                      </select>
                    </div>
                  ))}
                  <div>
                    <Button
                      onClick={() =>
                        field.pushValue({ ageGroup: 'adult', name: '' })
                      }
                      size="sm"
                      type="button"
                      variant="ghost"
                    >
                      {t('addName')}
                    </Button>
                  </div>
                </div>
              )}
            </walkInForm.Field>
            {largestParty === null ? null : (
              <walkInForm.Subscribe
                selector={(state) => pastLargest(state.values.party)}
              >
                {(past) =>
                  past ? (
                    <walkInForm.AppField name="reason">
                      {(field) => (
                        <field.TextField
                          id="walk-in-reason"
                          label={t('reasonPastLargest', {
                            largest: largestParty,
                          })}
                          maxLength={500}
                          required
                          type="text"
                        />
                      )}
                    </walkInForm.AppField>
                  ) : null
                }
              </walkInForm.Subscribe>
            )}
            {event.asksWaiver ? (
              <p className="text-muted-foreground">{t('walkInWaiver')}</p>
            ) : null}
            <walkInForm.FormMessage notice={walkInNotice} />
            <div>
              <walkInForm.SubmitButton
                disabled={pending}
                pendingLabel={tc('submitting')}
                size="sm"
              >
                {t('register')}
              </walkInForm.SubmitButton>
            </div>
          </walkInForm.FormRoot>
        </walkInForm.AppForm>
      </Section>
    </article>
  )
}
