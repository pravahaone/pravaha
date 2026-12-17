'use client'

import { useState } from 'react'
import { useMutation } from '@tanstack/react-query'
import { MoreHorizontal } from 'lucide-react'
import { useNow, useTranslations } from 'next-intl'

import {
  getFormErrorMessage,
  FormRefusal,
  useRefusalMessage,
} from '@pravahaone/core/react'
import { useSiteFormatter } from '@pravahaone/next/content'
import {
  promoteEmail,
  RecentSignInRequired,
} from '@pravahaone/payload-profile/api'
import {
  useEmailChange,
  useEmails,
  useSignInMethods,
  type EmailChange,
} from '@pravahaone/payload-profile/client/react'
import { PROFILE_FIELD_REFUSALS } from '@pravahaone/payload-profile/lib'
import { DialogBody } from '@pravahaone/ui/components/feedback/dialog-body'
import { FormStatus } from '@pravahaone/ui/components/feedback/form-status'
import { SettingsCard } from '@pravahaone/ui/components/layout/settings-card'
import { Badge } from '@pravahaone/ui/components/ui/badge'
import { Button } from '@pravahaone/ui/components/ui/button'
import {
  Dialog,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@pravahaone/ui/components/ui/dialog'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@pravahaone/ui/components/ui/dropdown-menu'
import { Input } from '@pravahaone/ui/components/ui/input'
import { Label } from '@pravahaone/ui/components/ui/label'

import { AddEmailDialog } from './add-email-dialog'

// The providers an address can come from; a map this small is not worth a
// shared dependency.
// ui-string: brand names, the same in every language
const PROVIDER_LABELS: Record<string, string> = {
  google: 'Google',
  apple: 'Apple',
}

/**
 * The dialog that makes `address` primary once the account's password
 * confirms it, as the server asks: a session alone must not change the
 * sign-in address. An account with no password is asked for none; the
 * server holds it to a recent sign-in instead.
 */
const PromoteEmailDialog = ({
  address,
  hasPassword,
  onClose,
  onPromoted,
}: {
  address: null | string
  hasPassword: boolean
  onClose: () => void
  onPromoted: (address: string) => void
}) => {
  const t = useTranslations('profile.emails')
  const tAuth = useTranslations('profile.auth')
  const tDialog = useTranslations('profile.dialog')
  const refusal = useRefusalMessage(PROFILE_FIELD_REFUSALS)
  const [password, setPassword] = useState('')

  const promote = useMutation({
    mutationFn: async (target: string) => {
      const done = await promoteEmail(target, password)
      if (!done.ok) throw new FormRefusal(refusal(done.refused, t('failed')))
      return target
    },
    onSuccess: (target) => {
      setPassword('')
      onPromoted(target)
    },
  })

  return (
    <Dialog
      open={address !== null}
      onOpenChange={(open) => {
        if (open) return
        setPassword('')
        promote.reset()
        onClose()
      }}
    >
      <DialogBody closeLabel={tDialog('close')} className="sm:max-w-md">
        <form
          method="post"
          onSubmit={(event) => {
            event.preventDefault()
            if (address && (password || !hasPassword)) promote.mutate(address)
          }}
        >
          <DialogHeader>
            <DialogTitle>{t('promote.title')}</DialogTitle>
            <DialogDescription>
              {address
                ? t(
                    hasPassword
                      ? 'promote.description'
                      : 'promote.descriptionNoPassword',
                    { address },
                  )
                : ''}
            </DialogDescription>
          </DialogHeader>

          {hasPassword && (
            <div className="flex flex-col gap-2 py-4">
              <Label htmlFor="promote-email-password">
                {tAuth('fields.password')}
              </Label>
              <Input
                id="promote-email-password"
                type="password"
                required
                autoComplete="current-password"
                value={password}
                onChange={(event) => setPassword(event.target.value)}
              />
            </div>
          )}

          <FormStatus error={getFormErrorMessage(promote.error, t('failed'))} />

          <DialogFooter>
            <Button
              disabled={promote.isPending || (hasPassword && !password)}
              type="submit"
            >
              {t('makePrimary')}
            </Button>
          </DialogFooter>
        </form>
      </DialogBody>
    </Dialog>
  )
}

/**
 * The section of the account's email addresses: the verified addresses in
 * `users.emails`, which it lists, promotes and removes, and the account's
 * own unconfirmed `pending-email-links`, with resend and cancel, so a
 * request in flight stays visible after the "check your inbox" dialog
 * closes.
 *
 * `users.emails` holds every address the account has claimed; `users.email`
 * points at the primary one. A secondary address is added when a provider
 * account with another address is linked
 * (`accountLinking.allowDifferentEmails`). Reads go to Payload's REST API,
 * which the collections' read access allows; promote, remove, resend and
 * cancel go through their own endpoints, and promote asks for the password
 * first where the account has one. Removing an address a provider's
 * sign-in came through disconnects that provider, so it is said first; the
 * server keeps the address of the account's only connection.
 */
export const EmailManagementSection = ({
  userId,
}: {
  userId: number | string
}) => {
  const t = useTranslations('profile.emails')
  const tDialog = useTranslations('profile.dialog')
  const tRefusals = useTranslations('profile.refusals')
  const refusal = useRefusalMessage(PROFILE_FIELD_REFUSALS)
  const format = useSiteFormatter()
  const now = useNow()
  const { emails, pending, refresh } = useEmails(userId)
  const { accounts } = useSignInMethods(userId)
  const change = useEmailChange(userId)
  const [error, setError] = useState<string | null>(null)
  const [notice, setNotice] = useState<string | null>(null)
  const [promoting, setPromoting] = useState<null | string>(null)
  const [removing, setRemoving] = useState<null | {
    address: string
    provider: string
  }>(null)
  const busyAddress = change.isPending ? change.variables.address : null

  const run = async (request: EmailChange) => {
    setError(null)
    setNotice(null)

    const failed = request.change === 'resend' ? t('resendFailed') : t('failed')
    // A network failure throws; it is worded as any other failure.
    const done = await change
      .mutateAsync(request)
      .catch((refused: unknown) =>
        refused instanceof RecentSignInRequired ? undefined : null,
      )
    const { address } = request

    // The sign-in-again dialog says it.
    if (done === undefined) return

    if (!done) {
      setError(failed)
      return
    }

    if (!done.ok) {
      setError(refusal(done.refused, failed))
      return
    }

    switch (request.change) {
      case 'cancel':
        setNotice(t('cancelled', { address }))
        break
      case 'remove':
        setNotice(t('removed', { address }))
        break
      case 'resend':
        // Generic on purpose, matching `AddEmailDialog`: the endpoint never
        // confirms whether the address was free, to avoid enumeration.
        setNotice(t('resent'))
    }
  }

  if (!emails) {
    return null
  }

  return (
    <SettingsCard
      id="account-emails"
      title={t('title')}
      description={t('description')}
    >
      <FormStatus error={error} notice={notice} />

      <ul className="flex flex-col gap-2">
        {emails.map((row) => {
          // The provider link the row names, where it still stands, and
          // whether it is the account's only one, as the server counts.
          const link = row.linkedAccountId
            ? accounts?.find((account) => account.id === row.linkedAccountId)
            : undefined
          const linked =
            link && (PROVIDER_LABELS[link.providerId] ?? link.providerId)
          const onlyWay = Boolean(link) && accounts?.length === 1

          return (
            <li
              key={row.id}
              className="flex items-center justify-between gap-3 text-sm"
            >
              <span className="flex min-w-0 flex-wrap items-center gap-2">
                <span className="break-all">{row.address}</span>
                {/*
                Unconditional, unlike Primary: every row in `users.emails` is
                verified by construction.
              */}
                <Badge variant="secondary">{t('verified')}</Badge>
                {row.isPrimary && (
                  <Badge variant="outline">{t('primary')}</Badge>
                )}
                {/*
                `provider` is set by `tagLinkedEmailProvider` from an OAuth
                account link or sign-in, never by a client write. A row
                linked before it was tagged shows nothing until that
                provider's next sign-in.
              */}
                {row.provider && (
                  <Badge variant="outline">
                    {t('connectedTo', {
                      provider: PROVIDER_LABELS[row.provider] ?? row.provider,
                    })}
                  </Badge>
                )}
                {!row.isPrimary && linked && onlyWay && (
                  <span className="basis-full text-xs text-muted-foreground">
                    {tRefusals('onlySignInUsesEmail', { provider: linked })}
                  </span>
                )}
              </span>
              {/*
              The primary row cannot be removed, so it has no menu at all
              rather than a control that would only error.
            */}
              {!row.isPrimary && (
                <DropdownMenu>
                  <DropdownMenuTrigger
                    render={
                      <Button
                        disabled={busyAddress === row.address}
                        size="icon-xs"
                        type="button"
                        variant="ghost"
                      />
                    }
                  >
                    <MoreHorizontal aria-hidden className="size-4" />
                    <span className="sr-only">
                      {t('actionsFor', { address: row.address })}
                    </span>
                  </DropdownMenuTrigger>
                  <DropdownMenuContent align="end">
                    <DropdownMenuItem
                      onClick={() => {
                        setError(null)
                        setNotice(null)
                        setPromoting(row.address)
                      }}
                    >
                      {t('makePrimary')}
                    </DropdownMenuItem>
                    <DropdownMenuItem
                      disabled={onlyWay}
                      variant="destructive"
                      onClick={() =>
                        linked
                          ? setRemoving({
                              address: row.address,
                              provider: linked,
                            })
                          : run({ address: row.address, change: 'remove' })
                      }
                    >
                      {t('remove')}
                    </DropdownMenuItem>
                  </DropdownMenuContent>
                </DropdownMenu>
              )}
            </li>
          )
        })}

        {/*
          Pending rows are marked Unverified and never Primary: they are not
          a `users.emails` row yet, only a request that one be created once
          the emailed link is opened.
        */}
        {pending.map((row) => (
          <li
            key={row.id}
            className="flex items-center justify-between gap-3 text-sm"
          >
            <span className="flex min-w-0 flex-wrap items-center gap-2">
              <span className="break-all">{row.address}</span>
              <Badge variant="outline">{t('unverified')}</Badge>
              <span className="text-xs text-muted-foreground">
                {t('expires', {
                  when: format.relativeTime(new Date(row.tokenExpiresAt), now),
                })}
              </span>
            </span>
            <DropdownMenu>
              <DropdownMenuTrigger
                render={
                  <Button
                    disabled={busyAddress === row.address}
                    size="icon-xs"
                    type="button"
                    variant="ghost"
                  />
                }
              >
                <MoreHorizontal aria-hidden className="size-4" />
                <span className="sr-only">
                  {t('actionsFor', { address: row.address })}
                </span>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end">
                <DropdownMenuItem
                  onClick={() =>
                    run({ address: row.address, change: 'resend' })
                  }
                >
                  {t('resend')}
                </DropdownMenuItem>
                <DropdownMenuItem
                  variant="destructive"
                  onClick={() =>
                    run({ address: row.address, change: 'cancel' })
                  }
                >
                  {t('cancel')}
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          </li>
        ))}
      </ul>

      <div>
        <AddEmailDialog onRequested={() => void refresh()} />
      </div>

      <Dialog
        open={removing !== null}
        onOpenChange={(open) => {
          if (!open) setRemoving(null)
        }}
      >
        <DialogBody closeLabel={tDialog('close')} className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>
              {removing
                ? t('removeLinked.title', { address: removing.address })
                : ''}
            </DialogTitle>
            <DialogDescription>
              {removing
                ? t('removeLinked.description', { provider: removing.provider })
                : ''}
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button
              type="button"
              variant="destructive"
              onClick={() => {
                if (!removing) return
                setRemoving(null)
                void run({ address: removing.address, change: 'remove' })
              }}
            >
              {t('remove')}
            </Button>
          </DialogFooter>
        </DialogBody>
      </Dialog>

      <PromoteEmailDialog
        address={promoting}
        hasPassword={
          accounts?.some((account) => account.providerId === 'credential') ??
          true
        }
        onClose={() => setPromoting(null)}
        onPromoted={(address) => {
          setPromoting(null)
          setNotice(t('promoted', { address }))
          void refresh()
        }}
      />
    </SettingsCard>
  )
}
