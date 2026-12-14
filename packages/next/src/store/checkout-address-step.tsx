'use client'

import { useEffect, useMemo, useState } from 'react'
import { cn } from 'cn'
import { useLocale, useTranslations } from 'next-intl'

import type { CountryCode } from '@pravahaone/core/lib'
import { useAddressFormatsLoaded } from '@pravahaone/core/react'
import {
  postalAddressLine,
  useHonorificPrefixOptions,
} from '@pravahaone/next/profile'
import { saveAccount } from '@pravahaone/payload-profile/api'
import { useCurrentUser } from '@pravahaone/payload-profile/client/react'
import type { User } from '@pravahaone/payload-profile/types'
import type { ShippingAddressInput } from '@pravahaone/payload-store/lib'
import { Button } from '@pravahaone/ui/components/ui/button'

import { CheckoutGuestAddress } from './checkout-guest-address'
import { prefillCheckoutAddress } from './prefill-checkout-address'

/**
 * A member's address step: pick one of the addresses on their profile,
 * each shown by its label, or give another for this order, with the offer
 * to save it to the profile too. The account's addresses page and this step
 * read and write the same addresses. A saved address is shipped to the
 * member by the name on their account; a given one names who receives it.
 * The order keeps a copy of the address, so a profile address can change
 * later without touching a past order.
 */
export const CheckoutAddressStep = ({
  defaultCountry,
  given,
  onGiven,
  onSelect,
  selectedId,
  user,
}: {
  defaultCountry: CountryCode
  /** The address given for this order, while there is one. */
  given: null | ShippingAddressInput
  onGiven: (address: null | ShippingAddressInput) => void
  /** Called with the profile address chosen. */
  onSelect: (address: null | { country: string; id: string }) => void
  selectedId: null | string
  user: User
}) => {
  const t = useTranslations('store.address')
  const locale = useLocale()
  const { refresh } = useCurrentUser()
  const saved = useMemo(
    () =>
      (user.addresses ?? []).filter(
        (row): row is typeof row & { country: string; id: string } =>
          Boolean(row.id && row.streetAddress && row.city && row.country),
      ),
    [user.addresses],
  )
  const [adding, setAdding] = useState(false)
  const giving = adding || given !== null || saved.length === 0
  useAddressFormatsLoaded(saved.map((row) => row.country))

  // The primary address, or the first, is chosen until the customer picks
  // another or gives one.
  useEffect(() => {
    if (giving || saved.some((row) => row.id === selectedId)) return
    const first = saved.find((row) => row.isPrimary) ?? saved[0]
    if (first) onSelect({ country: first.country, id: first.id })
  }, [giving, onSelect, saved, selectedId])

  const titles = useHonorificPrefixOptions(user.honorificPrefix)
  const prefill = prefillCheckoutAddress(user, undefined, titles)
  const saveToProfile = async (address: ShippingAddressInput) => {
    const kept = user.addresses ?? []
    const result = await saveAccount(user.id, {
      addresses: [
        ...kept,
        {
          streetAddress: address.addressLine1,
          extendedAddress: address.addressLine2 || undefined,
          city: address.city,
          state: address.state ?? '',
          postalCode: address.postalCode ?? '',
          country: address.country as CountryCode,
          isPrimary: kept.length === 0,
        },
      ],
    })
    if (!result.ok) throw new Error('profile not saved')
    // The list is written whole: the next save starts from this one.
    await refresh()
  }

  if (giving) {
    return (
      <div className="flex flex-col gap-3">
        <CheckoutGuestAddress
          defaultCountry={defaultCountry}
          given={given}
          initial={{
            firstName: prefill.firstName ?? '',
            lastName: prefill.lastName ?? null,
            phone: prefill.phone ?? null,
          }}
          onGiven={onGiven}
          onSaveToProfile={saveToProfile}
        />
        {saved.length > 0 ? (
          <Button
            className="self-start"
            onClick={() => {
              setAdding(false)
              onGiven(null)
            }}
            type="button"
            variant="outline"
          >
            {t('useSaved')}
          </Button>
        ) : null}
      </div>
    )
  }

  return (
    <div className="flex flex-col gap-3">
      <ul className="flex flex-col gap-2">
        {saved.map((row) => (
          <li key={row.id}>
            <label
              className={cn(
                'flex cursor-pointer items-start gap-3 rounded-md border p-3 text-sm',
                row.id === selectedId && 'border-foreground',
              )}
            >
              <input
                checked={row.id === selectedId}
                className="mt-1"
                name="checkout-address"
                onChange={() => onSelect({ country: row.country, id: row.id })}
                type="radio"
              />
              <span className="flex flex-col">
                {row.label || t('saved')}
                <span className="opacity-70">
                  {postalAddressLine(
                    {
                      city: row.city ?? '',
                      country: row.country,
                      dependentLocality: row.dependentLocality ?? '',
                      extendedAddress: row.extendedAddress ?? '',
                      postalCode: row.postalCode ?? '',
                      state: row.state ?? '',
                      streetAddress: row.streetAddress ?? '',
                    },
                    { defaultCountry, locale },
                  )}
                </span>
              </span>
            </label>
          </li>
        ))}
      </ul>
      <Button
        className="self-start"
        onClick={() => setAdding(true)}
        type="button"
        variant="outline"
      >
        {t('addNew')}
      </Button>
    </div>
  )
}
