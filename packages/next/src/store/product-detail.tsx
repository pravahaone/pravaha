import { Suspense } from 'react'
import Link from 'next/link'
import { getTranslations } from 'next-intl/server'

import { RichText } from '@pravahaone/next/content'
import {
  IDENTIFIER_TYPE_OPTIONS,
  buildProductPath,
} from '@pravahaone/payload-store/lib'
import type {
  Media as MediaType,
  Product,
} from '@pravahaone/payload-store/types'
import { PageHeader } from '@pravahaone/ui/components/layout/page-header'
import { Section } from '@pravahaone/ui/components/layout/section'

import { AddToCartSection } from './add-to-cart-section'
import { ProductGallery } from './product-gallery'

const identifierTypeLabels: Record<string, string> = Object.fromEntries(
  IDENTIFIER_TYPE_OPTIONS.map(({ label, value }) => [value, label]),
)

/**
 * A product's page: the gallery, the picker and "add to cart", the
 * description, the identifiers and, for a bundle, what it includes.
 * Server-rendered from a product read at depth two; the price and the
 * cart need the store's client context and live in `AddToCartSection`,
 * inside the Suspense boundary its search-params read requires.
 */
export async function ProductDetail({
  locale,
  product,
}: {
  locale: string
  product: Product
}) {
  const t = await getTranslations({ locale, namespace: 'store.product' })
  const images = (product.images ?? [])
    .filter(
      (image): image is typeof image & { media: MediaType } =>
        typeof image.media === 'object' && image.media !== null,
    )
    .sort((a, b) => Number(b.isPrimary) - Number(a.isPrimary))

  const identifiers = product.identifiers ?? []
  const bundleItems = product.isBundle ? (product.bundleItems ?? []) : []

  return (
    <article>
      <PageHeader title={product.title} />

      <Section as="div" flush="top">
        <div className="grid gap-10 lg:grid-cols-2">
          <ProductGallery images={images} />

          <div className="flex flex-col gap-8">
            <Suspense
              fallback={
                <p className="text-sm text-muted-foreground">{t('loading')}</p>
              }
            >
              <AddToCartSection locale={locale} product={product} />
            </Suspense>

            {product.description && (
              <RichText data={product.description} enableGutter={false} />
            )}

            {identifiers.length > 0 && (
              <div className="flex flex-col gap-2">
                <h2 className="text-sm font-medium">{t('identifiers')}</h2>
                <dl className="flex flex-col gap-1 text-sm">
                  {identifiers.map((identifier) => (
                    <div className="flex gap-2" key={identifier.id}>
                      <dt className="font-medium text-foreground">
                        {identifier.type === 'other' && identifier.label
                          ? identifier.label
                          : identifier.type === 'other'
                            ? t('identifierOther')
                            : (identifierTypeLabels[identifier.type] ??
                              identifier.type)}
                      </dt>
                      <dd className="text-muted-foreground">
                        {identifier.value}
                      </dd>
                    </div>
                  ))}
                </dl>
              </div>
            )}

            {bundleItems.length > 0 && (
              <div className="flex flex-col gap-2">
                <h2 className="text-sm font-medium">{t('bundleIncludes')}</h2>
                <ul className="flex flex-col gap-2 text-sm">
                  {bundleItems.map((item) => {
                    const bundledProduct =
                      typeof item.product === 'object' ? item.product : null
                    if (!bundledProduct) return null
                    return (
                      <li
                        className="flex items-center justify-between gap-4"
                        key={item.id}
                      >
                        <Link
                          className="text-muted-foreground transition-colors hover:text-foreground"
                          href={buildProductPath(
                            locale,
                            bundledProduct.slug ?? '',
                          )}
                        >
                          {bundledProduct.title}
                        </Link>
                        <span className="text-muted-foreground">
                          × {item.quantity}
                        </span>
                      </li>
                    )
                  })}
                </ul>
              </div>
            )}
          </div>
        </div>
      </Section>
    </article>
  )
}
