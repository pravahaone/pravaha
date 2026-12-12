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
  currencyFor,
  isStorePath,
  priceFieldsOf,
} from '@pravahaone/payload-store/lib'

/** Where the provider keeps a cart's id, and `<key>_secret` a guest cart's secret; not a plain `cart` a site's script may use. */
const CART_STORAGE_KEY = 'store:cart'

/**
 * Returns the secret of the guest cart the provider keeps in this browser
 * and never hands out, which the store's own requests name the cart by;
 * none for a member's cart, or where storage is closed.
 */
export const guestCartSecret = (): string | undefined =>
  readStored('local', `${CART_STORAGE_KEY}_secret`) ?? undefined

/** The id of the guest cart this browser holds by its secret, if it holds one. */
const storedGuestCart = (): string | undefined =>
  guestCartSecret()
    ? (readStored('local', CART_STORAGE_KEY) ?? undefined)
    : undefined

/**
 * Hands the guest cart this browser holds to the account signed in when
 * the store mounts, through the plugin's `onLogin`: moved to them, or
 * merged into the cart they already have. The cart is read before the
 * provider rewrites storage, and the plugin is asked only while it holds
 * that cart and knows the account, since it moves the cart it holds.
 */
function ClaimGuestCart() {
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
 * Mounts the plugin's `EcommerceProvider` only while the route is inside
 * the store; everywhere else the children pass through and no cart state
 * or fetch exists. Sits above the header and footer, not around the page
 * alone, so the header's cart icon has the provider on the same pages the
 * store's content does.
 *
 * Crossing the store boundary therefore remounts everything beneath (the
 * header's measured height, a dismissal storage could not keep), which a
 * visitor does rarely; the alternative is a cart fetch on every page.
 *
 * The cart query resolves three hops so a cart line can show its
 * variant's option labels with the type each belongs to, and names the
 * fields the plugin's default `populate` would otherwise strip from the
 * resolved product and variant (its default keeps only the price). The
 * payment methods are the module's Stripe adapter and payment when the
 * order is collected; whether the site has Stripe configured, and
 * whether it takes payment at pickup, are the checkout's to learn.
 */
export function StoreProvider({
  children,
  currency: code = 'USD',
}: {
  children: ReactNode
  /** The store's currency code, the same one `storePlugin()` was given (the site's `currency`). */
  currency?: string
}) {
  const pathname = usePathname()
  const currency = useMemo(() => currencyFor(code), [code])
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
            ...priceFieldsOf(currency.code),
          },
          variants: {
            description: true as const,
            images: true as const,
            options: true as const,
            ...priceFieldsOf(currency.code),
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
      // shortcut: Payload 4.0.0-beta.14's provider always reads an addresses collection (`users/me` answers with no docs), as `addresses: false` is not honored, remove once it is.
      addressesSlug={'users/me' as never}
      api={api}
      currenciesConfig={currenciesConfig}
      paymentMethods={STORE_PAYMENT_METHODS}
      syncLocalStorage={{ key: CART_STORAGE_KEY }}
    >
      <ClaimGuestCart />
      {children}
    </EcommerceProvider>
  )
}
