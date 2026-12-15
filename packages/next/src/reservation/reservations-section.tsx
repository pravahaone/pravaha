'use client'

import { Suspense, useState, type ComponentProps } from 'react'
import { useSearchParams } from 'next/navigation'
import { useMutation } from '@tanstack/react-query'
import { useTimeZone, useTranslations } from 'next-intl'

import {
  getCountryLabel,
  formatPhoneDisplay,
  buildDateTimeFormatOptions,
  type CountryCode,
} from '@pravahaone/core/lib'
import {
  getFormErrorMessage,
  FormRefusal,
  useRefusalMessage,
} from '@pravahaone/core/react'
import { useFormattingLocale, useSiteFormatter } from '@pravahaone/next/content'
import {
  AccountGate,
  AddressDialog,
  BothNamesDialog,
  PhoneDialog,
  useAccountUser,
} from '@pravahaone/next/profile'
import { getLocationTimezone } from '@pravahaone/payload-location/lib'
import { usePaymentInstructions } from '@pravahaone/payload-payment/client/react'
import { PROFILE_FIELD_REFUSALS } from '@pravahaone/payload-profile/lib'
import type { RESERVATIONS_SLUG } from '@pravahaone/payload-reservation'
import { cancelStay, type StayRow } from '@pravahaone/payload-reservation/api'
import {
  useLinkedStays,
  useStayLocations,
  useStays,
} from '@pravahaone/payload-reservation/client/react'
import {
  hasNamesOnFile,
  getPaymentTiming,
} from '@pravahaone/payload-reservation/lib'
import type { User } from '@pravahaone/payload-reservation/types'
import { FormStatus } from '@pravahaone/ui/components/feedback/form-status'
import { toast } from '@pravahaone/ui/components/feedback/toast-region'
import { SettingsCard } from '@pravahaone/ui/components/layout/settings-card'
import { Badge } from '@pravahaone/ui/components/ui/badge'

import { CancelConfirm } from './cancel-confirm'
import { EditReservationDialog } from './edit-reservation-dialog'
import { OfflinePayment } from './how-to-pay'
import { LinkedBookings } from './linked-bookings'
import { NewReservationDialog } from './new-reservation-dialog'
import { PayNowButton } from './pay-now-button'
import { getMoneyAction, formatPaymentLabel } from './price-chooser'

/** The statuses a guest may still cancel a stay from. */
export const CANCELLABLE_STATUSES = new Set(['confirmed', 'pending'])

/**
 * A status's message key under `reservation.stays`; a status without one is
 * shown as stored.
 */
export const STATUS_KEYS = {
  cancelled: 'status.cancelled',
  completed: 'status.completed',
  confirmed: 'status.confirmed',
  pending: 'status.pending',
} as const satisfies Record<string, string>

/** A status's badge; a status without one is outlined. */
export const STATUS_BADGE_VARIANTS: Record<
  string,
  NonNullable<ComponentProps<typeof Badge>['variant']>
> = {
  cancelled: 'destructive',
  completed: 'outline',
  confirmed: 'default',
  pending: 'secondary',
}

/**
 * The member's stays on the account page: the details a coordinator needs
 * on file (name, a primary address, a phone number, each addable in place),
 * each stay with its room, nights, party and money, the dialogs that
 * request a new one and edit one held, and cancellation within the
 * location's window. Reads through the collection API as the signed-in
 * member.
 *
 * The account shell is static, so the page never sees the query: what
 * Stripe's page returned with (`checkout`) is read here, in the browser.
 */
export const ReservationsSection = ({
  currency,
  defaultCountry,
  genders,
  locale,
  ageOfMajority,
}: {
  /**
   * The plugin's currency (`getReservationOptions(payload).currency`), for
   * money that names none.
   */
  currency: string
  defaultCountry: CountryCode
  /** The site's genders, labeled in the page's language. */
  genders: readonly { label: string; value: string }[]
  locale: string
  ageOfMajority: number
}) => (
  <AccountGate locale={locale}>
    <Suspense>
      <ReservationsContent
        currency={currency}
        defaultCountry={defaultCountry}
        genders={genders}
        locale={locale}
        ageOfMajority={ageOfMajority}
      />
    </Suspense>
  </AccountGate>
)

const ReservationsContent = ({
  currency,
  defaultCountry,
  genders,
  locale,
  ageOfMajority,
}: {
  currency: string
  defaultCountry: CountryCode
  genders: readonly { label: string; value: string }[]
  locale: string
  ageOfMajority: number
}) => {
  const searchParams = useSearchParams()
  const checkoutResult = searchParams.get('checkout') ?? undefined
  const { refresh, user } = useAccountUser()
  const t = useTranslations('reservation.stays')
  // The site's zone, from the request (`i18n/request.ts`), where a house is
  // not in hand.
  const siteZone = useTimeZone() ?? 'UTC'
  const refusal = useRefusalMessage(PROFILE_FIELD_REFUSALS)
  const tCommon = useTranslations('reservation.common')
  const tMoney = useTranslations('reservation.money')
  const format = useSiteFormatter()
  const formatAs = useFormattingLocale()

  // In the visitor's language, on the house's clock with its zone named.
  const spanLabel = (start: string, end: string, place: unknown) =>
    format.dateTimeRange(
      new Date(start),
      new Date(end),
      buildDateTimeFormatOptions(
        {
          dateStyle: 'medium',
          timeStyle: 'short',
        },
        getLocationTimezone(place) ?? siteZone,
      ),
    )

  const statusLabel = (status: string) =>
    Object.hasOwn(STATUS_KEYS, status)
      ? t(STATUS_KEYS[status as keyof typeof STATUS_KEYS])
      : status

  const locations = useStayLocations()
  const { refresh: refreshStays, stays: reservations } = useStays(user.id)
  const linked = useLinkedStays(user.id)
  const instructions = usePaymentInstructions({ locale, purpose: 'bookings' })
  // What a checkout that came back, or one that would not open, says.
  const [said, setSaid] = useState<null | string>(
    checkoutResult === 'cancelled' ? t('notices.paymentNotCompleted') : null,
  )
  const cancel = useMutation({
    mutationFn: async (reservation: StayRow) => {
      const outcome = await cancelStay(reservation.id)
      if (!outcome.ok) {
        throw new FormRefusal(
          refusal(outcome.refused, t('notices.cancelFailed')),
        )
      }
    },
    onMutate: () => setSaid(null),
    onSuccess: async () => {
      await refreshStays()
      toast(t('notices.cancelled'))
    },
  })
  const busyReservationId = cancel.isPending ? cancel.variables.id : null
  const say = (message: string) => {
    cancel.reset()
    setSaid(message)
  }

  // A stay names its guest by both names: asked for here, not at sign-up.
  const nameOnFile = hasNamesOnFile(user)
  const primaryAddress =
    (user.addresses ?? []).find((row) => row.isPrimary) ??
    (user.addresses ?? [])[0] ??
    null
  const primaryPhone =
    (user.phones ?? []).find((row) => row.isPrimary) ??
    (user.phones ?? [])[0] ??
    null
  const guestDetailsComplete =
    nameOnFile && Boolean(primaryAddress) && Boolean(primaryPhone)

  const formatAddress = (row: NonNullable<User['addresses']>[number]) => {
    const cityState = [row.locality, row.region].filter(Boolean).join(', ')
    const country = row.country || defaultCountry
    const parts = [
      row.streetAddress,
      row.extendedAddress,
      row.dependentLocality,
      cityState,
      row.postalCode,
    ]
    if (country !== defaultCountry) parts.push(getCountryLabel(country, locale))
    return parts.filter(Boolean).join(', ') || t('details.addressOnFile')
  }

  const handleProfileSaved = async (description: string) => {
    await refresh()
    toast(t('notices.profileUpdated'), { description })
  }

  return (
    <div className="flex flex-col gap-6">
      <SettingsCard
        description={t('details.description')}
        title={t('details.title')}
      >
        <div className="flex flex-col gap-3 text-sm">
          <div className="flex flex-wrap items-center gap-2">
            <span className="font-medium">{t('details.name')}</span>
            {nameOnFile ? (
              <span>{user.name}</span>
            ) : (
              <>
                <span className="text-muted-foreground">
                  {user.givenName?.trim() || user.familyName?.trim()
                    ? user.name
                    : t('details.notOnFile')}
                </span>
                <BothNamesDialog
                  onSaved={() => handleProfileSaved(t('notices.nameSaved'))}
                  user={user}
                />
              </>
            )}
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <span className="font-medium">{t('details.address')}</span>
            {primaryAddress ? (
              <span>{formatAddress(primaryAddress)}</span>
            ) : (
              <AddressDialog
                defaultCountry={defaultCountry}
                existingRows={user.addresses ?? []}
                locale={locale}
                onSaved={() =>
                  void handleProfileSaved(t('notices.addressSaved'))
                }
                userId={user.id}
              />
            )}
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <span className="font-medium">{t('details.phone')}</span>
            {primaryPhone ? (
              <span>{formatPhoneDisplay(primaryPhone.number)}</span>
            ) : (
              <PhoneDialog
                existingRows={user.phones ?? []}
                onSaved={() => void handleProfileSaved(t('notices.phoneSaved'))}
                userId={user.id}
              />
            )}
          </div>
          {!guestDetailsComplete && (
            <p className="text-sm text-muted-foreground">
              {t('details.required')}
            </p>
          )}
        </div>
      </SettingsCard>

      <SettingsCard description={t('list.description')} title={t('list.title')}>
        {reservations && reservations.length > 0 && (
          <ul className="flex flex-col gap-2">
            {reservations.map((reservation) => {
              const guestCount = reservation.guestCount
              const cancellable = CANCELLABLE_STATUSES.has(reservation.status)
              const busy = busyReservationId === reservation.id
              return (
                <li
                  className="flex flex-wrap items-center justify-between gap-3 text-sm"
                  key={reservation.id}
                >
                  <span className="flex min-w-0 flex-wrap items-center gap-2">
                    <span className="font-medium break-all">
                      {spanLabel(
                        reservation.startTime,
                        reservation.endTime,
                        reservation.location,
                      )}
                    </span>
                    <span className="break-all text-muted-foreground">
                      {(typeof reservation.location === 'object' &&
                        reservation.location?.name) ||
                        t('list.locationTbd')}
                      {typeof reservation.resource === 'object' &&
                      reservation.resource?.name
                        ? ` · ${reservation.resource.name}`
                        : ''}
                      {' · '}
                      {tCommon('guests', { count: guestCount })}
                    </span>
                  </span>
                  <span className="flex items-center gap-2">
                    <Badge
                      variant={
                        STATUS_BADGE_VARIANTS[reservation.status] ?? 'outline'
                      }
                    >
                      {statusLabel(reservation.status)}
                    </Badge>
                    {formatPaymentLabel(
                      reservation.payment,
                      tMoney,
                      formatAs,
                      currency,
                    ) ? (
                      <span className="text-sm text-muted-foreground">
                        {formatPaymentLabel(
                          reservation.payment,
                          tMoney,
                          formatAs,
                          currency,
                        )}
                      </span>
                    ) : null}
                    {getMoneyAction(
                      reservation.status,
                      reservation.payment,
                    ) && (
                      <PayNowButton
                        collection={'reservations' as typeof RESERVATIONS_SLUG}
                        id={reservation.id}
                        action={getMoneyAction(
                          reservation.status,
                          reservation.payment,
                        )!}
                        locale={locale}
                        onError={say}
                      />
                    )}
                    {cancellable && (
                      <>
                        <EditReservationDialog
                          ageOfMajority={ageOfMajority}
                          genders={genders}
                          onSaved={refreshStays}
                          reservation={reservation}
                        />
                        <CancelConfirm
                          busy={busy}
                          onConfirm={() => cancel.mutate(reservation)}
                          question={t('list.confirmCancel')}
                        />
                      </>
                    )}
                  </span>
                  {reservation.status === 'confirmed' ? (
                    <OfflinePayment
                      currency={currency}
                      id={reservation.id}
                      instructions={instructions}
                      locale={locale}
                      onChanged={refreshStays}
                      payment={reservation.payment}
                      target="reservation.stays"
                    />
                  ) : null}
                  {getPaymentTiming(reservation.payment) ? (
                    <p className="basis-full text-xs text-muted-foreground">
                      {tMoney(
                        `timing.${getPaymentTiming(reservation.payment)}`,
                      )}
                    </p>
                  ) : null}
                </li>
              )
            })}
          </ul>
        )}

        {reservations?.length === 0 && (
          <p className="text-sm text-muted-foreground">{t('list.empty')}</p>
        )}

        <FormStatus
          error={
            getFormErrorMessage(cancel.error, tCommon('unreachable')) ?? said
          }
        />

        <div>
          <NewReservationDialog
            currency={currency}
            disabled={!guestDetailsComplete}
            genders={genders}
            locale={locale}
            locations={locations}
            ageOfMajority={ageOfMajority}
            onCreated={refreshStays}
          />
        </div>
      </SettingsCard>
      <LinkedBookings bookings={linked} collection="reservations" />
    </div>
  )
}
