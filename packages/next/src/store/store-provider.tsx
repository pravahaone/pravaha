'use client'

import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { usePathname } from 'next/navigation'

import {
  EcommerceProvider,
  useEcommerce,
} from '@payloadcms/plugin-ecommerce/client/react'

import { readStored } from '@pravahaone/core/api'
import { STORE_PAYMENT_METHODS } from '@pravahaone/payload-store/client/react'
import {
  createCurrency,
  isStorePath,
  getPriceFields,
} from '@pravahaone/payload-store/lib'

/** The storage key of the cart's id; `<key>_secret` holds a guest's secret. */
const CART_STORAGE_KEY = 'store:cart'

/**
 * Returns the secret of the guest cart the provider keeps in this browser
 * and never hands out, which the store's own requests name the cart by;
 * none for a member's cart, or where storage is closed.
 */
export const getGuestCartSecret = (): string | undefined =>
  readStored('local', `${CART_STORAGE_KEY}_secret`) ?? undefined

/** Returns the id of the guest cart this browser holds by its secret. */
const storedGuestCart = (): string | undefined =>
  getGuestCartSecret()
    ? (readStored('local', CART_STORAGE_KEY) ?? undefined)
    : undefined

/**
 * An effect that hands the guest cart this browser holds to the account
 * signed in when the store mounts, through the plugin's `onLogin`: moved to
 * them, or merged into the cart they already have. The cart is read before
 * the provider rewrites storage, and the plugin is asked only while it
 * holds that cart and knows the account, since it moves the cart it holds.
 */
function GuestCartClaimEffect() {
  const { cart, onLogin, user } = useEcommerce()
  const [guestCart] = useState(storedGuestCart)
  const asked = useRef(false)
  useEffect(() => {
    if (asked.current || !user || !guestCart) return
    if (cart?.id == null || String(cart.id) !== guestCart) return
    asked.current = true
    // It rejects only when it cannot read the account, before anything moved.
    onLogin().catch(() => undefined)
  }, [cart?.id, guestCart, onLogin, user])
  return null
}

/**
 * The ecommerce plugin's `EcommerceProvider`, mounted only while the route
 * is inside the store; elsewhere the children pass through and no cart
 * state or request exists. It sits above the header and footer, so the
 * header's cart icon has the provider on the same pages as the store.
 * Crossing into or out of the store remounts everything beneath it.
 *
 * The cart query resolves three levels so a cart line can show its
 * variant's option labels with their types, and names the fields the
 * plugin's default `populate` would strip from the product and variant.
 */
export function StoreProvider({
  children,
  currency: code = 'USD',
}: {
  children: ReactNode
  /** The store's currency code, the one `storePlugin()` was given. */
  currency?: string
}) {
  const pathname = usePathname()
  const currency = useMemo(() => createCurrency(code), [code])
  const api = useMemo(
    () => ({
      cartsFetchQuery: {
        depth: 3,
        populate: {
          products: {
            description: true as const,
            images: true as const,
            slug: true as const,
            title: true as const,
            ...getPriceFields(currency.code),
          },
          variants: {
            description: true as const,
            images: true as const,
            options: true as const,
            ...getPriceFields(currency.code),
          },
        },
      },
    }),
    [currency.code],
  )
  const currenciesConfig = useMemo(
    () => ({ defaultCurrency: currency.code, supportedCurrencies: [currency] }),
    [currency],
  )

  if (!isStorePath(pathname)) {
    return <>{children}</>
  }

  return (
    <EcommerceProvider
      // The address book is left out; `users/me` answers the provider's read.
      addressesSlug={'users/me' as never}
      api={api}
      currenciesConfig={currenciesConfig}
      paymentMethods={STORE_PAYMENT_METHODS}
      syncLocalStorage={{ key: CART_STORAGE_KEY }}
    >
      <GuestCartClaimEffect />
      {children}
    </EcommerceProvider>
  )
}
