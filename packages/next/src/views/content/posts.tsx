import { cache } from 'react'
import type { Metadata } from 'next'
import { draftMode } from 'next/headers'
import { notFound, permanentRedirect } from 'next/navigation'
import { getTranslations } from 'next-intl/server'

import type { TypedLocale, Where } from 'payload'

import { jsonLdScript } from '@pravahaone/core/lib'
import {
  CollectionArchive,
  EditTarget,
  LivePreviewListener,
  PageRange,
  Pagination,
  PostHero,
  RelatedPosts,
  RichText,
  type RendererRegistry,
} from '@pravahaone/next/content'
import { contentSlugsOf } from '@pravahaone/payload-content'
import { articleJsonLd, postPath } from '@pravahaone/payload-content/lib'
import {
  feedPath,
  getImageURL,
  postKindsOf,
} from '@pravahaone/payload-content/server'
import type { Post } from '@pravahaone/payload-content/types'
import { PageHeader } from '@pravahaone/ui/components/layout/page-header'
import { Section } from '@pravahaone/ui/components/layout/section'

import type { ConfigArg, ViewArgs } from '../shared/args'
import {
  contentOf,
  localeIn,
  localeParams,
  payloadOf,
  pravahaOf,
} from '../shared/site'
import { pageDocument, publishedSlugs } from './read'

/*
 * A section of posts: a kind's index at `/<segment>`, its
 * further pages at `/<segment>/page/<n>`, and a post at
 * `/<segment>/<slug>`, the segment the kind's own. The route files name
 * the kind; without one, the index is `/posts`, over every kind.
 */

/** A section's index: one kind by its stored value, or none for every post. */
type IndexArgs = ViewArgs<{ locale: string; pageNumber?: string }> & {
  kind?: string
}

type PostArgs = ViewArgs<{ locale: string; slug?: string }> & {
  kind: string
  /** The site's sections, as its `renderers.ts` defines them. */
  sections?: RendererRegistry
}

const PER_PAGE = 12

const EVERY_POST = '/posts'

const postsSlugOf = async (config: ConfigArg) =>
  contentSlugsOf(await payloadOf(config)).posts

const ofKind = (kind: string | undefined): Where | undefined =>
  kind ? { kind: { equals: kind } } : undefined

/** The site segment of a kind, with its leading slash; `/posts` for every post. */
const segmentOf = async (config: ConfigArg, kind: string | undefined) => {
  if (!kind) return EVERY_POST
  const found = postKindsOf(await payloadOf(config)).find(
    (candidate) => candidate.value === kind,
  )
  return found ? `/${found.segment}` : null
}

/** The section's heading and the site's name, for its `<title>`. */
const titlesOf = async (
  config: ConfigArg,
  kind: string | undefined,
  locale: string,
) => {
  const [t, site] = await Promise.all([
    getTranslations({ locale, namespace: 'content' }),
    contentOf(config).siteNameOf(locale),
  ])
  return {
    section: kind ? t(`postKinds.${kind}.title` as never) : t('posts.title'),
    site,
  }
}

/**
 * A section's index, paged: `/<segment>` is page 1, `/<segment>/page/<n>`
 * the rest.
 */
export async function PostIndexPage({ config, kind, params }: IndexArgs) {
  const { locale: raw, pageNumber } = await params
  const locale = await localeIn(config, raw)
  const page = pageNumber === undefined ? 1 : Number(pageNumber)
  const segment = await segmentOf(config, kind)
  if (!segment || !Number.isInteger(page) || page < 1) notFound()

  const [payload, { section: title }, { site }, collection] = await Promise.all(
    [
      payloadOf(config),
      titlesOf(config, kind, locale),
      pravahaOf(config),
      postsSlugOf(config),
    ],
  )
  const posts = await payload.find({
    collection: collection as never,
    depth: 1,
    fallbackLocale: site.defaultLocale as TypedLocale,
    limit: PER_PAGE,
    locale: locale as TypedLocale,
    overrideAccess: false,
    page,
    select: {
      kind: true,
      meta: true,
      path: true,
      slug: true,
      title: true,
      tags: true,
    } as never,
    sort: '-publishedAt',
    where: ofKind(kind),
  })
  // Past the last page is not a page; the first stays one, empty or not.
  if (page > 1 && posts.docs.length === 0) notFound()

  return (
    <>
      <PageHeader title={title}>
        <PageRange
          currentPage={posts.page}
          limit={PER_PAGE}
          locale={locale}
          totalDocs={posts.totalDocs}
        />
      </PageHeader>

      <Section as="div">
        <CollectionArchive posts={posts.docs as Post[]} />

        {posts.totalPages > 1 && posts.page && (
          <Pagination
            base={`/${locale}${segment}`}
            className="mt-section-tight"
            page={posts.page}
            totalPages={posts.totalPages}
          />
        )}
      </Section>
    </>
  )
}

/**
 * Returns a section index's title, and its feed beside the site's main one:
 * a page's `alternates` replaces the layout's, so the main feed is named
 * again.
 */
export async function generatePostIndexMetadata({
  config,
  kind,
  params,
}: IndexArgs): Promise<Metadata> {
  const { locale: raw, pageNumber } = await params
  const locale = await localeIn(config, raw)
  const [t, titles, segment] = await Promise.all([
    getTranslations({ locale, namespace: 'content' }),
    titlesOf(config, kind, locale),
    segmentOf(config, kind),
  ])
  if (!segment) return {}
  return {
    alternates: {
      types: {
        'application/rss+xml': [
          ...(kind
            ? [
                {
                  title: t('feeds.posts', { site: titles.site }),
                  url: feedPath(locale, 'posts'),
                },
              ]
            : []),
          {
            title: kind
              ? t('feeds.kind', { site: titles.site, subject: titles.section })
              : t('feeds.posts', { site: titles.site }),
            url: feedPath(locale, segment.slice(1)),
          },
        ],
      },
    },
    title: pageNumber
      ? t('posts.metaTitlePageOf', { ...titles, page: pageNumber })
      : t('posts.metaTitleOf', titles),
  }
}

/**
 * Returns every further page of a section, per locale; page 1 is the index
 * route's own.
 */
export async function postPagesParams(config: ConfigArg, kind?: string) {
  const payload = await payloadOf(config)
  const { totalDocs } = await payload.count({
    collection: (await postsSlugOf(config)) as never,
    overrideAccess: false,
    where: ofKind(kind),
  })
  const further = Math.max(Math.ceil(totalDocs / PER_PAGE) - 1, 0)
  return (await localeParams(config)).flatMap(({ locale }) =>
    Array.from({ length: further }, (_, at) => ({
      locale,
      pageNumber: String(at + 2),
    })),
  )
}

/** Reads a post once per request, for its page and its metadata. */
const postOf = cache(
  async (config: ConfigArg, kind: string, slug: string, locale: string) =>
    pageDocument<Post>(
      config,
      await postsSlugOf(config),
      { and: [{ slug: { equals: slug } }, { kind: { equals: kind } }] },
      locale,
    ),
)

/**
 * One post of a section, with the panel's preview and its edit target,
 * and as an article published by the site where the site has a name.
 */
export async function PostPage({ config, kind, params, sections }: PostArgs) {
  const { locale: raw, slug = '' } = await params
  const locale = await localeIn(config, raw)
  const segment = await segmentOf(config, kind)
  if (!segment) notFound()
  const url = `/${locale}${segment}/${slug}`
  const content = contentOf(config)
  const post = await postOf(config, kind, slug, locale)
  if (!post) return <content.Redirects locale={locale} url={url} />

  const [{ isEnabled: draft }, t, meta, payload] = await Promise.all([
    draftMode(),
    getTranslations({ locale, namespace: 'content.posts' }),
    content.getCachedGlobal('meta', locale, 0)(),
    payloadOf(config),
  ])
  const article = meta?.siteName
    ? articleJsonLd({
        authors: (post.byline ?? []).flatMap((entry) =>
          typeof entry === 'object' && entry?.name ? [entry.name] : [],
        ),
        dateModified: post.updatedAt,
        datePublished: post.publishedAt,
        headline: post.title,
        image:
          getImageURL(payload, post.heroImage) ??
          getImageURL(payload, post.meta?.image),
        publisher: meta.siteName,
        url: `${payload.config.serverURL}${url}`,
      })
    : null

  return (
    // No top padding: `PostHero` follows at once and a hero meets the
    // header; the bottom rhythm is the last `Section`'s.
    <article className="pb-section">
      {/* A redirect rule may move a post that exists. */}
      <content.Redirects disableNotFound locale={locale} url={url} />
      {article ? (
        <script
          dangerouslySetInnerHTML={{ __html: jsonLdScript(article) }}
          type="application/ld+json"
        />
      ) : null}

      {draft && <LivePreviewListener />}
      <EditTarget
        collection={contentSlugsOf(payload).posts}
        id={String(post.id)}
        label={t('edit')}
      />

      <PostHero locale={locale} post={post} />

      <Section as="div" flush="top">
        <RichText
          data={post.content}
          enableGutter={false}
          reading={{ locale, payload }}
          registry={sections}
        />

        {post.relatedPosts && post.relatedPosts.length > 0 && (
          <RelatedPosts
            className="mt-section-tight"
            docs={post.relatedPosts.filter((post) => typeof post === 'object')}
          />
        )}
      </Section>
    </article>
  )
}

/** Returns a post's metadata, from its own fields. */
export async function generatePostMetadata({
  config,
  kind,
  params,
}: PostArgs): Promise<Metadata> {
  const { locale: raw, slug = '' } = await params
  const locale = await localeIn(config, raw)
  const post = await postOf(config, kind, slug, locale)
  return contentOf(config).generateMeta({
    collection: await postsSlugOf(config),
    doc: post,
    locale,
  })
}

/**
 * Returns every published post of a kind in every language, for its pages'
 * static params.
 */
export async function postParams(config: ConfigArg, kind: string) {
  const slugs = await publishedSlugs(
    config,
    await postsSlugOf(config),
    ofKind(kind),
  )
  return (await localeParams(config)).flatMap(({ locale }) =>
    slugs.map((slug) => ({ locale, slug })),
  )
}

/**
 * `/posts/<slug>`, where an older link points: a post answers at its
 * kind's segment, so the visitor is sent on to the stored address, or to
 * the redirect rules where no published post has the slug. A post with no
 * stored path would answer here itself, and sending it on is a loop.
 */
export async function PostLinkPage({
  config,
  params,
}: ViewArgs<{ locale: string; slug?: string }>) {
  const { locale: raw, slug = '' } = await params
  const locale = await localeIn(config, raw)
  const [payload, { site }, collection] = await Promise.all([
    payloadOf(config),
    pravahaOf(config),
    postsSlugOf(config),
  ])
  const { docs } = await payload.find({
    collection: collection as never,
    fallbackLocale: site.defaultLocale as TypedLocale,
    limit: 1,
    locale: locale as TypedLocale,
    overrideAccess: false,
    pagination: false,
    select: { path: true, slug: true } as never,
    where: { slug: { equals: slug } },
  })
  const post = docs[0] as Pick<Post, 'path' | 'slug'> | undefined
  if (post?.path) permanentRedirect(`/${locale}${postPath(post)}`)
  const { Redirects } = contentOf(config)
  return <Redirects locale={locale} url={`/${locale}${EVERY_POST}/${slug}`} />
}
