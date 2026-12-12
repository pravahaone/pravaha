'use client'

import { useState } from 'react'
import { useTranslations } from 'next-intl'

import { idOf } from '@pravahaone/core/lib'
import { useRefusalMessage } from '@pravahaone/core/react'
import { PROFILE_FIELD_REFUSALS } from '@pravahaone/payload-profile/lib'
import {
  changeStay,
  type PartyMember,
} from '@pravahaone/payload-reservation/api'
import { DialogBody } from '@pravahaone/ui/components/feedback/dialog-body'
import { refuseForm, usePravahaForm } from '@pravahaone/ui/components/form/form'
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
  stayDetailsBody,
  StayDetailsFields,
  stayDetailsProblem,
  type StayDetails,
} from './stay-details-fields'

export type EditableReservation = {
  id: number | string
  party?: PartyMember[] | null
  gender?: null | string
  purpose?: null | string
  purposeOther?: null | string
  reference?: null | string
  travelNotes?: null | string
}

/** The details as the reservation holds them, for the form to start from. */
const detailsOf = (reservation: EditableReservation): StayDetails => ({
  gender: reservation.gender ?? '',
  party: (reservation.party ?? []).map((member) => ({
    account: idOf(member.account) ?? null,
    ageGroup: member.ageGroup ?? '',
    gender: member.gender ?? '',
    id: member.id ?? null,
    name: member.name ?? '',
  })),
  purpose: reservation.purpose ?? '',
  purposeOther: reservation.purposeOther ?? '',
  reference: reservation.reference ?? '',
  travelNotes: reservation.travelNotes ?? '',
})

export const EditReservationDialog = ({
  ageOfMajority,
  genders,
  onSaved,
  reservation,
}: {
  ageOfMajority: number
  /** The site's genders, labeled in the page's language. */
  genders: readonly { label: string; value: string }[]
  onSaved: () => Promise<void> | void
  reservation: EditableReservation
}) => {
  const t = useTranslations('reservation.editStay')
  const refusal = useRefusalMessage(PROFILE_FIELD_REFUSALS)
  const tForm = useTranslations('reservation.stayForm')
  const tParty = useTranslations('reservation.party')
  const tCommon = useTranslations('reservation.common')
  const tDialog = useTranslations('reservation.dialog')
  const [open, setOpen] = useState(false)

  const form = usePravahaForm({
    defaultValues: { details: detailsOf(reservation) },
    onSubmit: async ({ formApi, value }) => {
      try {
        const outcome = await changeStay(
          reservation.id,
          stayDetailsBody(value.details),
        )
        if (!outcome.ok) {
          refuseForm(formApi, refusal(outcome.refused, t('saveFailed')))
          return
        }
        await onSaved()
        setOpen(false)
      } catch {
        refuseForm(formApi, tCommon('unreachable'))
      }
    },
    validators: {
      onSubmit: ({ value }) =>
        stayDetailsProblem(value.details, {
          incomplete: tParty('incomplete'),
          purpose: tForm('errors.purpose'),
          purposeOther: tForm('errors.purposeOther'),
        }),
    },
  })

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        setOpen(next)
        // Each opening starts from the reservation as it is now.
        if (next) form.reset({ details: detailsOf(reservation) })
      }}
    >
      <DialogTrigger
        render={<Button size="sm" type="button" variant="outline" />}
      >
        {t('trigger')}
      </DialogTrigger>
      <DialogBody
        closeLabel={tDialog('close')}
        className="max-h-[85vh] overflow-y-auto sm:max-w-lg"
      >
        <form.AppForm>
          <form.FormRoot className="flex flex-col gap-4">
            <DialogHeader>
              <DialogTitle>{t('title')}</DialogTitle>
              <DialogDescription>{t('description')}</DialogDescription>
            </DialogHeader>

            <StayDetailsFields
              fields="details"
              form={form}
              genders={genders}
              idPrefix="edit-reservation"
              ageOfMajority={ageOfMajority}
            />

            <p className="text-sm text-muted-foreground">{t('changeDates')}</p>

            <form.FormMessage />

            <DialogFooter>
              <form.SubmitButton pendingLabel={tCommon('saving')}>
                {tCommon('saveChanges')}
              </form.SubmitButton>
            </DialogFooter>
          </form.FormRoot>
        </form.AppForm>
      </DialogBody>
    </Dialog>
  )
}
