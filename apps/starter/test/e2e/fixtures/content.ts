import { randomUUID } from 'node:crypto'

import configPromise from '@payload-config'
import type { Post, PublicationEntry } from '@/payload-types'
import {
  getPayload,
  type Payload,
  type RequiredDataFromCollectionSlug,
} from 'payload'

import type { Locale } from '@/i18n/locales'

/**
 * Content fixtures for the end-to-end suite, made through the Local API on
 * the database at `DATABASE_URL`, not the admin panel: a spec about `og:url`
 * should fail when `og:url` breaks, not when the panel's save button changes,
 * and Payload's local strategy is disabled, so a panel login would replay
 * Better Auth's flow. `overrideAccess: true` is right here, unlike in
 * application code: a fixture does not exercise access control, and the
 * specs that do go through the browser.
 *
 * Every fixture gets a unique slug, as parallel workers creating the same one
 * fail on a "duplicate slug" from a validation hook, and its default title
 * carries the slug, so `getByText(title)` cannot match another spec's document
 * and pass; pass a `title` only when a spec asserts the wording. Specs never
 * assert on seed content, which changes for reasons of its own.
 */

let cached: null | Payload = null

export const getPayloadClient = async (): Promise<Payload> => {
  if (!cached) {
    cached = await getPayload({ config: configPromise })
  }

  return cached
}

/** A slug that cannot collide with seed content or with a parallel worker. */
export const uniqueSlug = (prefix: string) =>
  `e2e-${prefix}-${randomUUID().slice(0, 8)}`

/**
 * Minimal Lexical rich text containing `text`, shaped as the editor writes
 * it rather than the flattest shape Payload accepts: `extractPlainText`'s job
 * is descending the nesting, which a flatter shape would not test.
 */
// Generic, defaulting to `unknown`: Payload generates a node union per
// richText field, so `T` is solved from each call's field, as in the seed's
// `Markdown` reader.
export const richText = <T = unknown>(text: string): T =>
  ({
    root: {
      type: 'root',
      children: [
        {
          type: 'paragraph',
          children: [
            {
              type: 'text',
              detail: 0,
              format: 0,
              mode: 'normal',
              style: '',
              text,
              version: 1,
            },
          ],
          direction: 'ltr' as const,
          format: '' as const,
          indent: 0,
          textFormat: 0,
          version: 1,
        },
      ],
      direction: 'ltr' as const,
      format: '' as const,
      indent: 0,
      version: 1,
    },
  }) as unknown as T

/*
  Each `create` of a published document passes `draft: false` beside
  `_status: 'published'`: `create` is overloaded on a drafts-enabled
  collection, and without the flag TypeScript picks the draft overload and
  reports `Property 'draft' is missing`, which reads as a rich-text error.
*/
type Created = { collection: string; id: number | string; slug: string }

/** Whether a delete failed only because the document was already gone. */
export const isNotFound = (error: unknown): boolean =>
  (error as { status?: number } | null)?.status === 404

/** A failed delete's message with the database's own reason, which names the constraint. */
export const failure = (error: unknown): string => {
  const cause = (error as { cause?: unknown } | null)?.cause
  return cause ? `${String(error)} (${String(cause)})` : String(error)
}

/**
 * Track everything a spec creates so `cleanup()` removes it, with
 * `payload.delete`, which deletes the row rather than trashing it: a trashed
 * fixture could linger in the search index and skew the next run's counts.
 */
export class Fixtures {
  private created: Created[] = []

  /** Registers a document made outside the helpers here for `cleanup()`. */
  track(collection: string, id: number | string) {
    this.created.push({ collection, id, slug: '' })
  }

  async cleanup() {
    const payload = await getPayloadClient()
    const left: string[] = []

    for (const item of this.created.reverse()) {
      // An event is not deleted while it has registrations.
      if (item.collection === 'events') {
        await payload.delete({
          collection: 'registrations',
          overrideAccess: true,
          where: { event: { equals: item.id } },
        })
      }
      await payload
        .delete({
          collection: item.collection as 'pages',
          id: item.id,
          overrideAccess: true,
        })
        .catch((error: unknown) => {
          // A spec may have deleted it already.
          if (!isNotFound(error)) {
            left.push(`${item.collection} ${item.id}: ${failure(error)}`)
          }
        })
    }

    this.created = []
    if (left.length > 0) {
      throw new Error(`Cleanup left documents behind:\n${left.join('\n')}`)
    }
  }

  /**
   * A `categories` document of the product taxonomy, a native `hierarchy`.
   * Pass `parent` to nest it under another fixture category's id.
   */
  async category({
    parent,
    title,
  }: {
    parent?: string
    title?: string
  } = {}) {
    const payload = await getPayloadClient()
    const slug = uniqueSlug('category')

    const doc = await payload.create({
      collection: 'categories',
      // Neither is the default. `defaultDepth` is 1, so without `depth: 0`
      // `parent` comes back populated, not the bare id `buildCategoryTree`
      // expects. The hierarchy's `_h_slugPath` and `_h_titlePath` are
      // computed only on request, as each walks the parent chain, and
      // `create` runs `afterRead` on its own answer, so the context flag
      // gets the full document in one round trip.
      context: { computeHierarchyPaths: true },
      data: {
        slug,
        title: title ?? `E2E category ${slug}`,
        ...(parent === undefined ? {} : { parent }),
      },
      depth: 0,
      overrideAccess: true,
    })

    this.created.push({ collection: 'categories', id: doc.id, slug })
    return { ...doc, slug }
  }

  /** A published legal document whose `body` contains `bodyText`. */
  async legalDocument({
    bodyText,
    title,
  }: {
    bodyText: string
    title?: string
  }) {
    const payload = await getPayloadClient()
    const slug = uniqueSlug('legal')

    const doc = await payload.create({
      collection: 'legal-documents',
      data: {
        _status: 'published',
        body: richText<
          RequiredDataFromCollectionSlug<'legal-documents'>['body']
        >(bodyText),
        effectiveDate: new Date().toISOString(),
        slug,
        title: title ?? `E2E policy ${slug}`,
        // `other`: each reserved type (terms, privacy, cookies) is a single
        // document, which the seed already holds.
        type: 'other',
        version: '1.0',
      },
      draft: false,
      overrideAccess: true,
    })

    this.created.push({ collection: 'legal-documents', id: doc.id, slug })
    return { ...doc, slug }
  }

  /** A published page whose `layout` blocks contain `bodyText`. */
  async page({
    bodyText,
    metaDescription,
    parent,
    title,
  }: {
    bodyText: string
    metaDescription?: string
    /** The id of the page this one hangs beneath. */
    parent?: string
    title?: string
  }) {
    const payload = await getPayloadClient()
    const slug = uniqueSlug('page')

    const doc = await payload.create({
      collection: 'pages',
      data: {
        _status: 'published',
        // Required on a page; `none` keeps the fixture minimal. A video hero
        // needs an uploaded file, so its spec uses a real page.
        hero: { type: 'none' },
        // A `content` block, so the body lives inside `layout`: the harder
        // arm of `beforeSync` and of `extractPlainText`'s walk.
        layout: [
          {
            blockType: 'content',
            columns: [{ richText: richText(bodyText), size: 'full' }],
          },
        ],
        ...(metaDescription ? { meta: { description: metaDescription } } : {}),
        ...(parent === undefined ? {} : { parent }),
        slug,
        title: title ?? `E2E page ${slug}`,
      },
      draft: false,
      overrideAccess: true,
    })

    this.created.push({ collection: 'pages', id: doc.id, slug })
    return { ...doc, slug }
  }

  /** A published post whose `content` rich text contains `bodyText`. */
  async post({ bodyText, title }: { bodyText: string; title?: string }) {
    const payload = await getPayloadClient()
    const slug = uniqueSlug('post')

    const doc = await payload.create({
      collection: 'posts',
      data: {
        _status: 'published',
        content: richText<Post['content']>(bodyText),
        kind: 'article',
        slug,
        title: title ?? `E2E post ${slug}`,
      },
      draft: false,
      overrideAccess: true,
    })

    this.created.push({ collection: 'posts', id: doc.id, slug })
    return { ...doc, slug }
  }

  /**
   * A published `publications` document with its wall, and `entries` under
   * it in the given order: a `parent` names another entry of the same call
   * by its `slug`. Entries publish; the publication publishes last, so the
   * ePub job it queues sees them (the job itself runs only when the queue
   * runs, which no spec depends on).
   */
  async publication({
    access = 'public',
    entries,
    title,
  }: {
    access?: 'member' | 'public'
    entries: {
      bodyText: string
      parent?: string
      slug: string
      title: string
    }[]
    title?: string
  }) {
    const payload = await getPayloadClient()
    const slug = uniqueSlug('publication')

    const doc = await payload.create({
      collection: 'publications',
      data: {
        _status: 'draft',
        access,
        kind: 'periodical',
        slug,
        title: title ?? `E2E publication ${slug}`,
      },
      draft: true,
      overrideAccess: true,
    })
    this.created.push({ collection: 'publications', id: doc.id, slug })

    const ids = new Map<string, string>()
    for (const entry of entries) {
      const created = await payload.create({
        collection: 'publication-entries',
        // `access` and `provenance` are required by the type and written by
        // the hooks and the defaults; the wall comes from the publication.
        data: {
          _status: 'published',
          access,
          body: richText<PublicationEntry['body']>(entry.bodyText),
          parent: entry.parent ? ids.get(entry.parent) : undefined,
          provenance: 'authored',
          publication: doc.id,
          slug: entry.slug,
          title: entry.title,
        },
        draft: false,
        overrideAccess: true,
      })
      ids.set(entry.slug, String(created.id))
      this.created.push({
        collection: 'publication-entries',
        id: created.id,
        slug: entry.slug,
      })
    }

    await payload.update({
      collection: 'publications',
      id: doc.id,
      data: { _status: 'published' },
      draft: false,
      overrideAccess: true,
    })

    return { ...doc, slug }
  }

  /**
   * A published `products` document. Pass `categories` (ids) to exercise
   * `/store`'s category filter, which includes descendants.
   */
  async product({
    categories,
    price,
    title,
  }: {
    categories?: string[]
    /** In cents; a product without one cannot be bought. */
    price?: number
    title?: string
  } = {}) {
    const payload = await getPayloadClient()
    const slug = uniqueSlug('product')

    const doc = await payload.create({
      collection: 'products',
      data: {
        _status: 'published',
        slug,
        title: title ?? `E2E product ${slug}`,
        weight: 100,
        ...(categories ? { categories } : {}),
        ...(typeof price === 'number'
          ? { priceInUSD: price, priceInUSDEnabled: true }
          : {}),
      },
      // As in `category()`: `categories` stay bare ids.
      depth: 0,
      draft: false,
      overrideAccess: true,
    })

    this.created.push({ collection: 'products', id: doc.id, slug })
    return { ...doc, slug }
  }

  /**
   * Write a translation of an existing document: the way to test that an
   * unlocalized index field is not overwritten by whichever locale synced
   * last, which leaves the Spanish row in English and looks fine in English.
   */
  async translate({
    collection,
    data,
    id,
    locale,
  }: {
    collection: 'legal-documents' | 'pages' | 'posts'
    data: Record<string, unknown>
    id: number | string
    locale: Locale
  }) {
    const payload = await getPayloadClient()

    return payload.update({
      collection,
      id,
      // Published in this locale unless `data._status` says otherwise:
      // Payload keeps `_status` per locale on a drafts-enabled collection
      // with localized fields, so a document published in `en`, as every
      // fixture is, stays a draft elsewhere; the translation would 404 for a
      // visitor and never reach the search index.
      data: { _status: 'published', ...data } as never,
      locale,
      overrideAccess: true,
    })
  }

  /** Flip a document to draft, to exercise the published-only rules. */
  async unpublish({
    collection,
    id,
  }: {
    collection: 'legal-documents' | 'pages' | 'posts'
    id: number | string
  }) {
    const payload = await getPayloadClient()

    return payload.update({
      collection,
      id,
      data: { _status: 'draft' } as never,
      overrideAccess: true,
    })
  }
}
