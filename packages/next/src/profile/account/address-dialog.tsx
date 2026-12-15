'use client'

import { useState } from 'react'
import { useMutation } from '@tanstack/react-query'
import { useTranslations } from 'next-intl'

import type { CountryCode } from '@pravahaone/core/lib'
import {
  formError,
  FormRefusal,
  useRefusalMessage,
  type AddressInput,
} from '@pravahaone/core/react'
import { useSiteFormatter } from '@pravahaone/next/content'
import { saveAccount } from '@pravahaone/payload-profile/api'
import {
  MAX_ADDRESSES,
  PROFILE_FIELD_REFUSALS,
} from '@pravahaone/payload-profile/lib'
import type { User } from '@pravahaone/payload-profile/types'
import { DialogBody } from '@pravahaone/ui/components/feedback/dialog-body'
import { FormStatus } from '@pravahaone/ui/components/feedback/form-status'
import { Button } from '@pravahaone/ui/components/ui/button'
import {
  Dialog,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from '@pravahaone/ui/components/ui/dialog'
import { Input } from '@pravahaone/ui/components/ui/input'
import { Label } from '@pravahaone/ui/components/ui/label'

import { useAddressCheck } from './address-check'
import {
  emptyPostalAddress,
  PostalAddressFields,
  postalAddressForEdit,
  postalAddressForSave,
  postalAddressLine,
  postalAddressProblems,
  problemsAfterEdit,
  type PostalAddressProblems,
  type PostalAddressValue,
} from './postal-address-fields'

type AddressRow = NonNullable<User['addresses']>[number]

/**
 * Adds an address to `AddressSection`'s rows, or edits one, through the
 * whole-array `PATCH /api/users/:id` the row actions use. `existingRows`
 * is read at submit time, so it is whatever the section holds then.
 *
 * Without `editing` it adds, behind its own trigger, and refuses to open
 * at the cap rather than failing on submit; the submit's own check covers
 * the one race the trigger cannot see (another tab adding a row). A row
 * may carry a `label` ("Home"), which the account's list and the store's
 * checkout show it by; a new row sends its country explicitly (a
 * whole-array PATCH applies no field default), and is primary when it is
 * the first.
 *
 * With `editing` it is mounted once per section and opened by the row's
 * menu item setting the index, never by a trigger inside the menu, whose
 * focus and close timing with a nested dialog are untested. It spreads the
 * row and overwrites only the fields it shows, so `id`, `isPrimary`, the
 * map ids and the staff-only validation stamp survive. It
 * re-seeds when a different row starts being edited, during render rather
 * than by a `key`, so it keeps the row while it animates closed.
 *
 * The site's address check is a silent step before either save: Google
 * Address Validation, or the site's own under `AddressCheckProvider`. An
 * address the check confirms, or a site without one, saves at once; one
 * it flags pauses on a `confirm` step showing what was entered beside the
 * check's suggestion, and the person chooses. Never a hard block: a real
 * address (new construction, a rural route) can fail validation. The
 * fields are `PostalAddressFields`, shared with the store's checkout, held
 * to `postalAddressProblems` before the check is asked.
 */
export const AddressDialog = ({
  defaultCountry,
  disabled = false,
  editing,
  existingRows,
  locale,
  onSaved,
  triggerId,
  userId,
}: {
  /** The site's configured default country; see `AddressSection`. */
  defaultCountry: CountryCode
  /** Holds the add trigger off, as while the section saves a row action. */
  disabled?: boolean
  /** The row being edited (`null` while closed) and how the caller closes it; absent, the dialog adds. */
  editing?: { index: null | number; onOpenChange: (open: boolean) => void }
  existingRows: AddressRow[]
  locale: string
  onSaved: (next: AddressRow[]) => void
  /** The add button's element id, for a checklist step that goes to it. */
  triggerId?: string
  userId: User['id']
}) => {
  const t = useTranslations('profile.addresses')
  const refusal = useRefusalMessage(PROFILE_FIELD_REFUSALS)
  const tDialog = useTranslations('profile.dialog')
  const format = useSiteFormatter()
  const checkAddress = useAddressCheck()
  const atCap = !editing && existingRows.length >= MAX_ADDRESSES

  const [adding, setAdding] = useState(false)
  const [address, setAddress] = useState<PostalAddressValue>(() =>
    emptyPostalAddress(defaultCountry),
  )
  const [problems, setProblems] = useState<PostalAddressProblems>({})
  const [label, setLabel] = useState('')

  // The confirm step: `form` for the whole happy path, `confirm` only for
  // an address the check flagged.
  const [step, setStep] = useState<'confirm' | 'form'>('form')
  const [suggested, setSuggested] = useState<AddressInput | null>(null)
  const [unconfirmedTypes, setUnconfirmedTypes] = useState<string[]>([])

  const index = editing?.index ?? null
  const row = index === null ? null : existingRows[index]
  const open = editing ? index !== null : adding

  const seed = (value: PostalAddressValue, named = '') => {
    setAddress(value)
    setLabel(named)
    setProblems({})
    setStep('form')
    setSuggested(null)
    setUnconfirmedTypes([])
  }

  const [seededFor, setSeededFor] = useState<null | number>(null)
  if (editing && seededFor !== index) {
    setSeededFor(index)
    if (row) {
      seed(
        postalAddressForEdit({
          city: row.city ?? '',
          country: row.country ?? defaultCountry,
          dependentLocality: row.dependentLocality ?? '',
          extendedAddress: row.extendedAddress ?? '',
          postalCode: row.postalCode ?? '',
          state: row.state ?? '',
          streetAddress: row.streetAddress ?? '',
        }),
        row.label ?? '',
      )
    }
  }

  const save = useMutation({
    mutationFn: async (fields: AddressInput) => {
      if (atCap) throw new FormRefusal(t('limit', { max: MAX_ADDRESSES }))
      if (editing && !row) return null
      const shown = {
        // Omitted, not sent as '', when blank, which clears it on an edit.
        label: label.trim() || undefined,
        streetAddress: fields.streetAddress,
        // Omitted, not sent as '', when blank.
        extendedAddress: fields.extendedAddress || undefined,
        // Omitted, not sent as '', when blank.
        dependentLocality: fields.dependentLocality || undefined,
        city: fields.city,
        state: fields.state,
        postalCode: fields.postalCode,
        country: fields.country as CountryCode,
      }
      const next = row
        ? existingRows.map((existing, at) =>
            at === index ? { ...existing, ...shown } : existing,
          )
        : [...existingRows, { ...shown, isPrimary: existingRows.length === 0 }]
      const outcome = await saveAccount(userId, { addresses: next })
      if (!outcome.ok) {
        throw new FormRefusal(refusal(outcome.refused, t('form.failed')))
      }
      return next
    },
    onSuccess: (next) => {
      if (!next) return
      // Optimistic: the section's handler reads the account again, which
      // corrects this if the server ever disagrees.
      onSaved(next)
      close()
    },
  })

  // The check is asked before the save; an address it flags pauses on the
  // confirm step, and any other answer saves at once.
  const check = useMutation({
    mutationFn: async () => {
      if (atCap) throw new FormRefusal(t('limit', { max: MAX_ADDRESSES }))
      const found = postalAddressProblems(address)
      setProblems(found)
      if (Object.keys(found).length > 0) return null
      const entered: AddressInput = postalAddressForSave(address)
      return { entered, result: await checkAddress(entered) }
    },
    onSuccess: (checked) => {
      if (!checked) return
      if (checked.result.status === 'needs-confirmation') {
        setSuggested(checked.result.suggested)
        setUnconfirmedTypes(checked.result.unconfirmedComponentTypes)
        setStep('confirm')
        return
      }
      save.mutate(checked.entered)
    },
  })

  const close = () => {
    save.reset()
    check.reset()
    if (editing) {
      editing.onOpenChange(false)
      return
    }
    setAdding(false)
    seed(emptyPostalAddress(defaultCountry))
  }

  // What the confirm step shows of an address: the row list's line.
  const formatForDisplay = (fields: AddressInput) =>
    postalAddressLine(fields, { defaultCountry, locale }) || t('fallback')

  const handleSubmit = (event: React.SubmitEvent<HTMLFormElement>) => {
    event.preventDefault()
    save.reset()
    check.mutate()
  }

  const entered: AddressInput = postalAddressForSave(address)
  const suggestedDiffers =
    suggested !== null &&
    (suggested.streetAddress !== entered.streetAddress ||
      (suggested.extendedAddress || '') !== (entered.extendedAddress || '') ||
      (suggested.dependentLocality || '') !==
        (entered.dependentLocality || '') ||
      suggested.city !== entered.city ||
      suggested.state !== entered.state ||
      suggested.postalCode !== entered.postalCode ||
      suggested.country !== entered.country)

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        if (next) setAdding(true)
        else close()
      }}
    >
      {editing ? null : (
        <DialogTrigger
          render={
            <Button
              disabled={disabled || atCap}
              id={triggerId}
              type="button"
              variant="outline"
            />
          }
        >
          {t('add.title')}
        </DialogTrigger>
      )}
      <DialogBody closeLabel={tDialog('close')} className="sm:max-w-md">
        <form onSubmit={handleSubmit}>
          <DialogHeader>
            <DialogTitle>
              {editing ? t('editDialog.title') : t('add.title')}
            </DialogTitle>
            <DialogDescription>
              {step === 'confirm'
                ? t('confirm.description')
                : editing
                  ? t('editDialog.description')
                  : atCap
                    ? t('limit', { max: MAX_ADDRESSES })
                    : existingRows.length === 0
                      ? t('add.first')
                      : t('add.another')}
            </DialogDescription>
          </DialogHeader>

          {step === 'form' ? (
            <>
              <div className="flex flex-col gap-1.5 pt-4">
                <Label
                  htmlFor={editing ? 'edit-address-label' : 'add-address-label'}
                >
                  {t('fields.optional', { label: t('fields.label') })}
                </Label>
                <Input
                  id={editing ? 'edit-address-label' : 'add-address-label'}
                  onChange={(event) => setLabel(event.target.value)}
                  placeholder={t('fields.labelPlaceholder')}
                  value={label}
                />
              </div>
              <PostalAddressFields
                idPrefix={editing ? 'edit-address' : 'add-address'}
                locale={locale}
                onChange={(next) => {
                  setProblems((current) =>
                    problemsAfterEdit(current, address, next),
                  )
                  setAddress(next)
                }}
                problems={problems}
                value={address}
              />
            </>
          ) : (
            <div className="flex flex-col gap-3 py-4 text-sm">
              <p className="text-muted-foreground">
                {unconfirmedTypes.length > 0
                  ? t('confirm.unconfirmed', {
                      // The check's names for the parts it could not
                      // confirm (Google's component types), listed the way
                      // the visitor's language separates a list.
                      types: format.list(unconfirmedTypes, {
                        style: 'short',
                        type: 'unit',
                      }),
                    })
                  : t('confirm.unconfirmedGeneric')}
              </p>
              <div className="rounded-md border p-3">
                <p className="text-xs text-muted-foreground">
                  {t('confirm.entered')}
                </p>
                <p>{formatForDisplay(entered)}</p>
              </div>
              {suggestedDiffers && suggested && (
                <div className="rounded-md border p-3">
                  <p className="text-xs text-muted-foreground">
                    {t('confirm.suggested')}
                  </p>
                  <p>{formatForDisplay(suggested)}</p>
                </div>
              )}
            </div>
          )}

          <FormStatus
            error={formError(save.error ?? check.error, t('unreachable'))}
          />

          <DialogFooter>
            {step === 'confirm' ? (
              <>
                <Button
                  disabled={save.isPending}
                  type="button"
                  variant="outline"
                  onClick={() => setStep('form')}
                >
                  {t('confirm.back')}
                </Button>
                <Button
                  disabled={save.isPending}
                  type="button"
                  variant="outline"
                  onClick={() => save.mutate(entered)}
                >
                  {t('confirm.useEntered')}
                </Button>
                {suggestedDiffers && suggested && (
                  <Button
                    disabled={save.isPending}
                    type="button"
                    onClick={() => save.mutate(suggested)}
                  >
                    {t('confirm.useSuggested')}
                  </Button>
                )}
              </>
            ) : (
              <Button
                disabled={save.isPending || atCap || check.isPending}
                type="submit"
              >
                {check.isPending
                  ? t('form.checking')
                  : save.isPending
                    ? t('form.saving')
                    : editing
                      ? t('editDialog.submit')
                      : t('add.submit')}
              </Button>
            )}
          </DialogFooter>
        </form>
      </DialogBody>
    </Dialog>
  )
}
