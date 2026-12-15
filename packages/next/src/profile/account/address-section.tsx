'use client'

import { useState } from 'react'
import { useMutation } from '@tanstack/react-query'
import { MoreHorizontal } from 'lucide-react'
import { useTranslations } from 'next-intl'

import type { CountryCode } from '@pravahaone/core/lib'
import {
  getFormErrorMessage,
  FormRefusal,
  useAddressFormatsLoaded,
  useRefusalMessage,
} from '@pravahaone/core/react'
import { saveAccount } from '@pravahaone/payload-profile/api'
import {
  MAX_ADDRESSES,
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

import { AddressDialog } from './address-dialog'
import { formatOneLinePostalAddress } from './postal-address-fields'

type AddressRow = NonNullable<User['addresses']>[number]

/**
 * The member's addresses (`addresses` on the user): a list with a menu of
 * actions per address, not a form, and each action saves at once. Every
 * address has Edit; Make primary and Remove are hidden for the primary
 * one. An address may carry a `label` ("Home", "Work"), shown before it and
 * used by the store's checkout to list it.
 *
 * Every action and `AddressDialog` send the whole `addresses` array in one
 * `PATCH /api/users/:id`, which the user's own access allows. Making an
 * address primary clears the others, as the field's `validate` requires on
 * the server. Each save sends every existing address whole, so fields this
 * page does not edit (the staff-kept map ids) survive.
 */
export const AddressSection = ({
  defaultCountry,
  locale,
  onChanged,
  user,
}: {
  /**
   * The site's configured default country, resolved on the server.
   * Passed in rather than hardcoded so a non-US site's addresses read
   * correctly without a code change.
   */
  defaultCountry: CountryCode
  locale: string
  onChanged: () => Promise<void> | void
  user: User
}) => {
  const t = useTranslations('profile.addresses')
  const refusal = useRefusalMessage(PROFILE_FIELD_REFUSALS)
  const [rows, setRows] = useState<AddressRow[]>(() => user.addresses ?? [])
  // Which row (by index into `rows`) the editing dialog is showing; `null`
  // means it is closed. `AddressDialog` explains why this is the mechanism
  // rather than a `DialogTrigger` per row.
  const [editingIndex, setEditingIndex] = useState<null | number>(null)

  // Re-seed only when the stored addresses actually change (a save
  // elsewhere, a staff edit picked up by `refresh()`).
  // Adjusted during render, not by a `key`: every save here changes the
  // stored addresses, and a remount would drop the "Saved" notice and the
  // open dialog with it.
  const storedKey = JSON.stringify(user.addresses ?? [])
  const [seededFrom, setSeededFrom] = useState(storedKey)
  if (seededFrom !== storedKey) {
    setSeededFrom(storedKey)
    setRows(user.addresses ?? [])
  }

  // One row's action: the whole array as it would be and the sentence that
  // says what was done. Every action waits while one saves, since each
  // sends the whole array as it stood before.
  const save = useMutation({
    mutationFn: async ({ next }: { next: AddressRow[]; notice: string }) => {
      const outcome = await saveAccount(user.id, { addresses: next })
      if (!outcome.ok) {
        // Payload's own validate messages ("only one address can be marked
        // primary") are written for a person to read, so they surface
        // as-is.
        throw new FormRefusal(refusal(outcome.refused, t('saveFailed')))
      }
    },
    onSuccess: async (_, { next }) => {
      setRows(next)
      await onChanged()
    },
  })

  // A listed region reads by its name, which comes with its country's data.
  useAddressFormatsLoaded(rows.map((row) => row.country || defaultCountry))

  // The row's display text: with no `label`, the address itself identifies
  // a row. The country is named only when it is not the site's
  // default, so the common case stays short.
  const formatAddress = (row: AddressRow) =>
    formatOneLinePostalAddress(
      {
        locality: row.locality ?? '',
        country: row.country ?? defaultCountry,
        dependentLocality: row.dependentLocality ?? '',
        extendedAddress: row.extendedAddress ?? '',
        postalCode: row.postalCode ?? '',
        region: row.region ?? '',
        streetAddress: row.streetAddress ?? '',
      },
      { defaultCountry, locale },
    ) || t('fallback')

  const makePrimary = (index: number) => {
    const row = rows[index]
    if (!row) return
    const next = rows.map((r, i) => ({ ...r, isPrimary: i === index }))
    save.mutate({
      next,
      notice: t('promoted', { address: formatAddress(row) }),
    })
  }

  const removeRow = (index: number) => {
    const row = rows[index]
    if (!row) return
    const next = rows.filter((_, i) => i !== index)
    save.mutate({
      next,
      notice: t('removed', { address: formatAddress(row) }),
    })
  }

  const atCap = rows.length >= MAX_ADDRESSES

  return (
    <SettingsCard
      id="account-addresses"
      title={t('title')}
      description={t('description')}
    >
      <FormStatus
        error={getFormErrorMessage(save.error, t('unreachable'))}
        notice={save.isSuccess ? save.variables.notice : null}
      />

      {rows.length > 0 && (
        <ul className="flex flex-col gap-2">
          {rows.map((row, index) => {
            const detail = formatAddress(row)

            return (
              <li
                key={row.id ?? index}
                className="flex items-center justify-between gap-3 text-sm"
              >
                <span className="flex min-w-0 flex-wrap items-center gap-2">
                  {row.label ? (
                    <span className="font-medium">{row.label}</span>
                  ) : null}
                  <span className="break-all">{detail}</span>
                  {row.isPrimary && (
                    <Badge variant="outline">{t('primary')}</Badge>
                  )}
                </span>
                <DropdownMenu>
                  <DropdownMenuTrigger
                    render={
                      <Button
                        disabled={save.isPending}
                        size="icon-xs"
                        type="button"
                        variant="ghost"
                      />
                    }
                  >
                    <MoreHorizontal aria-hidden className="size-4" />
                    <span className="sr-only">
                      {t('actionsFor', { address: detail })}
                    </span>
                  </DropdownMenuTrigger>
                  <DropdownMenuContent align="end">
                    <DropdownMenuItem onClick={() => setEditingIndex(index)}>
                      {t('edit')}
                    </DropdownMenuItem>
                    {!row.isPrimary && (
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
          <AddressDialog
            defaultCountry={defaultCountry}
            disabled={save.isPending}
            existingRows={rows}
            locale={locale}
            onSaved={(next) => {
              setRows(next)
              void onChanged()
            }}
            triggerId="account-addresses-add"
            userId={user.id}
          />
        </div>
        {/* Explains the cap once it is hit, as `PhoneSection` does. */}
        {atCap && (
          <p className="text-xs text-muted-foreground">
            {t('limit', { max: MAX_ADDRESSES })}
          </p>
        )}
      </div>

      <AddressDialog
        defaultCountry={defaultCountry}
        editing={{
          index: editingIndex,
          onOpenChange: (open) => {
            if (!open) setEditingIndex(null)
          },
        }}
        existingRows={rows}
        locale={locale}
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
