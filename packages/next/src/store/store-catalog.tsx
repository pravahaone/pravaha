'use client'

import { useMemo } from 'react'
import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { cn } from 'cn'
import { ChevronLeftIcon, ChevronRightIcon } from 'lucide-react'
import { useTranslations } from 'next-intl'

import {
  buildCategoryTree,
  type CategoryNode,
} from '@pravahaone/payload-store/lib'
import type {
  Category,
  Product,
  ProductCollection,
} from '@pravahaone/payload-store/types'
import { CardGrid } from '@pravahaone/ui/components/layout/card-grid'
import { Button, buttonVariants } from '@pravahaone/ui/components/ui/button'
import { Input } from '@pravahaone/ui/components/ui/input'
import { Label } from '@pravahaone/ui/components/ui/label'

import { ProductCard } from './product-card'

/**
 * The catalog: the category tree and the merchandising groups as filter
 * facets beside a search box and the product grid, which shows one page of
 * the products the page read for the facet and the words chosen
 * (`getCatalog`), with links to the other pages. All of it lives in the URL
 * (`?category=`, `?collection=`, `?q=`, `?page=`), so a view is a link:
 * a facet link sets one facet and drops the rest, a search keeps the
 * facet, and a page link keeps both.
 */
export function StoreCatalog({
  activeCategory,
  activeCollection,
  categories,
  collections,
  locale,
  page,
  products,
  search,
  totalPages,
  totalProducts,
}: {
  /** The category chosen, which its descendants' products are shown under. */
  activeCategory: Category | null
  activeCollection: null | ProductCollection
  categories: Category[]
  collections: ProductCollection[]
  locale: string
  /** The page shown, from 1. */
  page: number
  /** The products of the page. */
  products: Product[]
  /** The words searched for, or nothing. */
  search: null | string
  totalPages: number
  /** Every product the facet and the words hold, on every page. */
  totalProducts: number
}) {
  const pathname = usePathname()
  const t = useTranslations('store.catalog')
  const activeCategorySlug = activeCategory?.slug ?? null
  const activeCollectionSlug = activeCollection?.slug ?? null

  const categoryTree = useMemo(
    () => buildCategoryTree(categories),
    [categories],
  )

  /**
   * Returns the catalog's URL for page `target`, keeping the facet and words.
   */
  const pageHref = (target: number) => {
    const query = new URLSearchParams()
    if (activeCategorySlug) query.set('category', activeCategorySlug)
    if (activeCollectionSlug) query.set('collection', activeCollectionSlug)
    if (search) query.set('q', search)
    if (target > 1) query.set('page', String(target))
    const text = query.toString()
    return text ? `${pathname}?${text}` : pathname
  }

  const step = (direction: 'next' | 'previous') => {
    const target = direction === 'next' ? page + 1 : page - 1
    const enabled = target >= 1 && target <= totalPages
    const label = direction === 'next' ? t('nextPage') : t('previousPage')
    const content =
      direction === 'next' ? (
        <>
          <span>{t('next')}</span>
          <ChevronRightIcon aria-hidden className="rtl:rotate-180" />
        </>
      ) : (
        <>
          <ChevronLeftIcon aria-hidden className="rtl:rotate-180" />
          <span>{t('previous')}</span>
        </>
      )
    const className = buttonVariants({ size: 'default', variant: 'ghost' })
    return enabled ? (
      <Link aria-label={label} className={className} href={pageHref(target)}>
        {content}
      </Link>
    ) : (
      <span
        aria-disabled
        aria-label={label}
        className={cn(className, 'pointer-events-none opacity-50')}
        role="link"
      >
        {content}
      </span>
    )
  }

  const navLinkClass = (active: boolean) =>
    cn(
      'block rounded-md px-2 py-1 text-sm transition-colors hover:bg-muted',
      active ? 'bg-muted font-medium text-foreground' : 'text-muted-foreground',
    )

  const renderCategoryNode = (node: CategoryNode, depth: number) => (
    <li key={node.id}>
      <Link
        className={navLinkClass(node.slug === activeCategorySlug)}
        href={
          node.slug ? `?category=${encodeURIComponent(node.slug)}` : pathname
        }
        style={{ paddingInlineStart: `${depth * 0.75 + 0.5}rem` }}
      >
        {node.title}
      </Link>
      {node.children.length > 0 && (
        <ul className="flex flex-col">
          {node.children.map((child) => renderCategoryNode(child, depth + 1))}
        </ul>
      )}
    </li>
  )

  return (
    <div className="grid gap-10 lg:grid-cols-[240px_1fr]">
      <aside className="flex flex-col gap-8">
        <nav aria-label={t('categoriesNav')}>
          <h2 className="mb-2 text-sm font-medium text-foreground">
            {t('categories')}
          </h2>
          <ul className="flex flex-col">
            <li>
              <Link
                className={navLinkClass(
                  !activeCategorySlug && !activeCollectionSlug,
                )}
                href={pathname}
              >
                {t('all')}
              </Link>
            </li>
            {categoryTree.map((node) => renderCategoryNode(node, 0))}
          </ul>
        </nav>

        {collections.length > 0 && (
          <nav aria-label={t('collectionsNav')}>
            <h2 className="mb-2 text-sm font-medium text-foreground">
              {t('collections')}
            </h2>
            <ul className="flex flex-col">
              {collections.map((collection) => (
                <li key={collection.id}>
                  <Link
                    className={navLinkClass(
                      collection.slug === activeCollectionSlug,
                    )}
                    href={
                      collection.slug
                        ? `?collection=${encodeURIComponent(collection.slug)}`
                        : pathname
                    }
                  >
                    {collection.title}
                  </Link>
                </li>
              ))}
            </ul>
          </nav>
        )}
      </aside>

      <div className="flex flex-col gap-6">
        <form
          action={pathname}
          className="flex gap-2"
          method="get"
          role="search"
        >
          {activeCategorySlug ? (
            <input name="category" type="hidden" value={activeCategorySlug} />
          ) : null}
          {activeCollectionSlug ? (
            <input
              name="collection"
              type="hidden"
              value={activeCollectionSlug}
            />
          ) : null}
          <Label className="sr-only" htmlFor="store-search">
            {t('searchLabel')}
          </Label>
          <Input
            defaultValue={search ?? ''}
            id="store-search"
            name="q"
            placeholder={t('searchPlaceholder')}
            type="search"
          />
          <Button type="submit" variant="outline">
            {t('searchButton')}
          </Button>
        </form>

        <p className="text-sm text-muted-foreground">
          {search
            ? t('countFor', { count: totalProducts, search })
            : activeCategory || activeCollection
              ? t('countIn', {
                  count: totalProducts,
                  name: [activeCategory?.title, activeCollection?.title]
                    .filter(Boolean)
                    .join(', '),
                })
              : t('count', { count: totalProducts })}
        </p>

        {products.length === 0 ? (
          <p className="text-sm text-muted-foreground">{t('empty')}</p>
        ) : (
          <CardGrid columns={3}>
            {products.map((product) => (
              <li key={product.id}>
                <ProductCard locale={locale} product={product} />
              </li>
            ))}
          </CardGrid>
        )}

        {totalPages > 1 ? (
          <nav
            aria-label={t('pages')}
            className="flex items-center justify-between gap-4"
          >
            {step('previous')}
            <span className="text-sm text-muted-foreground">
              {t('pageOf', { page, total: totalPages })}
            </span>
            {step('next')}
          </nav>
        ) : null}
      </div>
    </div>
  )
}
