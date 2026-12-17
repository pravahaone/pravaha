'use client'

import { useState } from 'react'
import { useMutation } from '@tanstack/react-query'
import { useTranslations } from 'next-intl'

import {
  getFormErrorMessage,
  FormRefusal,
  useRefusalMessage,
} from '@pravahaone/core/react'
import { saveAccount } from '@pravahaone/payload-profile/api'
import {
  MAX_PHONE_NUMBERS,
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

type PhoneRow = NonNullable<User['phones']>[number]

/**
 * The dialog that adds a phone number to `PhoneSection`'s list or edits
 * one, through the whole-array `PATCH` the row actions use.
 *
 * Without `editing` it adds, behind its own trigger, and refuses to open at
 * the cap; the submit checks the cap again. A new number carries no `label`
 * and no `isPrimary`: primary needs a verified number, and the first one
 * verified becomes primary on its own. With `editing` it is mounted once
 * per section and opened by the row's menu item; it keeps `id`,
 * `isPrimary` and `label`.
 *
 * The phone field validates the number on the server and stores it as
 * E.164; the dialog shows what the server says, and passes on the server's
 * rows, which the section's Verify action needs.
 */
export const PhoneDialog = ({
  disabled = false,
  editing,
  existingRows,
  onSaved,
  userId,
}: {
  /**
   * Whether the add trigger is held off, as while the section saves a row
   * action.
   */
  disabled?: boolean
  /**
   * The row being edited (`null` while closed) and how the caller closes it;
   * absent, the dialog adds.
   */
  editing?: { index: null | number; onOpenChange: (open: boolean) => void }
  existingRows: PhoneRow[]
  onSaved: (next: PhoneRow[]) => void
  userId: User['id']
}) => {
  const t = useTranslations('profile.phones')
  const refusal = useRefusalMessage(PROFILE_FIELD_REFUSALS)
  const tDialog = useTranslations('profile.dialog')
  const mode = editing ? 'edit' : 'add'
  const atCap = !editing && existingRows.length >= MAX_PHONE_NUMBERS

  const [adding, setAdding] = useState(false)
  const [number, setNumber] = useState('')

  const index = editing?.index ?? null
  const row = index === null ? null : existingRows[index]
  const open = editing ? index !== null : adding

  const [seededFor, setSeededFor] = useState<null | number>(null)
  if (editing && seededFor !== index) {
    setSeededFor(index)
    if (row) setNumber(row.number ?? '')
  }

  const save = useMutation({
    mutationFn: async () => {
      if (atCap) throw new FormRefusal(t('limit', { max: MAX_PHONE_NUMBERS }))
      if (!number.trim()) throw new FormRefusal(t('form.required'))
      const next = row
        ? existingRows.map((existing, at) =>
            at === index ? { ...existing, number: number.trim() } : existing,
          )
        : [...existingRows, { number: number.trim() }]
      const outcome = await saveAccount(userId, { phones: next })
      if (!outcome.ok) {
        throw new FormRefusal(refusal(outcome.refused, t('form.failed')))
      }
      return (outcome.result?.doc?.phones as typeof next | undefined) ?? next
    },
    onSuccess: (phones) => {
      onSaved(phones)
      close()
    },
  })

  const close = () => {
    save.reset()
    if (editing) {
      editing.onOpenChange(false)
      return
    }
    setAdding(false)
    setNumber('')
  }

  const handleSubmit = (event: React.SubmitEvent<HTMLFormElement>) => {
    event.preventDefault()
    if (editing && !row) return
    save.mutate()
  }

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
              type="button"
              variant="outline"
            />
          }
        >
          {t('add.title')}
        </DialogTrigger>
      )}
      <DialogBody closeLabel={tDialog('close')} className="sm:max-w-md">
        <form method="post" onSubmit={handleSubmit}>
          <DialogHeader>
            <DialogTitle>
              {editing ? t('editDialog.title') : t('add.title')}
            </DialogTitle>
            <DialogDescription>
              {editing
                ? t('editDialog.description')
                : atCap
                  ? t('limit', { max: MAX_PHONE_NUMBERS })
                  : t('add.description')}
            </DialogDescription>
          </DialogHeader>

          <div className="flex flex-col gap-4 py-4">
            <div className="flex flex-col gap-1.5">
              <Label htmlFor={`${mode}-phone-number`}>{t('form.number')}</Label>
              <Input
                id={`${mode}-phone-number`}
                placeholder="(555) 555-0134"
                required
                value={number}
                onChange={(e) => setNumber(e.target.value)}
              />
              {/*
                One hint, not a country picker: the phone field resolves a
                number starting with `+` against its own country code, so
                typing `+` is how an international number is entered.
              */}
              <p className="text-xs text-muted-foreground">{t('form.hint')}</p>
            </div>
          </div>

          <FormStatus
            error={getFormErrorMessage(save.error, t('unreachable'))}
          />

          <DialogFooter>
            <Button disabled={save.isPending || atCap} type="submit">
              {save.isPending
                ? t('form.saving')
                : editing
                  ? t('editDialog.submit')
                  : t('add.submit')}
            </Button>
          </DialogFooter>
        </form>
      </DialogBody>
    </Dialog>
  )
}
