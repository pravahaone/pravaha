'use client'

import { useState } from 'react'
import { useMutation } from '@tanstack/react-query'
import { useTranslations } from 'next-intl'

import {
  getFormErrorMessage,
  FormRefusal,
  useRefusalMessage,
} from '@pravahaone/core/react'
import { requestAddEmail } from '@pravahaone/payload-profile/api'
import { PROFILE_FIELD_REFUSALS } from '@pravahaone/payload-profile/lib'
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

/**
 * The "Add another" dialog for a new secondary email address, with no
 * password: it posts to `/api/users/request-add-email`, and the emailed
 * link redeems it at `/auth/add-email`.
 *
 * The success message is the same whatever the outcome, as the endpoint's
 * answer is, so it never tells whether an address belongs to someone else.
 * The one exception, an address already on this account, reveals nothing
 * about another account and shows as a plain validation error.
 */
export const AddEmailDialog = ({
  onRequested,
}: {
  onRequested?: () => void
}) => {
  const t = useTranslations('profile.emails.add')
  const refusal = useRefusalMessage(PROFILE_FIELD_REFUSALS)
  const tDialog = useTranslations('profile.dialog')
  const [open, setOpen] = useState(false)
  const [value, setValue] = useState('')

  const request = useMutation({
    mutationFn: async (address: string) => {
      const requested = await requestAddEmail(address)
      if (!requested.ok) {
        throw new FormRefusal(refusal(requested.refused, t('failed')))
      }
    },
    onSuccess: () => onRequested?.(),
  })
  const sent = request.isSuccess

  const reset = () => {
    setValue('')
    request.reset()
  }

  // The link's document is written after the answer where the site sends mail
  // after the response, so the list is read again as the dialog closes.
  const close = () => {
    setOpen(false)
    if (sent) onRequested?.()
    reset()
  }

  const handleSubmit = (event: React.SubmitEvent<HTMLFormElement>) => {
    event.preventDefault()
    const trimmed = value.trim()
    if (trimmed) request.mutate(trimmed)
  }

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        if (next) setOpen(true)
        else close()
      }}
    >
      <DialogTrigger
        // The checklist's "another address" step goes to this control.
        id="account-emails-add"
        render={<Button type="button" variant="outline" />}
      >
        {t('trigger')}
      </DialogTrigger>
      <DialogBody closeLabel={tDialog('close')} className="sm:max-w-md">
        {sent ? (
          <>
            <DialogHeader>
              <DialogTitle>{t('sentTitle')}</DialogTitle>
              <DialogDescription>{t('sentDescription')}</DialogDescription>
            </DialogHeader>
            <DialogFooter>
              <Button type="button" onClick={close}>
                {t('done')}
              </Button>
            </DialogFooter>
          </>
        ) : (
          <form method="post" onSubmit={handleSubmit}>
            <DialogHeader>
              <DialogTitle>{t('title')}</DialogTitle>
              <DialogDescription>{t('description')}</DialogDescription>
            </DialogHeader>

            <div className="flex flex-col gap-2 py-4">
              <Label htmlFor="add-email-address">{t('label')}</Label>
              <Input
                id="add-email-address"
                type="email"
                required
                autoComplete="email"
                value={value}
                onChange={(e) => setValue(e.target.value)}
              />
            </div>

            <FormStatus
              error={getFormErrorMessage(request.error, t('failed'))}
            />

            <DialogFooter>
              <Button
                disabled={request.isPending || !value.trim()}
                type="submit"
              >
                {t('submit')}
              </Button>
            </DialogFooter>
          </form>
        )}
      </DialogBody>
    </Dialog>
  )
}
