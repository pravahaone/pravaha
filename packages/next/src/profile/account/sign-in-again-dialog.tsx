'use client'

import { usePathname } from 'next/navigation'
import { REAUTHENTICATION_QUERY_PARAM } from '@better-auth-ui/core'
import { useMutation } from '@tanstack/react-query'
import { useTranslations } from 'next-intl'

import {
  signOut,
  useSignInAgain,
} from '@pravahaone/payload-profile/client/react'
import { buildSignInPath } from '@pravahaone/payload-profile/lib'
import { DialogBody } from '@pravahaone/ui/components/feedback/dialog-body'
import { Button } from '@pravahaone/ui/components/ui/button'
import {
  Dialog,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@pravahaone/ui/components/ui/dialog'

import { useAuthLocale } from '../auth-ui/auth-locale-provider'

/**
 * The one answer, on every account tab, to a change refused for want of a
 * recent sign-in: sign in again, by whichever way the account has, and come
 * back to this page to press the action again. It goes as better-auth-ui's
 * own prompt does: signed out, then to the sign-in page with this page to
 * return to and the library's mark, which has that page say why.
 */
export const SignInAgainDialog = ({ locale }: { locale: string }) => {
  const t = useTranslations('profile')
  const { localization } = useAuthLocale()
  const pathname = usePathname()
  const { asked, dismiss } = useSignInAgain()

  const leave = useMutation({
    mutationFn: async () => {
      await signOut()
      // Full navigation: the session cookie just changed.
      window.location.assign(
        `${buildSignInPath(locale, pathname)}&${REAUTHENTICATION_QUERY_PARAM}=true`,
      )
    },
  })

  return (
    <Dialog
      open={asked}
      onOpenChange={(open) => {
        if (!open) dismiss()
      }}
    >
      <DialogBody closeLabel={t('dialog.close')} className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>
            {localization.settings.reauthenticationTitle}
          </DialogTitle>
          <DialogDescription>{t('refusals.signInAgain')}</DialogDescription>
        </DialogHeader>
        <DialogFooter>
          <Button
            disabled={leave.isPending}
            onClick={() => leave.mutate()}
            type="button"
          >
            {localization.settings.reauthenticationAction}
          </Button>
        </DialogFooter>
      </DialogBody>
    </Dialog>
  )
}
