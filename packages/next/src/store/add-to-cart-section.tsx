'use client'

import { useMemo, useState } from 'react'
import { useSearchParams } from 'next/navigation'
import { useMutation } from '@tanstack/react-query'
import { useTranslations } from 'next-intl'

import {
  useCart,
  useCurrency,
  useEcommerce,
} from '@payloadcms/plugin-ecommerce/client/react'

import { useFormattingLocale } from '@pravahaone/next/content'
import { useCurrentUser } from '@pravahaone/payload-profile/client/react'
import { isSoldOut, getPrice } from '@pravahaone/payload-store/lib'
import type {
  Product,
  Variant,
  VariantOption,
  VariantType,
} from '@pravahaone/payload-store/types'
import { FormStatus } from '@pravahaone/ui/components/feedback/form-status'
import { Button } from '@pravahaone/ui/components/ui/button'
import { Input } from '@pravahaone/ui/components/ui/input'
import { Label } from '@pravahaone/ui/components/ui/label'

import { isPopulated, getVariantTypeId } from './is-populated'

type ResolvedVariant = Omit<Variant, 'options'> & { options: VariantOption[] }

/**
 * The variant picker and "add to cart" of a product's page, for a member
 * or a guest, whose cart the ecommerce plugin opens with a secret. It waits
 * for the session to be read, by the page and, for a member, by the cart's
 * provider, which reads it apart and makes the cart for the account it
 * read: so a member's first item goes in their own cart. The picker is built from the product's variants, grouped by type,
 * so it offers only combinations that exist. `?variant=<id>` preselects
 * one, read in the browser so the page stays static; the page wraps this
 * in a Suspense boundary for that reason.
 */
export function AddToCartSection({
  product,
}: {
  locale: string
  product: Product
}) {
  const { isLoading: userLoading, user: member } = useCurrentUser()
  const { user: cartUser } = useEcommerce()
  const { addItem, cart, isLoading: cartLoading } = useCart()
  const { currency, formatCurrency } = useCurrency()
  const formatAs = useFormattingLocale()
  const t = useTranslations('store.product')
  const searchParams = useSearchParams()

  const [quantity, setQuantity] = useState(1)

  const variantTypes = useMemo(
    () => (product.variantTypes ?? []).filter(isPopulated<VariantType>),
    [product.variantTypes],
  )

  const variants = useMemo<ResolvedVariant[]>(
    () =>
      (product.variants?.docs ?? [])
        .filter(isPopulated<Variant>)
        .map((variant) => ({
          ...variant,
          options: (variant.options ?? []).filter(isPopulated<VariantOption>),
        })),
    [product.variants],
  )

  // Read once, in the initializer, so the picker never flashes empty.
  const [selected, setSelected] = useState<Record<string, string>>(() => {
    const targetId = searchParams.get('variant')
    if (!targetId) return {}
    const match = variants.find((variant) => String(variant.id) === targetId)
    if (!match) return {}
    const preselected: Record<string, string> = {}
    for (const option of match.options) {
      preselected[getVariantTypeId(option)] = String(option.id)
    }
    return preselected
  })

  const optionsByType = useMemo(() => {
    const map = new Map<string, Map<string, VariantOption>>()
    for (const variant of variants) {
      for (const option of variant.options) {
        const typeId = getVariantTypeId(option)
        if (!map.has(typeId)) map.set(typeId, new Map())
        map.get(typeId)?.set(String(option.id), option)
      }
    }
    return map
  }, [variants])

  const allTypesSelected =
    variantTypes.length > 0 &&
    variantTypes.every((type) => selected[String(type.id)] != null)

  const matchedVariant = useMemo(() => {
    if (!product.enableVariants || !allTypesSelected) return null
    const selectedIds = Object.values(selected)
    return (
      variants.find(
        (variant) =>
          variant.options.length === selectedIds.length &&
          selectedIds.every((id) =>
            variant.options.some((option) => String(option.id) === id),
          ),
      ) ?? null
    )
  }, [allTypesSelected, product.enableVariants, selected, variants])

  const activePrice = product.enableVariants
    ? getPrice(matchedVariant, currency.code)
    : getPrice(product, currency.code)
  // A sale's earlier price, struck through: the variant's own, else the
  // product's.
  const compareAt = product.enableVariants
    ? matchedVariant?.compareAtPrice
    : product.compareAtPrice
  const was =
    typeof activePrice === 'number' &&
    typeof compareAt === 'number' &&
    compareAt > activePrice
      ? compareAt
      : null

  // Shown from the counts the page was built with; the checkout decides.
  const soldOut = isSoldOut(product.enableVariants ? matchedVariant : product)
  const canAddToCart =
    !soldOut && (product.enableVariants ? Boolean(matchedVariant) : true)

  // The provider's addItem resolves whether or not the server took the
  // item; the cart it sets anew when it did is the sign.
  const [cartBeforeAdd, setCartBeforeAdd] = useState<unknown>(null)
  const add = useMutation({
    mutationFn: () => {
      setCartBeforeAdd(cart)
      return addItem(
        {
          product: product.id,
          ...(matchedVariant ? { variant: matchedVariant.id } : {}),
        },
        quantity,
      )
    },
  })
  const added = add.isSuccess && cart !== cartBeforeAdd

  if (userLoading || (member && !cartUser)) {
    return <p className="text-sm text-muted-foreground">{t('loading')}</p>
  }

  return (
    <div className="flex flex-col gap-4">
      {typeof activePrice === 'number' ? (
        <p className="text-2xl font-medium">
          {formatCurrency(activePrice, { locale: formatAs })}
          {was !== null ? (
            <s className="ms-3 text-base font-normal text-muted-foreground">
              <span className="sr-only">{t('wasPrice')} </span>
              {formatCurrency(was, { locale: formatAs })}
            </s>
          ) : null}
        </p>
      ) : product.enableVariants ? (
        <p className="text-sm text-muted-foreground">{t('selectOptions')}</p>
      ) : null}
      {soldOut ? <p className="text-sm font-medium">{t('soldOut')}</p> : null}

      {variantTypes.map((type) => {
        const typeId = String(type.id)
        const options = Array.from(optionsByType.get(typeId)?.values() ?? [])
        return (
          <div className="flex flex-col gap-2" key={typeId}>
            <span className="text-sm font-medium">{type.label}</span>
            <div className="flex flex-wrap gap-2">
              {options.map((option) => (
                <Button
                  aria-pressed={selected[typeId] === String(option.id)}
                  key={option.id}
                  onClick={() =>
                    setSelected((prev) => ({
                      ...prev,
                      [typeId]: String(option.id),
                    }))
                  }
                  size="sm"
                  type="button"
                  variant={
                    selected[typeId] === String(option.id)
                      ? 'default'
                      : 'outline'
                  }
                >
                  {option.label}
                </Button>
              ))}
            </div>
          </div>
        )
      })}

      <div className="flex items-center gap-3">
        <Label htmlFor="product-quantity">{t('quantity')}</Label>
        <Input
          className="w-16"
          id="product-quantity"
          min={1}
          onChange={(event) =>
            setQuantity(
              Math.max(1, Math.floor(Number(event.target.value)) || 1),
            )
          }
          step={1}
          type="number"
          value={quantity}
        />
      </div>

      <Button
        className="w-fit"
        disabled={!canAddToCart || cartLoading || add.isPending}
        onClick={() => add.mutate()}
        type="button"
      >
        {add.isPending ? t('adding') : t('add')}
      </Button>

      <FormStatus
        error={add.isError || (add.isSuccess && !added) ? t('addFailed') : null}
        notice={added ? t('added') : null}
      />
    </div>
  )
}
