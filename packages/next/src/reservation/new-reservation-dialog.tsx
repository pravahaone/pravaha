'use client'

import { useState } from 'react'
import Link from 'next/link'
import { useTimeZone, useTranslations } from 'next-intl'

import { useRefusalMessage } from '@pravahaone/core/react'
import { useAccountUser } from '@pravahaone/next/profile'
import { usePaymentInstructions } from '@pravahaone/payload-payment/client/react'
import { PROFILE_FIELD_REFUSALS } from '@pravahaone/payload-profile/lib'
import {
  requestStay,
  type StayLocation,
} from '@pravahaone/payload-reservation/api'
import { countNights } from '@pravahaone/payload-reservation/lib'
import { DialogBody } from '@pravahaone/ui/components/feedback/dialog-body'
import {
  showFormError,
  useFormValues,
  usePravahaForm,
} from '@pravahaone/ui/components/form/form'
import { Button } from '@pravahaone/ui/components/ui/button'
import {
  Dialog,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from '@pravahaone/ui/components/ui/dialog'

import {
  formatNowInTimezone,
  parseDateTimeLocalInTimezone,
} from './datetime-local'
import { DeclaredMethodField } from './how-to-pay'
import { PriceChooser, PriceSummary } from './price-chooser'
import {
  NO_STAY_DETAILS,
  buildStayDetailsBody,
  StayDetailsFields,
  getStayDetailsProblem,
  type StayDetails,
} from './stay-details-fields'

/** A new stay's request as the guest fills it in. */
type StayRequest = {
  checkIn: string
  checkOut: string
  chosenAmount: null | number
  declaredMethod: string
  details: StayDetails
  donation: number
  locationId: string
  waiverAccepted: boolean
}

const NO_REQUEST: StayRequest = {
  checkIn: '',
  checkOut: '',
  chosenAmount: null,
  declaredMethod: '',
  details: NO_STAY_DETAILS,
  donation: 0,
  locationId: '',
  waiverAccepted: false,
}

/**
 * The stay request form: a location, check-in and check-out, the
 * accompanying party, the purpose, a reference person, travel notes, and
 * the waiver. Posts to the module's request endpoint, which answers with
 * the pending reservation or the reason it could not be made.
 */
export const NewReservationDialog = ({
  currency,
  disabled,
  genders,
  locale,
  locations,
  ageOfMajority,
  onCreated,
}: {
  /** The plugin's currency, for a price that names none. */
  currency: string
  disabled: boolean
  /** The site's genders, labeled in the page's language. */
  genders: readonly { label: string; value: string }[]
  locale: string
  locations: StayLocation[] | null
  ageOfMajority: number
  onCreated: () => void | Promise<void>
}) => {
  const t = useTranslations('reservation.newStay')
  const refusal = useRefusalMessage(PROFILE_FIELD_REFUSALS)
  const tForm = useTranslations('reservation.stayForm')
  const tParty = useTranslations('reservation.party')
  const tCommon = useTranslations('reservation.common')
  const tDialog = useTranslations('reservation.dialog')
  const [open, setOpen] = useState(false)
  const instructions = usePaymentInstructions({ locale, purpose: 'bookings' })

  /**
   * Returns the house's stay types: with one, its price is quoted; with
   * several, each is shown, and the coordinator settles which.
   */
  const stayTypesAt = (locationId: string) =>
    (locations ?? []).find((location) => String(location.id) === locationId)
      ?.stayTypes ?? []
  // The dates a guest types are on the house's clock, wherever they are;
  // the browser's only until a house is chosen.
  const browserZone = useTimeZone() ?? 'UTC'
  const zoneAt = (locationId: string) =>
    (locations ?? []).find((location) => String(location.id) === locationId)
      ?.timezone ?? browserZone

  const { user } = useAccountUser()
  const form = usePravahaForm({
    // The guest's own gender starts as their profile gives it.
    defaultValues: {
      ...NO_REQUEST,
      details: { ...NO_STAY_DETAILS, gender: user.gender ?? '' },
    },
    onSubmit: async ({ formApi, value }) => {
      const several = stayTypesAt(value.locationId).length > 1
      try {
        const outcome = await requestStay({
          ...buildStayDetailsBody(value.details),
          chosenAmount: several ? null : value.chosenAmount,
          declaredMethod: (!several && value.declaredMethod) || undefined,
          endTime: parseDateTimeLocalInTimezone(
            value.checkOut,
            zoneAt(value.locationId),
          ),
          donation: value.donation > 0 ? value.donation : undefined,
          locationId: value.locationId,
          startTime: parseDateTimeLocalInTimezone(
            value.checkIn,
            zoneAt(value.locationId),
          ),
          waiverAccepted: value.waiverAccepted,
        })
        if (!outcome.ok) {
          showFormError(
            formApi,
            refusal(outcome.refused, t('errors.submitFailed')),
          )
          return
        }
        await onCreated()
        setOpen(false)
        formApi.reset()
      } catch {
        showFormError(formApi, t('errors.submitFailed'))
      }
    },
    validators: {
      onSubmit: ({ value }) => {
        if (!value.locationId || !value.checkIn || !value.checkOut) {
          return t('errors.locationAndDates')
        }
        const zone = zoneAt(value.locationId)
        if (
          Date.parse(parseDateTimeLocalInTimezone(value.checkIn, zone)) <
          Date.now()
        ) {
          return t('errors.checkInPast')
        }
        if (value.checkOut <= value.checkIn) {
          return t('errors.checkOutBeforeCheckIn')
        }
        return (
          getStayDetailsProblem(value.details, {
            incomplete: tParty('incomplete'),
            purpose: tForm('errors.purpose'),
            purposeOther: tForm('errors.purposeOther'),
          }) ??
          (value.waiverAccepted || !stayTypesAt(value.locationId)[0]?.asksWaiver
            ? undefined
            : {
                fields: { waiverAccepted: t('errors.waiver') },
                form: t('errors.waiver'),
              })
        )
      },
    },
  })

  const values = useFormValues(form)
  const stayTypes = stayTypesAt(values.locationId)
  // The request accepts its house's first type's waiver, where it asks
  // one, as it takes that type until its coordinator settles which.
  const asksWaiver = Boolean(stayTypes[0]?.asksWaiver)
  const waiverSlug = stayTypes[0]?.waiverSlug
  const several = stayTypes.length > 1
  const pricing = stayTypes.length === 1 ? stayTypes[0]!.pricing : null
  const zone = zoneAt(values.locationId)
  const house = (locations ?? []).find(
    (location) => String(location.id) === values.locationId,
  )
  const minCheckIn = formatNowInTimezone(zone)
  const noLocationsOpen = locations?.length === 0

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        setOpen(next)
        if (!next) form.reset()
      }}
    >
      <DialogTrigger render={<Button disabled={disabled} type="button" />}>
        {t('trigger')}
      </DialogTrigger>
      <DialogBody
        closeLabel={tDialog('close')}
        className="max-h-[85vh] overflow-y-auto sm:max-w-lg"
      >
        {noLocationsOpen ? (
          <DialogHeader>
            <DialogTitle>{t('trigger')}</DialogTitle>
            <DialogDescription>{t('noLocations')}</DialogDescription>
          </DialogHeader>
        ) : (
          <form.AppForm>
            <form.FormRoot className="flex flex-col gap-4">
              <DialogHeader>
                <DialogTitle>{t('title')}</DialogTitle>
                <DialogDescription>{t('description')}</DialogDescription>
              </DialogHeader>

              <form.AppField name="locationId">
                {(field) => (
                  <field.SelectField
                    id="reservation-location"
                    label={t('location')}
                    // Another house asks its own waiver.
                    onValueChange={() =>
                      form.setFieldValue('waiverAccepted', false)
                    }
                    options={(locations ?? []).map((location) => ({
                      label: location.name,
                      value: String(location.id),
                    }))}
                    placeholder={t('chooseLocation')}
                  />
                )}
              </form.AppField>

              <div className="flex gap-4">
                <form.AppField name="checkIn">
                  {(field) => (
                    <field.TextField
                      id="reservation-checkin"
                      label={t('checkIn')}
                      min={minCheckIn}
                      type="datetime-local"
                    />
                  )}
                </form.AppField>
                <form.AppField name="checkOut">
                  {(field) => (
                    <field.TextField
                      id="reservation-checkout"
                      label={t('checkOut')}
                      min={values.checkIn || minCheckIn}
                      type="datetime-local"
                    />
                  )}
                </form.AppField>
              </div>

              {house ? (
                <p className="text-xs text-muted-foreground">
                  {t('houseClock', { location: house.name, zone })}
                </p>
              ) : null}

              <StayDetailsFields
                fields="details"
                form={form}
                genders={genders}
                idPrefix="reservation"
                ageOfMajority={ageOfMajority}
                partyHint
                referenceHint={t('referenceHint')}
              />

              {several ? (
                <div className="flex flex-col gap-1 text-sm">
                  <span className="font-medium">{t('stayTypes')}</span>
                  <ul className="flex flex-col gap-1">
                    {stayTypes.map((type) => (
                      <li key={type.id}>
                        <span className="font-medium">{type.name}</span>
                        {': '}
                        <PriceSummary
                          currency={currency}
                          pricing={type.pricing}
                        />
                      </li>
                    ))}
                  </ul>
                  <p className="text-muted-foreground">{t('typeSettled')}</p>
                </div>
              ) : values.locationId ? (
                <PriceChooser
                  chosen={values.chosenAmount}
                  currency={currency}
                  donation={values.donation}
                  guestCount={values.details.party.length + 1}
                  idPrefix="stay"
                  nights={
                    values.checkIn && values.checkOut
                      ? countNights(
                          parseDateTimeLocalInTimezone(values.checkIn, zone),
                          parseDateTimeLocalInTimezone(values.checkOut, zone),
                          zone,
                        )
                      : 1
                  }
                  onChosen={(amount) =>
                    form.setFieldValue('chosenAmount', amount)
                  }
                  onDonation={(amount) =>
                    form.setFieldValue('donation', amount)
                  }
                  pricing={pricing}
                  subject="stay"
                />
              ) : null}

              {several ? null : (
                <DeclaredMethodField
                  id="stay-pay-by"
                  instructions={instructions}
                  onChange={(method) =>
                    form.setFieldValue('declaredMethod', method)
                  }
                  pricing={pricing}
                  value={values.declaredMethod}
                />
              )}

              {asksWaiver ? (
                <form.AppField name="waiverAccepted">
                  {(field) => (
                    <field.CheckboxField>
                      {t.rich('waiver', {
                        link: (chunks) =>
                          waiverSlug ? (
                            <Link
                              className="underline"
                              href={`/${locale}/legal/${waiverSlug}`}
                              target="_blank"
                            >
                              {chunks}
                            </Link>
                          ) : (
                            chunks
                          ),
                      })}
                    </field.CheckboxField>
                  )}
                </form.AppField>
              ) : null}

              <form.FormMessage />

              <DialogFooter>
                <form.SubmitButton pendingLabel={tCommon('submitting')}>
                  {t('submit')}
                </form.SubmitButton>
              </DialogFooter>
            </form.FormRoot>
          </form.AppForm>
        )}
      </DialogBody>
    </Dialog>
  )
}
