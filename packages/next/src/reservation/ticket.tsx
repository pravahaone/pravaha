import Link from 'next/link'
import { getTimeZone, getTranslations } from 'next-intl/server'

import {
  getFormattingLocale,
  buildDateTimeFormatOptions,
} from '@pravahaone/core/lib'
import { getSiteFormatter, RichText } from '@pravahaone/next/content'
import { getLocationTimezone } from '@pravahaone/payload-location/lib'
import { formatAmount } from '@pravahaone/payload-payment/lib'
import {
  CANCELLABLE_STATUSES,
  buildWalletBadgePath,
  type Wallet,
} from '@pravahaone/payload-reservation/lib'
import type { Registration } from '@pravahaone/payload-reservation/types'
import { PageHeader } from '@pravahaone/ui/components/layout/page-header'
import { Section } from '@pravahaone/ui/components/layout/section'
import { Badge } from '@pravahaone/ui/components/ui/badge'

import { PrintButton } from './print-button'
import { TicketCancel } from './ticket-cancel'
import { TicketPay } from './ticket-pay'

/**
 * What the ticket page is given: the registration read at depth one, and
 * what the code resolves to.
 */
export type TicketProps = {
  /**
   * Where the owner changes their guests or sessions: the account page.
   * Absent in staff's view.
   */
  changeHref?: string
  code: string
  /**
   * The site's country (`getSiteCountry`), which dates and amounts are
   * written in with the page's language.
   */
  country?: string
  /**
   * The plugin's currency (`getReservationOptions(payload).currency`), for
   * money that names none.
   */
  currency: string
  /**
   * A path without locale, or an absolute URL, of the donate page, when the
   * site has one.
   */
  donateHref?: string
  locale: string
  /** Where the event is held: its name, and the zone its times are in. */
  location?: null | { name: string; timezone?: null | string }
  /**
   * The cancel key a visitor's own mail carries, where the registration has
   * no account: what cancels it. A shared pass carries none.
   */
  cancelKey?: string
  /**
   * The link key a visitor opened the ticket with, where the registration
   * has no account: what pays it when payment is due online.
   */
  payKey?: string
  registration: Registration
  /**
   * The frozen waiver's wording in the reader's language, when the
   * registration has one.
   */
  waiver: null | { acceptedAt?: null | string; body: unknown; title: string }
  /**
   * Where the ticket is added to each wallet the site offers
   * (`buildWalletLinks`).
   */
  wallet?: Partial<Record<Wallet, string>>
}

const WALLET_LABEL = {
  apple: 'addToAppleWallet',
  google: 'addToGoogleWallet',
} as const

/**
 * The registration's ticket: the QR the desk scans,
 * the code and the desk code beneath it for typing, the particulars the
 * desk will read back, the waiver as the guest accepted it, the event's
 * own links and the site's donate link. Rendered on the server for
 * its owner and for staff; printable. A registration that holds no place
 * (waitlisted, cancelled) shows its status instead of a code that would
 * be refused at the desk.
 */
export async function Ticket({
  changeHref,
  code,
  country,
  currency,
  donateHref,
  locale,
  location,
  cancelKey,
  payKey,
  registration,
  waiver,
  wallet = {},
}: TicketProps) {
  const t = await getTranslations({ locale, namespace: 'reservation.ticket' })
  const format = await getSiteFormatter(locale, country)
  const event =
    typeof registration.event === 'object' ? registration.event : null
  // On the venue's clock, wherever the ticket is opened; the site's where
  // the venue could not be read.
  const timeZone =
    getLocationTimezone(location) ?? (await getTimeZone({ locale }))
  const member =
    typeof registration.customer === 'object' ? registration.customer : null
  const holder = member
    ? member.name || member.email
    : [registration.guest?.honorific, registration.guest?.name]
        .filter(Boolean)
        .join(' ')
  const sessions = registration.sessions ?? []
  const holds =
    registration.status === 'confirmed' || registration.status === 'attended'
  const payment = registration.payment
  // A waitlisted guest owes nothing until a place is theirs: the price is
  // not shown as due, nor at all while nothing of it was paid.
  const owesNothingYet =
    registration.status === 'waitlisted' && !(payment?.amountPaid ?? 0)
  const amount =
    payment?.amountAgreed && payment.amountAgreed > 0 && !owesNothingYet
      ? formatAmount(
          payment.amountAgreed,
          payment.currency ?? currency,
          getFormattingLocale(locale, country),
        )
      : null
  const statusKey = `status_${registration.status}` as const
  const paymentKey = `payment_${payment?.status ?? 'none'}` as const

  return (
    <article className="print:text-black">
      <PageHeader lede={event?.title} title={t('title')} />

      <Section as="div" flush="top">
        <dl className="grid grid-cols-[max-content_1fr] gap-x-6 gap-y-2 text-sm">
          <dt className="font-medium">{t('status')}</dt>
          <dd>
            <Badge variant={holds ? 'default' : 'secondary'}>
              {t(statusKey)}
            </Badge>
          </dd>
          {location ? (
            <>
              <dt className="font-medium">{t('where')}</dt>
              <dd>{location.name}</dd>
            </>
          ) : null}
          <dt className="font-medium">
            {sessions.length > 1 ? t('sessions') : t('when')}
          </dt>
          <dd>
            <ul className="flex flex-col gap-1">
              {sessions.map((session) => (
                <li key={session.session}>
                  {session.label ? `${session.label}: ` : ''}
                  {format.dateTime(
                    new Date(session.startTime),
                    buildDateTimeFormatOptions(
                      {
                        dateStyle: 'full',
                        timeStyle: 'short',
                      },
                      timeZone,
                    ),
                  )}
                </li>
              ))}
            </ul>
          </dd>
          <dt className="font-medium">{t('attending')}</dt>
          <dd>
            <ul className="flex flex-col gap-1">
              <li>{holder}</li>
              {(registration.party ?? []).map((row) => (
                <li key={row.id ?? row.name}>{row.name}</li>
              ))}
            </ul>
          </dd>
          {amount ? (
            <>
              <dt className="font-medium">{t('payment')}</dt>
              <dd>
                {amount} · {t(paymentKey)}
              </dd>
            </>
          ) : null}
        </dl>
        {payKey &&
        registration.status === 'confirmed' &&
        payment?.settlement === 'now' &&
        payment.status === 'due' ? (
          <div className="mt-4">
            <TicketPay id={registration.id} linkKey={payKey} locale={locale} />
          </div>
        ) : null}
        {cancelKey && CANCELLABLE_STATUSES.includes(registration.status) ? (
          <div className="mt-4">
            <TicketCancel cancelKey={cancelKey} id={registration.id} />
          </div>
        ) : null}
      </Section>

      {holds ? (
        <Section as="div">
          <div className="flex flex-col items-center gap-3 text-center">
            {/* The same PNG the messages carry, from the module's endpoint. */}
            {/* eslint-disable-next-line @next/next/no-img-element -- drawn by the endpoint per ticket; nothing for next/image to resize */}
            <img
              alt={`${t('code')}: ${code}`}
              className="size-60 rounded-md border"
              height={240}
              src={`/api/registrations/ticket/${code}/qr`}
              width={240}
            />
            <p className="font-mono text-sm">{code}</p>
            {registration.checkInCode ? (
              <p className="text-sm">
                <span className="font-medium">{t('checkInCode')}:</span>{' '}
                <span className="font-mono text-lg tracking-widest">
                  {registration.checkInCode}
                </span>
              </p>
            ) : null}
            <p className="max-w-measure text-sm text-muted-foreground">
              {t('show')}
            </p>
            {Object.keys(wallet).length > 0 ? (
              <div className="flex flex-col items-center gap-2 print:hidden">
                {/* Each wallet's own badge, as its maker draws it, in the
                    reader's language. */}
                <div className="flex flex-wrap items-center justify-center gap-3">
                  {(Object.keys(WALLET_LABEL) as Wallet[]).map((which) =>
                    wallet[which] ? (
                      <a href={wallet[which]} key={which}>
                        {/* eslint-disable-next-line @next/next/no-img-element -- the wallet maker's SVG badge, drawn as it is */}
                        <img
                          alt={t(WALLET_LABEL[which])}
                          className="h-12 w-auto"
                          height={48}
                          src={buildWalletBadgePath(which, locale, 'svg')}
                        />
                      </a>
                    ) : null,
                  )}
                </div>
                <p className="max-w-measure text-xs text-muted-foreground">
                  {t('walletElsewhere')}
                </p>
              </div>
            ) : null}
            <div className="flex flex-wrap items-center justify-center gap-3 print:hidden">
              <PrintButton label={t('print')} />
              {changeHref ? (
                <Link className="text-sm underline" href={changeHref}>
                  {t('change')}
                </Link>
              ) : null}
            </div>
          </div>
        </Section>
      ) : (
        <Section as="div">
          <p className="text-sm text-muted-foreground">
            {registration.status === 'cancelled'
              ? t('cancelled')
              : t('notHeld')}
          </p>
        </Section>
      )}

      {event?.links && event.links.length > 0 ? (
        <Section as="div">
          <h2 className="text-sm font-medium">{t('links')}</h2>
          <ul className="mt-2 flex flex-col gap-1 text-sm">
            {event.links.map((link) => (
              <li key={link.id ?? link.url}>
                <a className="underline" href={link.url}>
                  {link.label}
                </a>
              </li>
            ))}
            {donateHref ? (
              <li>
                <a className="underline" href={donateHref}>
                  {t('donate')}
                </a>
              </li>
            ) : null}
          </ul>
        </Section>
      ) : donateHref ? (
        <Section as="div">
          <a className="text-sm underline" href={donateHref}>
            {t('donate')}
          </a>
        </Section>
      ) : null}

      {waiver ? (
        <Section as="div">
          <h2 className="text-sm font-medium" id="waiver">
            {t('waiver')}
          </h2>
          <p className="mt-1 text-sm text-muted-foreground">
            {waiver.title}
            {waiver.acceptedAt
              ? ` · ${t('acceptedOn', { date: format.dateTime(new Date(waiver.acceptedAt), buildDateTimeFormatOptions({ dateStyle: 'long' }, timeZone)) })}`
              : ''}
          </p>
          {waiver.body ? (
            <RichText
              className="mt-3"
              data={waiver.body as never}
              enableGutter={false}
            />
          ) : null}
        </Section>
      ) : null}
    </article>
  )
}
