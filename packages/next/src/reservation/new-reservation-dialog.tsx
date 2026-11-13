'use client'

import { useState } from 'react'
import Link from 'next/link'
import { useTranslations } from 'next-intl'

import { useRefusalMessage } from '@pravahaone/core/react'
import { usePaymentInstructions } from '@pravahaone/payload-payment/client/react'
import { PROFILE_FIELD_REFUSALS } from '@pravahaone/payload-profile/lib'
import {
  requestStay,
  type StayLocation,
} from '@pravahaone/payload-reservation/api'
import { nightsBetween } from '@pravahaone/payload-reservation/lib'
import { DialogBody } from '@pravahaone/ui/components/feedback/dialog-body'
import {
  refuseForm,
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

import { DeclaredMethodField } from './how-to-pay'
import { PriceChooser, PriceSummary } from './price-chooser'
import {
  NO_STAY_DETAILS,
  stayDetailsBody,
  StayDetailsFields,
  stayDetailsProblem,
  type StayDetails,
} from './stay-details-fields'

const nowForDatetimeLocalInput = () => {
  const now = new Date()
  const tzOffsetMs = now.getTimezoneOffset() * 60000
  return new Date(now.getTime() - tzOffsetMs).toISOString().slice(0, 16)
}

/** A new stay's request as the guest fills it in. */
type StayRequest = {
  checkIn: string
  checkOut: string
  chosenAmount: null | number
  declaredMethod: string
  details: StayDetails
  gift: number
  locationId: string
  waiverAccepted: boolean
}

const NO_REQUEST: StayRequest = {
  checkIn: '',
  checkOut: '',
  chosenAmount: null,
  declaredMethod: '',
  details: NO_STAY_DETAILS,
  gift: 0,
  locationId: '',
  waiverAccepted: false,
}

export const NewReservationDialog = ({
  currency,
  disabled,
  locale,
  locations,
  ageOfMajority,
  onCreated,
}: {
  /** The plugin's currency, for a price that names none. */
  currency: string
  disabled: boolean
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

  /** The house's stay types: with one, its price is quoted; with several, each is shown, and the coordinator settles which. */
  const stayTypesAt = (locationId: string) =>
    (locations ?? []).find((location) => String(location.id) === locationId)
      ?.stayTypes ?? []

  const form = usePravahaForm({
    defaultValues: NO_REQUEST,
    onSubmit: async ({ formApi, value }) => {
      const several = stayTypesAt(value.locationId).length > 1
      try {
        const outcome = await requestStay({
          ...stayDetailsBody(value.details),
          chosenAmount: several ? null : value.chosenAmount,
          declaredMethod: (!several && value.declaredMethod) || undefined,
          endTime: new Date(value.checkOut).toISOString(),
          gift: value.gift > 0 ? value.gift : undefined,
          locationId: value.locationId,
          startTime: new Date(value.checkIn).toISOString(),
          waiverAccepted: value.waiverAccepted,
        })
        if (!outcome.ok) {
          refuseForm(
            formApi,
            refusal(outcome.refused, t('errors.submitFailed')),
          )
          return
        }
        await onCreated()
        setOpen(false)
        formApi.reset()
      } catch {
        refuseForm(formApi, t('errors.submitFailed'))
      }
    },
    validators: {
      onSubmit: ({ value }) => {
        if (!value.locationId || !value.checkIn || !value.checkOut) {
          return t('errors.locationAndDates')
        }
        if (new Date(value.checkIn).getTime() < Date.now()) {
          return t('errors.checkInPast')
        }
        if (
          new Date(value.checkOut).getTime() <=
          new Date(value.checkIn).getTime()
        ) {
          return t('errors.checkOutBeforeCheckIn')
        }
        return (
          stayDetailsProblem(value.details, {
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
  const minCheckIn = nowForDatetimeLocalInput()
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

              <StayDetailsFields
                fields="details"
                form={form}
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
                  gift={values.gift}
                  guestCount={values.details.party.length + 1}
                  idPrefix="stay"
                  nights={
                    values.checkIn && values.checkOut
                      ? nightsBetween(
                          new Date(values.checkIn).toISOString(),
                          new Date(values.checkOut).toISOString(),
                        )
                      : 1
                  }
                  onChosen={(amount) =>
                    form.setFieldValue('chosenAmount', amount)
                  }
                  onGift={(amount) => form.setFieldValue('gift', amount)}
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
