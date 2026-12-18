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
export const getStoredGuestCart = (): string | undefined =>
  getGuestCartSecret()
    ? (readStored('local', CART_STORAGE_KEY) ?? undefined)
    : undefined

/** The guest cart this browser holds by its secret, with that secret. */
const getStoredGuest = (): undefined | { id: string; secret: string } => {
  const id = getStoredGuestCart()
  const secret = getGuestCartSecret()
  return id && secret ? { id, secret } : undefined
}

/** The id of a cart a join field lists, as an id or as the cart itself. */
const getListedId = (listed: unknown): string | undefined => {
  const id =
    typeof listed === 'object' && listed !== null
      ? (listed as { id?: unknown }).id
      : listed
  return typeof id === 'string' || typeof id === 'number'
    ? String(id)
    : undefined
}

/**
 * An effect that hands the guest cart this browser holds to the account
 * signed in when the store mounts: moved to them through the plugin's
 * `onLogin`, or joined to the cart they already have. The guest cart and
 * its secret are read before the provider rewrites storage.
 *
 * The provider loads the guest cart and the account's cart side by side
 * and shows whichever answers last, so the join does not lean on which one
 * it shows. It waits until the guest cart has answered, then empties the
 * provider, joins the two on the server, and loads the account afresh,
 * which leaves no secret behind. The account's first load may still answer
 * after that with what it read before the join, so the cart's next change
 * is read once more.
 */
function GuestCartClaimEffect() {
  const { cart, clearSession, mergeCart, onLogin, refreshCart, user } =
    useEcommerce()
  const [guest] = useState(getStoredGuest)
  const [reached, setReached] = useState<'joined' | 'loaded'>()
  const step = useRef<'done' | 'join' | 'load' | 'wait' | 'watch'>('wait')
  const loaded = useRef<unknown>(undefined)
  useEffect(() => {
    if (!guest || step.current === 'done') return
    if (step.current === 'join') {
      if (reached !== 'joined') return
      step.current = 'load'
      void onLogin()
        .catch(() => undefined)
        .finally(() => setReached('loaded'))
      return
    }
    if (step.current === 'load') {
      if (reached !== 'loaded') return
      step.current = 'watch'
      loaded.current = cart
      return
    }
    if (step.current === 'watch') {
      if (cart === loaded.current) return
      step.current = 'done'
      void refreshCart()
      return
    }
    if (!user || cart?.id == null) return
    const shown = String(cart.id)
    const own = getListedId(
      (user as { cart?: { docs?: unknown[] } }).cart?.docs?.[0],
    )
    if (own === undefined) {
      if (shown !== guest.id) return
      step.current = 'done'
      // It rejects only when it cannot read the account, before a move.
      onLogin().catch(() => undefined)
      return
    }
    const join = () => {
      step.current = 'join'
      clearSession()
      void mergeCart(own, guest.id, guest.secret)
        .catch(() => undefined)
        .finally(() => setReached('joined'))
    }
    if (shown === guest.id) return join()
    // The account's cart shows. Once the provider has stored it beside the
    // guest's secret, the guest cart answered in the same render.
    queueMicrotask(() => {
      if (step.current !== 'wait') return
      if (readStored('local', CART_STORAGE_KEY) !== shown) return
      if (getGuestCartSecret() === guest.secret) join()
    })
  }, [
    cart,
    clearSession,
    guest,
    mergeCart,
    onLogin,
    reached,
    refreshCart,
    user,
  ])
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
