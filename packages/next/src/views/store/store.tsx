import { cache } from 'react'
import type { Metadata } from 'next'
import { notFound } from 'next/navigation'
import { getTranslations } from 'next-intl/server'

import { defaultCountry } from '@pravahaone/core/lib'
import { Checkout, ProductDetail, StoreCatalog } from '@pravahaone/next/store'
import { stripeConfigured } from '@pravahaone/payload-payment/stripe'
import { memberPolicy } from '@pravahaone/payload-profile/account'
import { returnedSessionOf } from '@pravahaone/payload-store/lib'
import { storeServer } from '@pravahaone/payload-store/server'
import { PageHeader } from '@pravahaone/ui/components/layout/page-header'
import { Section } from '@pravahaone/ui/components/layout/section'

import type { ConfigArg, LayoutArgs, ViewArgs } from '../shared/args'
import {
  bound,
  contentOf,
  localeIn,
  localeParams,
  pageMetadata,
  payloadOf,
  pravahaOf,
  searchParam,
} from '../shared/site'

const storeOf = (config: ConfigArg) => bound(config, storeServer)

/**
 * The catalog, the store's landing page, for the facet, the search and the
 * page the URL chooses (`?category=`, `?collection=`, `?q=`, `?page=`):
 * the products are read for it on the server, so a request is answered as
 * the catalog stands.
 */
export async function StorePage({ config, params, searchParams }: ViewArgs) {
  const locale = await localeIn(config, (await params).locale)
  const t = await getTranslations({ locale, namespace: 'store.pages' })
  const query = (await searchParams) ?? {}
  const catalog = await storeOf(config).getCatalog({
    category: searchParam(query.category),
    collection: searchParam(query.collection),
    locale,
    page: searchParam(query.page),
    search: searchParam(query.q),
  })

  return (
    <>
      <PageHeader title={t('shop')} />
      <Section as="div" flush="top">
        <StoreCatalog {...catalog} locale={locale} />
      </Section>
    </>
  )
}

/** Returns the catalog's title, with the site's name. */
export async function generateStoreMetadata({
  config,
  params,
}: ViewArgs): Promise<Metadata> {
  const locale = await localeIn(config, (await params).locale)
  const t = await getTranslations({ locale, namespace: 'store.pages' })
  return {
    title: t('metaTitle', { site: await contentOf(config).siteNameOf(locale) }),
  }
}

/** The checkout's chrome: its heading. */
export async function CheckoutLayout({ children, config, params }: LayoutArgs) {
  const locale = await localeIn(config, (await params).locale)
  const t = await getTranslations({ locale, namespace: 'store.pages' })

  return (
    <div className="container mx-auto max-w-3xl py-16">
      <h1 className="mb-8 text-3xl font-semibold">{t('checkout')}</h1>
      {children}
    </div>
  )
}

/** Returns the checkout's title, kept from crawlers. */
export const generateCheckoutMetadata = pageMetadata(
  'store.pages',
  'checkout',
  {
    robots: { follow: false, index: false },
  },
)

/**
 * The checkout, rendered per request since it reads its query: Stripe's
 * Checkout page comes back with its session there. Identity, the cart, the
 * price and the payment resolve in the browser; whether Stripe is set up,
 * the default country, the pickup locations and the published terms the
 * order is placed under are the server's, handed down.
 */
export async function CheckoutPage({ config, params, searchParams }: ViewArgs) {
  const locale = await localeIn(config, (await params).locale)
  const query = (await searchParams) ?? {}
  const payload = await payloadOf(config)
  const content = contentOf(config)
  const [termsSlug, privacySlug] = await Promise.all([
    content.getCachedLegalDocumentSlug('terms')(),
    content.getCachedLegalDocumentSlug('privacy')(),
  ])

  return (
    <Checkout
      defaultCountry={defaultCountry((await pravahaOf(config)).site.country)}
      locale={locale}
      pickupLocations={await storeOf(config).getPickupLocations({ locale })}
      returnedSession={returnedSessionOf((name) => searchParam(query[name]))}
      stripeConfigured={stripeConfigured(payload)}
      terms={
        termsSlug
          ? {
              minimumAge: memberPolicy(payload).minimumAge,
              privacyHref: privacySlug && `/${locale}/legal/${privacySlug}`,
              termsHref: `/${locale}/legal/${termsSlug}`,
            }
          : null
      }
    />
  )
}

type ProductArgs = ViewArgs<{ locale: string; slug?: string }>

/** One read per request for the product's page and its metadata. */
const productOf = cache(
  async (config: ConfigArg, slug: string, locale: string) =>
    storeOf(config).getProductBySlug({ locale, slug }),
)

/** Every published product in every language, for the pages' static params. */
export async function productParams(config: ConfigArg) {
  const payload = await payloadOf(config)
  const result = await payload.find({
    collection: 'products' as never,
    limit: 1000,
    overrideAccess: false,
    pagination: false,
    select: { slug: true } as never,
  })
  const slugs = result.docs
    .map((doc) => (doc as { slug?: null | string }).slug)
    .filter((slug): slug is string => Boolean(slug))
  return (await localeParams(config)).flatMap(({ locale }) =>
    slugs.map((slug) => ({ locale, slug })),
  )
}

/**
 * A product's page, prerendered per published product and revalidated by
 * the product's own hook. A missing or unpublished product is a plain 404:
 * product links are shared directly, and disappearing is the honest
 * outcome.
 */
export async function ProductPage({ config, params }: ProductArgs) {
  const { locale: raw, slug = '' } = await params
  const locale = await localeIn(config, raw)
  const product = await productOf(config, slug, locale)
  if (!product) notFound()

  return <ProductDetail locale={locale} product={product} />
}

/** Returns a product's metadata, from its own fields. */
export async function generateProductMetadata({
  config,
  params,
}: ProductArgs): Promise<Metadata> {
  const { locale: raw, slug = '' } = await params
  const locale = await localeIn(config, raw)
  const product = await productOf(config, slug, locale)
  if (!product) return {}

  return {
    ...(await contentOf(config).generateMeta({
      collection: 'products',
      doc: product,
      locale,
    })),
    robots: { follow: true, index: true },
  }
}
