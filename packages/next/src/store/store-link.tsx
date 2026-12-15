'use client'

import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { cn } from 'cn'
import { ShoppingCart, Store } from 'lucide-react'
import { useTranslations } from 'next-intl'

import { useCart } from '@payloadcms/plugin-ecommerce/client/react'

import {
  buildCheckoutPath,
  isStorePath,
  buildStorePath,
} from '@pravahaone/payload-store/lib'
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from '@pravahaone/ui/components/ui/tooltip'

const triggerClassName =
  'relative flex size-9 shrink-0 items-center justify-center rounded-md text-muted-foreground transition-colors hover:bg-accent hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none'

/**
 * The header's store slot: a plain link to the catalog everywhere, and
 * the cart with its item count while already inside the store. Two
 * components rather than one with a branch, because `useCart()` throws
 * outside the provider and the provider exists only inside the store
 * (`StoreProvider`); `CartIcon` is rendered only where the same route
 * check guarantees it.
 */
export function StoreLink({
  className,
  locale,
}: {
  className?: string
  locale: string
}) {
  const pathname = usePathname()
  const t = useTranslations('store.link')

  if (!isStorePath(pathname)) {
    return (
      <TooltipProvider>
        <Tooltip>
          <TooltipTrigger
            aria-label={t('store')}
            className={cn(triggerClassName, className)}
            render={<Link href={buildStorePath(locale)} />}
          >
            <Store aria-hidden className="size-4" />
          </TooltipTrigger>
          <TooltipContent>{t('store')}</TooltipContent>
        </Tooltip>
      </TooltipProvider>
    )
  }

  return <CartIcon className={className} locale={locale} />
}

function CartIcon({
  className,
  locale,
}: {
  className?: string
  locale: string
}) {
  const { cart } = useCart()
  const t = useTranslations('store.link')

  // Items, not lines: three of one product reads "3". A visitor's cart is
  // a guest's, counted the same.
  const itemCount = (cart?.items ?? []).reduce(
    (sum, item) => sum + (item.quantity ?? 0),
    0,
  )

  const label = itemCount > 0 ? t('cartCount', { count: itemCount }) : t('cart')

  return (
    <TooltipProvider>
      <Tooltip>
        <TooltipTrigger
          aria-label={label}
          className={cn(triggerClassName, className)}
          render={<Link href={buildCheckoutPath(locale)} />}
        >
          <ShoppingCart aria-hidden className="size-4" />

          {itemCount > 0 && (
            // Not the avatar badge, whose sizing is scoped to an avatar
            // root; the same cut-out look, as a plain span.
            <span
              aria-hidden
              className="absolute -inset-e-0.5 -top-0.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-primary px-1 text-[10px] font-medium text-primary-foreground ring-2 ring-background"
            >
              {itemCount > 99 ? '99+' : itemCount}
            </span>
          )}
        </TooltipTrigger>
        <TooltipContent>{label}</TooltipContent>
      </Tooltip>
    </TooltipProvider>
  )
}
