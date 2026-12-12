import { notFound } from 'next/navigation'

import { GuestOrderSection, OrdersSection } from '@pravahaone/next/store'
import { stripeConfigured } from '@pravahaone/payload-payment/stripe'
import { storeOptions } from '@pravahaone/payload-store'
import { returnedPaymentOf } from '@pravahaone/payload-store/lib'

import type { ViewArgs } from '../shared/args'
import { localeIn, pageMetadata, payloadOf, searchParam } from '../shared/site'

/**
 * The account's tab of the member's orders, rendered per request since it
 * reads its query: the order the checkout just placed (`?placed=`) and a
 * payment made again, back from Stripe's page. Whether Stripe is set up and
 * the store's currency are read on the server and handed down.
 */
export async function AccountOrdersPage({
  config,
  params,
  searchParams,
}: ViewArgs) {
  const locale = await localeIn(config, (await params).locale)
  const payload = await payloadOf(config)
  const query = (await searchParams) ?? {}
  const get = (name: string) => searchParam(query[name])

  return (
    <OrdersSection
      currency={storeOptions(payload).currency.code}
      locale={locale}
      placed={get('placed')}
      returnedPayment={returnedPaymentOf(get)}
      stripeConfigured={stripeConfigured(payload)}
    />
  )
}

type GuestOrderArgs = ViewArgs<{ id?: string; locale: string }>

/**
 * A guest's order, opened by its link's key, rendered per request since it
 * reads its query: the key, the order the checkout just placed and a
 * payment made again, back from Stripe's page. A link with no key opens
 * nothing.
 */
export async function GuestOrderPage({
  config,
  params,
  searchParams,
}: GuestOrderArgs) {
  const { id = '', locale: raw } = await params
  const locale = await localeIn(config, raw)
  const payload = await payloadOf(config)
  const query = (await searchParams) ?? {}
  const get = (name: string) => searchParam(query[name])
  const key = get('key')
  if (!key) notFound()

  return (
    <div className="container mx-auto max-w-3xl py-16">
      <GuestOrderSection
        currency={storeOptions(payload).currency.code}
        locale={locale}
        orderId={id}
        orderKey={key}
        placed={get('placed')}
        returnedPayment={returnedPaymentOf(get)}
        stripeConfigured={stripeConfigured(payload)}
      />
    </div>
  )
}

/** Returns a guest's order's title, kept from crawlers: the link is theirs. */
export const generateGuestOrderMetadata = pageMetadata('store.pages', 'order', {
  robots: { follow: false, index: false },
})
