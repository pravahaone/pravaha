'use client'

import { useState } from 'react'
import { useMutation } from '@tanstack/react-query'
import { Pencil } from 'lucide-react'
import { useTranslations } from 'next-intl'

import { getFormErrorMessage, FormRefusal } from '@pravahaone/core/react'
import { setNames } from '@pravahaone/payload-profile/client/react'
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

import { useAuthErrorMessage } from '../hooks/use-auth-error-message'

/**
 * A dialog that asks for both the first and the last name, for a form that
 * names its guest by them (a booking) when the account holds fewer; written
 * through Better Auth's `/update-user`. The account's other name parts are
 * edited on the profile card.
 */
export const BothNamesDialog = ({
  onSaved,
  user,
}: {
  onSaved: () => void | Promise<void>
  user: User
}) => {
  const t = useTranslations('profile.details.name')
  const tDialog = useTranslations('profile.dialog')
  const tFields = useTranslations('profile.auth.fields')
  const authError = useAuthErrorMessage()
  const [open, setOpen] = useState(false)
  const [givenName, setGivenName] = useState('')
  const [familyName, setFamilyName] = useState('')

  const save = useMutation({
    mutationFn: async () => {
      const given = givenName.trim()
      const family = familyName.trim()
      if (!given || !family) throw new FormRefusal(t('bothRequired'))
      const { error: updateError } = await setNames({
        familyName: family,
        givenName: given,
      })
      if (updateError) {
        throw new FormRefusal(authError(updateError, t('failed')))
      }
    },
    onSuccess: async () => {
      setOpen(false)
      await onSaved()
    },
  })

  // Seeded from the account each time it opens, never while it is open.
  const openChanged = (next: boolean) => {
    if (next) {
      setGivenName(user.givenName ?? '')
      setFamilyName(user.familyName ?? '')
      save.reset()
    }
    setOpen(next)
  }

  const handleSubmit = (event: React.SubmitEvent<HTMLFormElement>) => {
    event.preventDefault()
    save.mutate()
  }

  return (
    <Dialog open={open} onOpenChange={openChanged}>
      <DialogTrigger
        render={<Button size="icon-xs" type="button" variant="ghost" />}
      >
        <Pencil />
        <span className="sr-only">{t('title')}</span>
      </DialogTrigger>
      <DialogBody closeLabel={tDialog('close')} className="sm:max-w-md">
        <form method="post" onSubmit={handleSubmit}>
          <DialogHeader>
            <DialogTitle>{t('title')}</DialogTitle>
            <DialogDescription>{t('description')}</DialogDescription>
          </DialogHeader>

          <div className="grid gap-4 py-4 sm:grid-cols-2">
            <div className="flex flex-col gap-2">
              <Label htmlFor="both-names-given">{tFields('firstName')}</Label>
              <Input
                autoComplete="given-name"
                id="both-names-given"
                required
                value={givenName}
                onChange={(event) => setGivenName(event.target.value)}
              />
            </div>
            <div className="flex flex-col gap-2">
              <Label htmlFor="both-names-family">{tFields('lastName')}</Label>
              <Input
                autoComplete="family-name"
                id="both-names-family"
                required
                value={familyName}
                onChange={(event) => setFamilyName(event.target.value)}
              />
            </div>
          </div>

          <FormStatus error={getFormErrorMessage(save.error, t('failed'))} />

          <DialogFooter>
            <Button disabled={save.isPending} type="submit">
              {t('save')}
            </Button>
          </DialogFooter>
        </form>
      </DialogBody>
    </Dialog>
  )
}
