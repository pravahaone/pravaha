'use client'

import { useMemo } from 'react'
import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { cn } from 'cn'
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

import { ProductCard } from './product-card'

/**
 * The catalog: the category tree and the merchandising groups as filter
 * facets beside the product grid, which shows the products the page read
 * for the facet chosen (`getCatalog`). The facet lives in the URL
 * (`?category=`, `?collection=`), so a filtered view is a link, each link
 * setting one facet and dropping the other.
 */
export function StoreCatalog({
  activeCategory,
  activeCollection,
  categories,
  collections,
  locale,
  products,
}: {
  /** The category chosen, which its descendants' products are shown under. */
  activeCategory: Category | null
  activeCollection: null | ProductCollection
  categories: Category[]
  collections: ProductCollection[]
  locale: string
  /** The products the chosen facet holds, or every one. */
  products: Product[]
}) {
  const pathname = usePathname()
  const t = useTranslations('store.catalog')
  const activeCategorySlug = activeCategory?.slug ?? null
  const activeCollectionSlug = activeCollection?.slug ?? null

  const categoryTree = useMemo(
    () => buildCategoryTree(categories),
    [categories],
  )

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
        <p className="text-sm text-muted-foreground">
          {activeCategory || activeCollection
            ? t('countIn', {
                count: products.length,
                name: [activeCategory?.title, activeCollection?.title]
                  .filter(Boolean)
                  .join(', '),
              })
            : t('count', { count: products.length })}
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
      </div>
    </div>
  )
}
