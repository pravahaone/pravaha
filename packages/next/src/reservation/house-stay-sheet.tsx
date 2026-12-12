'use client'

/**
 * One stay at its house's desk: the guest and how
 * to reach them, the party, the room and the dates on the house's clock,
 * what the stay is for, the waiver as accepted, and the money with a way
 * to take it. Check in, check out and "didn't come" post to the module's
 * endpoints and re-read the page, so the sheet is always the stay as
 * stored. What is handed over beyond what is owing is a gift, recorded as a
 * donation from the guest's account where the site keeps donations and the
 * guest has an account; otherwise the sheet takes no more than is owing.
 */
import { useState, useTransition } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { useMutation } from '@tanstack/react-query'
import { useTranslations } from 'next-intl'

import type { Outcome } from '@pravahaone/core/api'
import { zoneOptions } from '@pravahaone/core/lib'
import { useRefusalMessage } from '@pravahaone/core/react'
import { useFormattingLocale, useSiteFormatter } from '@pravahaone/next/content'
import { formatAmount, minorOf, typedOf } from '@pravahaone/payload-payment/lib'
import { PROFILE_FIELD_REFUSALS } from '@pravahaone/payload-profile/lib'
import {
  houseCheckIn,
  houseCheckOut,
  houseMissed,
  houseUndoCheckIn,
  recordHousePayment,
} from '@pravahaone/payload-reservation/api'
import type { HouseStay } from '@pravahaone/payload-reservation/lib'
import { FormStatus } from '@pravahaone/ui/components/feedback/form-status'
import { PageHeader } from '@pravahaone/ui/components/layout/page-header'
import { Section } from '@pravahaone/ui/components/layout/section'
import { Badge } from '@pravahaone/ui/components/ui/badge'
import { Button, buttonVariants } from '@pravahaone/ui/components/ui/button'

import {
  CheckInPaymentForm,
  type CheckInPayment,
} from './check-in-payment-form'

export type HouseStaySheetProps = {
  /** Where the house's day is. */
  dayHref: string
  /** Whether a gift beyond what is owing can be recorded here at all. */
  giftsRecorded: boolean
  locale: string
  stay: HouseStay
}

/**
 * One stay at its house's desk: the guest and how to reach them, the party,
 * the room and the dates on the house's clock, what the stay is for, the
 * waiver as accepted, and the money with a way to take it. Check in, check
 * out and "didn't come" post to the module's endpoints and read the page
 * again, so the sheet always shows the stay as stored.
 *
 * Money handed over beyond what is owing is recorded as a donation from the
 * guest's account where the site takes donations and the guest has an
 * account; otherwise the sheet takes no more than is owing.
 */
export function HouseStaySheet({
  dayHref,
  giftsRecorded,
  stay,
}: HouseStaySheetProps) {
  const t = useTranslations('reservation.stayCheckIn')
  const td = useTranslations('reservation.checkIn')
  const tt = useTranslations('reservation.ticket')
  const tf = useTranslations('reservation.stayForm')
  const tc = useTranslations('reservation.common')
  const format = useSiteFormatter()
  const formatAs = useFormattingLocale()
  const refusal = useRefusalMessage(PROFILE_FIELD_REFUSALS)
  const router = useRouter()
  const [pending, startTransition] = useTransition()
  const [error, setError] = useState<null | string>(null)
  const [notice, setNotice] = useState<null | string>(null)
  const [confirmMissed, setConfirmMissed] = useState(false)

  const zone = stay.house.timeZone
  const when = (iso: string) =>
    format.dateTime(
      new Date(iso),
      zoneOptions(
        {
          dateStyle: 'medium',
          timeStyle: 'short',
        },
        zone,
      ),
    )
  const day = (iso: string) =>
    format.dateTime(new Date(iso), zoneOptions({ dateStyle: 'medium' }, zone))
  const money = (amount: number) =>
    formatAmount(amount, stay.payment.currency, formatAs)
  const owing = Math.max(stay.payment.agreed - stay.payment.paid, 0)
  const open = stay.status === 'confirmed' || stay.status === 'pending'
  const takesGifts = giftsRecorded && !stay.hosted

  // One action at a time: its buttons wait for the request, then for the
  // refresh (`pending`), so a second click cannot post it twice.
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
      try {
        const outcome = await request()
        if (!outcome.ok) {
          setError(refusal(outcome.refused, td('failed')))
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

  const pay = async ({ amount, method, reference }: CheckInPayment) => {
    const minor = minorOf(amount, stay.payment.currency) ?? 0
    // The server refuses these too, but a refusal carries no amount, so the
    // page that lets the desk type one says the bound.
    if (!takesGifts && minor > owing) {
      setNotice(null)
      setError(t('noMoreThanOwing', { amount: money(owing) }))
      return false
    }
    // Taken: the field empties, as the sheet re-reads what is owing.
    return act(
      () =>
        recordHousePayment(stay.id, {
          amount: minor,
          method,
          reference: reference.trim() || undefined,
        }),
      (result) =>
        result.gift > 0
          ? t('recordedWithGift', {
              amount: money(minor - result.gift),
              gift: money(result.gift),
            })
          : t('recorded', { amount: money(minor) }),
    )
  }

  return (
    // A desk page: the site's notices, footer and toasts are hidden on it.
    <article className="flex flex-col gap-6" data-quiet-chrome>
      <PageHeader
        lede={`${stay.house.name} · ${stay.room ?? t('noRoom')}`}
        title={stay.name}
      />
      <Section as="div" flush="top">
        <Link
          className={buttonVariants({ size: 'sm', variant: 'ghost' })}
          href={dayHref}
        >
          {t('backToDay')}
        </Link>
        <div className="mt-3 flex flex-wrap gap-1">
          <Badge variant="secondary">
            {t(`statuses.${stay.status}` as never)}
          </Badge>
          {stay.freeStay ? <Badge variant="outline">{t('free')}</Badge> : null}
          {stay.hosted ? <Badge variant="outline">{td('hosted')}</Badge> : null}
        </div>
        <dl className="mt-4 grid grid-cols-[max-content_1fr] gap-x-6 gap-y-1 text-sm">
          <dt className="font-medium">{t('dates')}</dt>
          <dd>
            {day(stay.arrival)} – {day(stay.departure)}
          </dd>
          <dt className="font-medium">{t('party')}</dt>
          <dd>
            {[
              stay.name,
              ...stay.party.map((name, index) =>
                stay.accounts[index]
                  ? `${name} (${td('linkedAccount', { name: stay.accounts[index] })})`
                  : name,
              ),
            ].join(', ')}
          </dd>
          {stay.purpose ? (
            <>
              <dt className="font-medium">{t('purpose')}</dt>
              <dd>
                {stay.purpose.value === 'other' && stay.purpose.other
                  ? stay.purpose.other
                  : tf(`purposes.${stay.purpose.value}` as never)}
              </dd>
            </>
          ) : null}
          {stay.email || stay.phone ? (
            <>
              <dt className="font-medium">{t('contact')}</dt>
              <dd className="flex flex-col">
                {stay.email ? (
                  <a className="underline" href={`mailto:${stay.email}`}>
                    {stay.email}
                  </a>
                ) : null}
                {stay.phone ? (
                  <a className="underline" href={`tel:${stay.phone}`}>
                    {stay.phone}
                  </a>
                ) : null}
              </dd>
            </>
          ) : null}
          {stay.travelNotes ? (
            <>
              <dt className="font-medium">{t('travelNotes')}</dt>
              <dd className="whitespace-pre-line">{stay.travelNotes}</dd>
            </>
          ) : null}
          {stay.event ? (
            <>
              <dt className="font-medium">{t('event')}</dt>
              <dd>{stay.event.title}</dd>
            </>
          ) : null}
          {stay.waiverAsked ? (
            <>
              <dt className="font-medium">{t('waiver')}</dt>
              <dd>
                {stay.waiver
                  ? t('waiverAccepted', {
                      by: stay.waiver.by,
                      when: when(stay.waiver.at),
                    })
                  : t('waiverMissing')}
              </dd>
            </>
          ) : null}
          {stay.checkedIn ? (
            <>
              <dt className="font-medium">{t('arrived')}</dt>
              <dd>
                {t('stamped', {
                  by: stay.checkedIn.by,
                  when: when(stay.checkedIn.at),
                })}
              </dd>
            </>
          ) : null}
          {stay.checkedOut ? (
            <>
              <dt className="font-medium">{t('left')}</dt>
              <dd>
                {t('stamped', {
                  by: stay.checkedOut.by,
                  when: when(stay.checkedOut.at),
                })}
              </dd>
            </>
          ) : null}
        </dl>
      </Section>

      <FormStatus error={error} notice={notice} />

      {open ? (
        <Section as="div">
          <h2 className="mb-3 text-base font-semibold">{t('arrival')}</h2>
          {stay.status === 'pending' ? (
            <p className="text-sm">{t('confirmFirst')}</p>
          ) : stay.checkedIn ? (
            <div className="flex flex-wrap gap-2">
              <Button
                disabled={busy}
                onClick={() =>
                  void act(() => houseCheckOut(stay.id), t('checkedOut'))
                }
                size="sm"
              >
                {t('checkOut')}
              </Button>
              <Button
                disabled={busy}
                onClick={() =>
                  void act(() => houseUndoCheckIn(stay.id), t('undone'))
                }
                size="sm"
                variant="outline"
              >
                {t('undoCheckIn')}
              </Button>
            </div>
          ) : (
            <div className="flex flex-wrap gap-2">
              <Button
                disabled={busy}
                onClick={() =>
                  void act(() => houseCheckIn(stay.id), t('checkedIn'))
                }
                size="sm"
              >
                {t('checkIn')}
              </Button>
              <Button
                disabled={busy}
                onClick={() => {
                  // A stay marked missed is closed for good: the first tap
                  // asks, the second does it.
                  if (!confirmMissed) {
                    setConfirmMissed(true)
                    return
                  }
                  setConfirmMissed(false)
                  void act(() => houseMissed(stay.id), t('markedMissed'))
                }}
                size="sm"
                variant="outline"
              >
                {confirmMissed ? t('missedConfirm') : t('missed')}
              </Button>
            </div>
          )}
        </Section>
      ) : null}

      <Section as="div">
        <h2 className="mb-3 text-base font-semibold">{tt('payment')}</h2>
        {stay.payment.agreed > 0 ? (
          <dl className="grid grid-cols-[max-content_1fr] gap-x-6 gap-y-1 text-sm">
            <dt className="font-medium">{t('contribution')}</dt>
            <dd>{money(stay.payment.agreed)}</dd>
            <dt className="font-medium">{td('paid')}</dt>
            <dd>
              {money(stay.payment.paid)} ·{' '}
              {tt(`payment_${stay.payment.status}` as never)}
            </dd>
            {stay.payment.entries.length > 0 ? (
              <>
                <dt className="font-medium">{td('payments')}</dt>
                <dd>
                  <ul className="flex flex-col gap-0.5">
                    {stay.payment.entries.map((entry) => (
                      <li key={entry.id}>
                        {money(entry.amount)} ·{' '}
                        {td(`method_${entry.method}` as never)} ·{' '}
                        {when(entry.at)}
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
          <p className="text-sm">
            {stay.freeStay ? t('free') : tt('payment_none')}
          </p>
        )}
        {stay.status !== 'cancelled' &&
        stay.status !== 'no-show' &&
        stay.payment.status !== 'processing' &&
        (owing > 0 || takesGifts) ? (
          <CheckInPaymentForm
            initialAmount={
              owing > 0 ? typedOf(owing, stay.payment.currency) : ''
            }
            note={takesGifts ? t('giftNote') : t('noGiftNote')}
            onTake={pay}
            pending={busy}
          />
        ) : null}
      </Section>
    </article>
  )
}
