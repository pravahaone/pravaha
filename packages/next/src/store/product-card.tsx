'use client'

import Link from 'next/link'
import { useTranslations } from 'next-intl'

import { useCurrency } from '@payloadcms/plugin-ecommerce/client/react'

import { Media, useFormattingLocale } from '@pravahaone/next/content'
import { getPrice, buildProductPath } from '@pravahaone/payload-store/lib'
import type {
  Media as MediaType,
  Product,
  Variant,
} from '@pravahaone/payload-store/types'
import { Badge } from '@pravahaone/ui/components/ui/badge'
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from '@pravahaone/ui/components/ui/card'

import { isPopulated } from './is-populated'

/**
 * One tile of the catalog grid: a link to the product's page, no "add
 * to cart", since a product with variants needs its options picked first
 * and that belongs on one product's page. A variant product shows the
 * lowest price among its real variants. The whole card is the link.
 */
export function ProductCard({
  locale,
  product,
}: {
  locale: string
  product: Product
}) {
  const { currency, formatCurrency } = useCurrency()
  const formatAs = useFormattingLocale()
  const t = useTranslations('store.catalog')

  const images = (product.images ?? []).filter(
    (image): image is typeof image & { media: MediaType } =>
      typeof image.media === 'object' && image.media !== null,
  )
  const primaryImage = images.find((image) => image.isPrimary) ?? images[0]

  const variantPrices = (product.variants?.docs ?? [])
    .filter(isPopulated<Variant>)
    .map((variant) => getPrice(variant, currency.code))
    .filter((price): price is number => typeof price === 'number')

  const price = product.enableVariants
    ? variantPrices.length > 0
      ? Math.min(...variantPrices)
      : undefined
    : getPrice(product, currency.code)

  const priceLabel =
    price === undefined
      ? null
      : product.enableVariants
        ? t('from', { price: formatCurrency(price, { locale: formatAs }) })
        : formatCurrency(price, { locale: formatAs })
  // A sale's earlier price, struck through, where the product has one.
  const was =
    !product.enableVariants &&
    typeof price === 'number' &&
    typeof product.compareAtPrice === 'number' &&
    product.compareAtPrice > price
      ? formatCurrency(product.compareAtPrice, { locale: formatAs })
      : null

  return (
    <Card className="relative isolate h-full overflow-hidden pt-0">
      <CardHeader className="p-0">
        {primaryImage ? (
          <Media resource={primaryImage.media} size="33vw" />
        ) : (
          // A product may have no images yet; the placeholder keeps the
          // row's cards the same height.
          <div aria-hidden className="aspect-square bg-muted" />
        )}
      </CardHeader>
      <CardContent>
        <CardTitle>
          <h3>
            <Link
              className="before:absolute before:inset-0"
              href={buildProductPath(locale, product.slug ?? '')}
            >
              {product.title}
            </Link>
          </h3>
        </CardTitle>
        {priceLabel && (
          <CardDescription className="mt-2 text-base text-foreground">
            {priceLabel}
            {was ? (
              <s className="ms-2 text-sm text-muted-foreground">
                <span className="sr-only">{t('wasPrice')} </span>
                {was}
              </s>
            ) : null}
          </CardDescription>
        )}
      </CardContent>
      {product.isBundle && (
        <CardFooter>
          <Badge variant="outline">{t('bundle')}</Badge>
        </CardFooter>
      )}
    </Card>
  )
}
