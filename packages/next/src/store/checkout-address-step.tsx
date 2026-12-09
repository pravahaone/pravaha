'use client'

import { useEffect, useMemo, useRef, useState } from 'react'
import { cn } from 'cn'
import { useLocale, useTranslations } from 'next-intl'

import {
  defaultCountries,
  useAddresses,
} from '@payloadcms/plugin-ecommerce/client/react'

import type { CountryCode } from '@pravahaone/core/lib'
import {
  useAddressFormatsLoaded,
  useRefusalMessage,
} from '@pravahaone/core/react'
import {
  PostalAddressFields,
  postalAddressForEdit,
  postalAddressForSave,
  postalAddressLine,
  postalAddressProblems,
  problemsAfterEdit,
  useHonorificPrefixOptions,
  type PostalAddressProblems,
  type PostalAddressValue,
} from '@pravahaone/next/profile'
import { saveAccount } from '@pravahaone/payload-profile/api'
import { PROFILE_FIELD_REFUSALS } from '@pravahaone/payload-profile/lib'
import type { User } from '@pravahaone/payload-profile/types'
import { refuseForm, usePravahaForm } from '@pravahaone/ui/components/form/form'
import { Button } from '@pravahaone/ui/components/ui/button'

import {
  hasSavedProfileAddress,
  prefillCheckoutAddress,
} from './prefill-checkout-address'

/** A new address as the customer gives it, with who receives it. */
type NewAddress = {
  address: PostalAddressValue
  company: string
  firstName: string
  lastName: string
  phone: string
  saveToProfile: boolean
  title: string
}

/** The countries the ecommerce plugin ships to. */
const SHIPPING_COUNTRIES = defaultCountries.map((option) => option.value)

/** The list before the provider's first fetch: one array, not one a render. */
const NO_ADDRESSES: readonly never[] = []

/**
 * The checkout's address step: pick a saved shipping address or add one,
 * with the offer to keep it on the profile too. It is on the plugin's own
 * `addresses` collection rather than the profile's address rows: it is the
 * plugin's address-book model its checkout reads, a customer can ship somewhere that is not
 * their own address without it entering their profile, and an order's
 * shipping address is a snapshot taken at confirmation, so an address-book
 * row can change later without touching a past order. A returning
 * customer picks from their saved addresses; "add a new address" opens
 * the form, prefilled from the profile, with the offer to save the
 * address to the profile too when it has none. The chosen address is the
 * order's shipping address and its country prices the shipping. The
 * address itself is profile's `PostalAddressFields`, the same fields and
 * rules as the account's, held to the countries the plugin ships to.
 */
export const CheckoutAddressStep = ({
  defaultCountry,
  onSelect,
  selectedId,
  user,
}: {
  defaultCountry: CountryCode
  /** Called with the chosen address, and with the one just saved. */
  onSelect: (address: null | { country: string; id: string }) => void
  selectedId: null | string
  user: User
}) => {
  const t = useTranslations('store.address')
  const refusal = useRefusalMessage(PROFILE_FIELD_REFUSALS)
  const locale = useLocale()
  // `addresses` is undefined until the provider's first fetch resolves.
  const { addresses: fetchedAddresses, createAddress } = useAddresses()
  const addresses = fetchedAddresses ?? NO_ADDRESSES

  const titles = useHonorificPrefixOptions(user?.honorificPrefix)
  const prefill = useMemo(
    () => prefillCheckoutAddress(user, SHIPPING_COUNTRIES, titles),
    [titles, user],
  )
  const hasProfileAddress = hasSavedProfileAddress(user)

  // The list is the default whenever there is one to show; the form is
  // what a customer without addresses sees, or one who asked for it. The
  // choice is derived rather than stored, since the addresses arrive
  // after the first render.
  const [adding, setAdding] = useState(false)
  const mode: 'form' | 'pick' =
    adding || addresses.length === 0 ? 'form' : 'pick'
  // The first saved address is chosen until the customer picks another;
  // one just saved is chosen once the list has it. The plugin's create
  // returns nothing, so a save marks that the newest is wanted before it
  // starts, and the list arriving with it chooses it.
  const selectNewest = useRef(false)
  useEffect(() => {
    if (addresses.length === 0) return
    const listed = addresses.some(
      (address) => String(address.id) === selectedId,
    )
    if (selectNewest.current) {
      const newest = [...addresses].sort((a, b) =>
        String(b.createdAt ?? '').localeCompare(String(a.createdAt ?? '')),
      )[0]!
      selectNewest.current = false
      onSelect({ country: String(newest.country ?? ''), id: String(newest.id) })
    } else if (!listed) {
      const first = addresses[0]!
      onSelect({ country: String(first.country ?? ''), id: String(first.id) })
    }
  }, [addresses, onSelect, selectedId])
  // The profile's address where the plugin ships to its country; the
  // site's default country, or the first the plugin lists, otherwise.
  const [prefilled] = useState<NewAddress>(() => {
    const shipsTo = (country?: string) =>
      !!country && SHIPPING_COUNTRIES.includes(country)
    const country = shipsTo(prefill.country)
      ? prefill.country!
      : shipsTo(defaultCountry)
        ? defaultCountry
        : SHIPPING_COUNTRIES[0]!
    return {
      address: postalAddressForEdit({
        city: prefill.city ?? '',
        country,
        extendedAddress: prefill.addressLine2 ?? '',
        postalCode: prefill.postalCode ?? '',
        state: prefill.state ?? '',
        streetAddress: prefill.addressLine1 ?? '',
      }),
      company: '',
      firstName: prefill.firstName ?? '',
      lastName: prefill.lastName ?? '',
      phone: prefill.phone ?? '',
      saveToProfile: false,
      title: prefill.title ?? '',
    }
  })
  const [problems, setProblems] = useState<PostalAddressProblems>({})
  useAddressFormatsLoaded(
    addresses.map((saved) => String(saved.country ?? defaultCountry)),
  )

  const saveAddressToProfile = async (saved: PostalAddressValue) => {
    const kept = user.addresses ?? []
    const result = await saveAccount(user.id, {
      addresses: [
        ...kept,
        {
          streetAddress: saved.streetAddress,
          extendedAddress: saved.extendedAddress || undefined,
          city: saved.city,
          state: saved.state,
          postalCode: saved.postalCode,
          country: saved.country as CountryCode,
          isPrimary: kept.length === 0,
        },
      ],
    })
    if (!result.ok) {
      throw new Error(refusal(result.refused, t('profileSaveFailed')))
    }
  }

  const form = usePravahaForm({
    defaultValues: prefilled,
    onSubmit: async ({ formApi, value }) => {
      const found = postalAddressProblems(value.address)
      setProblems(found)
      if (Object.keys(found).length > 0) return
      const saved = postalAddressForSave(value.address)

      selectNewest.current = true
      try {
        await createAddress({
          addressLine1: saved.streetAddress,
          addressLine2: saved.extendedAddress || undefined,
          city: saved.city || undefined,
          company: value.company.trim() || undefined,
          country: saved.country,
          firstName: value.firstName.trim() || undefined,
          lastName: value.lastName.trim() || undefined,
          phone: value.phone.trim() || undefined,
          postalCode: saved.postalCode || undefined,
          state: saved.state || undefined,
          title: value.title.trim() || undefined,
        })

        // The checkout address is saved by now; a failure here is reported
        // and blocks nothing, the two writes being independent by design.
        if (value.saveToProfile && !hasProfileAddress) {
          await saveAddressToProfile(saved)
        }

        setAdding(false)
      } catch (submitError) {
        selectNewest.current = false
        refuseForm(
          formApi,
          submitError instanceof Error ? submitError.message : t('saveFailed'),
        )
      }
    },
  })

  if (fetchedAddresses === undefined) {
    return <p className="text-sm opacity-70">{t('loading')}</p>
  }

  if (mode === 'pick') {
    return (
      <div className="flex flex-col gap-3">
        <ul className="flex flex-col gap-2">
          {addresses.map((address) => (
            <li key={address.id}>
              <label
                className={cn(
                  'flex cursor-pointer items-start gap-3 rounded-md border p-3 text-sm',
                  String(address.id) === selectedId && 'border-foreground',
                )}
              >
                <input
                  checked={String(address.id) === selectedId}
                  className="mt-1"
                  name="checkout-address"
                  onChange={() =>
                    onSelect({
                      country: String(address.country ?? ''),
                      id: String(address.id),
                    })
                  }
                  type="radio"
                />
                <span className="flex flex-col">
                  {[
                    address.title,
                    [address.firstName, address.lastName]
                      .filter(Boolean)
                      .join(' '),
                  ]
                    .filter(Boolean)
                    .join(' — ') || t('saved')}
                  <div className="opacity-70">
                    {postalAddressLine(
                      {
                        city: address.city ?? '',
                        country: String(address.country ?? defaultCountry),
                        extendedAddress: address.addressLine2 ?? '',
                        postalCode: address.postalCode ?? '',
                        state: address.state ?? '',
                        streetAddress: address.addressLine1 ?? '',
                      },
                      { defaultCountry, locale },
                    )}
                  </div>
                </span>
              </label>
            </li>
          ))}
        </ul>
        <Button type="button" variant="outline" onClick={() => setAdding(true)}>
          {t('addNew')}
        </Button>
      </div>
    )
  }

  return (
    <form.AppForm>
      <form.FormRoot className="flex flex-col gap-4">
        <div className="grid grid-cols-2 gap-3">
          <form.AppField name="firstName">
            {(field) => (
              <field.TextField
                id="checkout-address-first-name"
                label={t('firstName')}
              />
            )}
          </form.AppField>
          <form.AppField name="lastName">
            {(field) => (
              <field.TextField
                id="checkout-address-last-name"
                label={t('lastName')}
              />
            )}
          </form.AppField>
        </div>

        <form.AppField name="company">
          {(field) => (
            <field.TextField
              id="checkout-address-company"
              label={t('company')}
            />
          )}
        </form.AppField>

        <form.Field name="address">
          {(field) => (
            <PostalAddressFields
              countries={SHIPPING_COUNTRIES}
              idPrefix="checkout-address"
              locale={locale}
              onChange={(next) => {
                setProblems((current) =>
                  problemsAfterEdit(current, field.state.value, next),
                )
                field.handleChange(next)
              }}
              problems={problems}
              value={field.state.value}
            />
          )}
        </form.Field>

        <form.AppField name="phone">
          {(field) => (
            <field.TextField
              id="checkout-address-phone"
              label={t('phone')}
              type="tel"
            />
          )}
        </form.AppField>

        {!hasProfileAddress && (
          <form.AppField name="saveToProfile">
            {(field) => (
              <field.CheckboxField>{t('saveToProfile')}</field.CheckboxField>
            )}
          </form.AppField>
        )}

        <form.FormMessage />

        <div className="flex gap-2">
          {addresses.length > 0 && (
            <form.Subscribe selector={(state) => state.isSubmitting}>
              {(submitting) => (
                <Button
                  disabled={submitting}
                  type="button"
                  variant="outline"
                  onClick={() => setAdding(false)}
                >
                  {t('cancel')}
                </Button>
              )}
            </form.Subscribe>
          )}
          <form.SubmitButton pendingLabel={t('saving')}>
            {t('save')}
          </form.SubmitButton>
        </div>
      </form.FormRoot>
    </form.AppForm>
  )
}
