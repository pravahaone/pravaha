'use client'

import { useState } from 'react'
import { useMutation } from '@tanstack/react-query'
import { MoreHorizontal } from 'lucide-react'
import { useTranslations } from 'next-intl'

import { formatPhoneDisplay } from '@pravahaone/core/lib'
import {
  getFormErrorMessage,
  FormRefusal,
  useRefusalMessage,
} from '@pravahaone/core/react'
import { promotePhone, saveAccount } from '@pravahaone/payload-profile/api'
import {
  MAX_PHONE_NUMBERS,
  PROFILE_FIELD_REFUSALS,
} from '@pravahaone/payload-profile/lib'
import type { User } from '@pravahaone/payload-profile/types'
import { FormStatus } from '@pravahaone/ui/components/feedback/form-status'
import { SettingsCard } from '@pravahaone/ui/components/layout/settings-card'
import { Badge } from '@pravahaone/ui/components/ui/badge'
import { Button } from '@pravahaone/ui/components/ui/button'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@pravahaone/ui/components/ui/dropdown-menu'

import {
  PhoneDialog,
  type SmsConsentWords,
  withoutSmsConsent,
} from './phone-dialog'
import { VerifyPhoneDialog } from './verify-phone-dialog'

type PhoneRow = NonNullable<User['phones']>[number]

/**
 * The member's phone numbers (`phones` on the user), laid out as
 * `AddressSection` is: a list with a menu of actions per number, each
 * saving at once. The phone field validates a number on the server and
 * stores it as E.164; this section shows the server's message.
 *
 * Every number shows Verified or Unverified; an unverified one offers
 * Verify (`VerifyPhoneDialog`). Make primary is offered only for a verified
 * number and goes through `/api/users/promote-phone`, since the server
 * refuses the flag on an unverified one. Editing a verified number resets
 * its verification, which `PhoneDialog` says first. Remove is a plain
 * PATCH: a phone is not a sign-in key, so even the verified primary may go.
 */
export const PhoneSection = ({
  consent,
  onChanged,
  user,
}: {
  /** The site's consent box for texts, shown in the number's dialog. */
  consent?: SmsConsentWords
  onChanged: () => Promise<void> | void
  user: User
}) => {
  const t = useTranslations('profile.phones')
  const refusal = useRefusalMessage(PROFILE_FIELD_REFUSALS)
  const [rows, setRows] = useState<PhoneRow[]>(() => user.phones ?? [])
  // What a verification just done says, until the next action.
  const [verified, setVerified] = useState<null | string>(null)
  // Which row (by index into `rows`) the editing dialog is showing; `null`
  // means closed.
  const [editingIndex, setEditingIndex] = useState<null | number>(null)

  // Re-seed only when the stored numbers change, adjusted during render: a
  // `key` would remount the section on every save and drop its "Saved"
  // notice and the open dialog.
  const storedKey = JSON.stringify(user.phones ?? [])
  const [seededFrom, setSeededFrom] = useState(storedKey)
  if (seededFrom !== storedKey) {
    setSeededFrom(storedKey)
    setRows(user.phones ?? [])
  }

  // One row's action, a plain save of the whole array or a promotion
  // through its own endpoint, with the rows as they will be and the
  // sentence that says what was done. Every action waits while one saves,
  // since each sends the whole array as it stood before.
  const act = useMutation({
    mutationFn: async (action: {
      next: PhoneRow[]
      notice: string
      promote?: string
    }) => {
      if (action.promote) {
        const promoted = await promotePhone(action.promote)
        if (!promoted.ok) {
          throw new FormRefusal(refusal(promoted.refused, t('promoteFailed')))
        }
        return
      }
      const outcome = await saveAccount(user.id, {
        phones: action.next.map(withoutSmsConsent),
      })
      if (!outcome.ok) {
        throw new FormRefusal(refusal(outcome.refused, t('saveFailed')))
      }
    },
    onMutate: () => setVerified(null),
    onSuccess: async (_, { next }) => {
      setRows(next)
      await onChanged()
    },
  })

  // Which row `VerifyPhoneDialog` is showing; `null` means closed. Keyed on
  // the number rather than the index because the dialog needs it for the
  // request and the number is what the server keys on.
  const [verifyingNumber, setVerifyingNumber] = useState<null | string>(null)

  const makePrimary = (index: number) => {
    const row = rows[index]
    if (!row) return
    act.mutate({
      next: rows.map((r, i) => ({ ...r, isPrimary: i === index })),
      notice: t('promoted', { number: formatPhoneDisplay(row.number) }),
      promote: row.number,
    })
  }

  const removeRow = (index: number) => {
    const row = rows[index]
    if (!row) return
    act.mutate({
      next: rows.filter((_, i) => i !== index),
      notice: t('removed', { number: formatPhoneDisplay(row.number) }),
    })
  }

  const atCap = rows.length >= MAX_PHONE_NUMBERS

  return (
    <SettingsCard
      id="account-phones"
      title={t('title')}
      description={t('description')}
    >
      <FormStatus
        error={getFormErrorMessage(act.error, t('unreachable'))}
        notice={act.isSuccess ? act.variables.notice : verified}
      />

      {rows.length > 0 && (
        <ul className="flex flex-col gap-2">
          {rows.map((row, index) => {
            return (
              <li
                key={row.id ?? index}
                className="flex items-center justify-between gap-3 text-sm"
              >
                <span className="flex min-w-0 flex-wrap items-center gap-2">
                  <span className="break-all">
                    {formatPhoneDisplay(row.number)}
                  </span>
                  {row.isPrimary && (
                    <Badge variant="outline">{t('primary')}</Badge>
                  )}
                  {row.verified ? (
                    <Badge variant="secondary">{t('verified')}</Badge>
                  ) : (
                    <Badge variant="outline">{t('unverified')}</Badge>
                  )}
                </span>
                <DropdownMenu>
                  <DropdownMenuTrigger
                    render={
                      <Button
                        disabled={act.isPending}
                        size="icon-xs"
                        type="button"
                        variant="ghost"
                      />
                    }
                  >
                    <MoreHorizontal aria-hidden className="size-4" />
                    <span className="sr-only">
                      {t('actionsFor', {
                        number: formatPhoneDisplay(row.number),
                      })}
                    </span>
                  </DropdownMenuTrigger>
                  <DropdownMenuContent align="end">
                    <DropdownMenuItem onClick={() => setEditingIndex(index)}>
                      {t('edit')}
                    </DropdownMenuItem>
                    {!row.verified && (
                      <DropdownMenuItem
                        onClick={() => setVerifyingNumber(row.number)}
                      >
                        {t('verify')}
                      </DropdownMenuItem>
                    )}
                    {row.verified && !row.isPrimary && (
                      <DropdownMenuItem onClick={() => makePrimary(index)}>
                        {t('makePrimary')}
                      </DropdownMenuItem>
                    )}
                    {!row.isPrimary && (
                      <DropdownMenuItem
                        variant="destructive"
                        onClick={() => removeRow(index)}
                      >
                        {t('remove')}
                      </DropdownMenuItem>
                    )}
                  </DropdownMenuContent>
                </DropdownMenu>
              </li>
            )
          })}
        </ul>
      )}

      <div className="flex flex-col gap-2">
        <div>
          <PhoneDialog
            consent={consent}
            disabled={act.isPending}
            existingRows={rows}
            onSaved={(next) => {
              setRows(next)
              void onChanged()
            }}
            userId={user.id}
          />
        </div>
        {/*
          Shown once the cap is reached, alongside the disabled trigger
          above, so the limit is not discovered by filling out the whole
          "Add" form and having it rejected on submit.
        */}
        {atCap && (
          <p className="text-xs text-muted-foreground">
            {t('limit', { max: MAX_PHONE_NUMBERS })}
          </p>
        )}
      </div>

      <VerifyPhoneDialog
        number={verifyingNumber}
        onOpenChange={(open) => {
          if (!open) setVerifyingNumber(null)
        }}
        onVerified={({ becamePrimary }) => {
          const target = verifyingNumber
          setVerifyingNumber(null)
          act.reset()
          if (target) {
            setVerified(
              becamePrimary
                ? t('verifiedPrimary', { number: formatPhoneDisplay(target) })
                : t('verifiedNotice', { number: formatPhoneDisplay(target) }),
            )
          }
          // The stored numbers (verified flags, the primary) come back through
          // the parent's read, which `storedKey` above picks up.
          void onChanged()
        }}
      />

      <PhoneDialog
        consent={consent}
        editing={{
          index: editingIndex,
          onOpenChange: (open) => {
            if (!open) setEditingIndex(null)
          },
        }}
        existingRows={rows}
        onSaved={(next) => {
          setRows(next)
          setEditingIndex(null)
          void onChanged()
        }}
        userId={user.id}
      />
    </SettingsCard>
  )
}
