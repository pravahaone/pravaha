import { cache } from 'react'
import type { Metadata } from 'next'
import { notFound } from 'next/navigation'
import { getTranslations } from 'next-intl/server'

import { getDefaultCountry } from '@pravahaone/core/lib'
import { Checkout, ProductDetail, StoreCatalog } from '@pravahaone/next/store'
import { isStripeConfigured } from '@pravahaone/payload-payment/stripe'
import { getMemberPolicy } from '@pravahaone/payload-profile/account'
import { getReturnedSession } from '@pravahaone/payload-store/lib'
import { createStoreServer } from '@pravahaone/payload-store/server'
import { PageHeader } from '@pravahaone/ui/components/layout/page-header'
import { Section } from '@pravahaone/ui/components/layout/section'

import type { ConfigArg, LayoutArgs, ViewArgs } from '../shared/args'
import { getIndexedRobots } from '../shared/robots'
import { getRouteParams } from '../shared/route-params'
import {
  bindModuleServer,
  getContentServer,
  requireLocale,
  generateLocaleParams,
  createMetadataGenerator,
  loadPayload,
  loadPravahaConfig,
  getSearchParam,
} from '../shared/site'

const getStoreServer = (config: ConfigArg) =>
  bindModuleServer(config, createStoreServer)

/**
 * The catalog, the store's landing page, for the facet, the search and the
 * page the URL chooses (`?category=`, `?collection=`, `?q=`, `?page=`):
 * the products are read for it on the server, so a request is answered as
 * the catalog stands.
 */
export async function StorePage({ config, params, searchParams }: ViewArgs) {
  const locale = await requireLocale(config, (await params).locale)
  const t = await getTranslations({ locale, namespace: 'store.pages' })
  const query = (await searchParams) ?? {}
  const catalog = await getStoreServer(config).getCatalog({
    category: getSearchParam(query.category),
    collection: getSearchParam(query.collection),
    locale,
    page: getSearchParam(query.page),
    search: getSearchParam(query.q),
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
  const locale = await requireLocale(config, (await params).locale)
  const t = await getTranslations({ locale, namespace: 'store.pages' })
  return {
    title: t('metaTitle', {
      site: await getContentServer(config).siteNameOf(locale),
    }),
  }
}

/** The checkout's chrome: its heading. */
export async function CheckoutLayout({ children, config, params }: LayoutArgs) {
  const locale = await requireLocale(config, (await params).locale)
  const t = await getTranslations({ locale, namespace: 'store.pages' })

  return (
    <div className="container mx-auto max-w-3xl py-16">
      <h1 className="mb-8 text-3xl font-semibold">{t('checkout')}</h1>
      {children}
    </div>
  )
}

/** Returns the checkout's title, kept from crawlers. */
export const generateCheckoutMetadata = createMetadataGenerator(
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
  const locale = await requireLocale(config, (await params).locale)
  const query = (await searchParams) ?? {}
  const payload = await loadPayload(config)
  const content = getContentServer(config)
  const [termsSlug, privacySlug] = await Promise.all([
    content.getCachedLegalDocumentSlug('terms')(),
    content.getCachedLegalDocumentSlug('privacy')(),
  ])

  return (
    <Checkout
      defaultCountry={getDefaultCountry(
        (await loadPravahaConfig(config)).site.country,
      )}
      locale={locale}
      pickupLocations={await getStoreServer(config).getPickupLocations({
        locale,
      })}
      returnedSession={getReturnedSession((name) =>
        getSearchParam(query[name]),
      )}
      stripeConfigured={isStripeConfigured(payload)}
      terms={
        termsSlug
          ? {
              minimumAge: getMemberPolicy(payload).minimumAge,
              privacyHref: privacySlug && `/${locale}/legal/${privacySlug}`,
              termsHref: `/${locale}/legal/${termsSlug}`,
            }
          : null
      }
    />
  )
}

type ProductArgs = ViewArgs<{ locale: string; slug?: string }>

/** Reads a product once per request, for its page and its metadata. */
const getCachedProduct = cache(
  async (config: ConfigArg, slug: string, locale: string) =>
    getStoreServer(config).getProductBySlug({ locale, slug }),
)

/**
 * Returns every published product in every language, for the pages' static
 * params.
 */
export async function generateProductParams(config: ConfigArg) {
  const payload = await loadPayload(config)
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
  return (await generateLocaleParams(config)).flatMap(({ locale }) =>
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
  const { locale: raw, slug = '' } = await getRouteParams(params)
  const locale = await requireLocale(config, raw)
  const product = await getCachedProduct(config, slug, locale)
  if (!product) notFound()

  return <ProductDetail locale={locale} product={product} />
}

/** Returns a product's metadata, from its own fields. */
export async function generateProductMetadata({
  config,
  params,
}: ProductArgs): Promise<Metadata> {
  const { locale: raw, slug = '' } = await getRouteParams(params)
  const locale = await requireLocale(config, raw)
  const product = await getCachedProduct(config, slug, locale)
  if (!product) return {}
  // The gallery's lead picture, as the catalog picks it; never a video.
  const cover = [...(product.images ?? [])]
    .sort((a, b) => Number(b.isPrimary ?? 0) - Number(a.isPrimary ?? 0))
    .map(({ media }) => media as null | number | string | { mimeType?: string })
    .find(
      (media) =>
        typeof media === 'object' && media?.mimeType?.startsWith('image/'),
    )

  return {
    ...(await getContentServer(config).generateMeta({
      collection: 'products',
      doc: { ...product, cover } as never,
      locale,
    })),
    robots: getIndexedRobots(),
  }
}
