'use client'

import type { AnchorHTMLAttributes, ReactNode, Ref } from 'react'
import dynamic from 'next/dynamic'
import Link from 'next/link'
import { useParams } from 'next/navigation'
import {
  SiBluesky,
  SiFacebook,
  SiGithub,
  SiInstagram,
  SiPinterest,
  SiTwitch,
  SiVimeo,
  SiX,
  SiYoutube,
} from '@icons-pack/react-simple-icons'
import type { VariantProps } from 'class-variance-authority'
import { cn } from 'cn'
import { Link2 as SocialFallbackIcon } from 'lucide-react'

import { useSite } from '@pravahaone/payload-content/client/react'
import {
  localizeHref,
  buildAlbumPath,
  buildPagePath,
  socialTypeLabels,
  type SocialTypes,
} from '@pravahaone/payload-content/lib'
import type { Page } from '@pravahaone/payload-content/types'
import {
  onMediaButton,
  type OnMediaButtonVariant,
} from '@pravahaone/ui/components/on-media-button'
import { buttonVariants } from '@pravahaone/ui/components/ui/button'

import type { TermEntry } from './term'

/** Loaded apart, so only a page that marks a term ships its popover. */
const Term = dynamic(() => import('./term').then((mod) => mod.Term))

/**
 * A document a link reaches, as Payload stores the choice: populated, with
 * its path read from it.
 */
export type LinkReference = {
  relationTo: string
  value: { path?: null | string; slug?: null | string } | string | number
}

/** Where a link goes, as an editor set it: a document or an address. */
export type LinkTarget = Pick<CMSLinkType, 'reference' | 'type' | 'url'>

/** A glossary entry as a link to it brings it. */
type LinkedEntry = {
  pagePath?: null | string
  path?: null | string
} & TermEntry

type CMSLinkType = {
  appearance?:
    | 'social'
    | 'navLink'
    | 'inline'
    | VariantProps<typeof buttonVariants>['variant']
  children?: ReactNode
  className?: string
  /** Nullable, as Payload types an optional link's label. */
  label?: null | string
  summary?: null | string
  newTab?: boolean | null
  /**
   * Whether the link sits on an image or video, as a hero sets it: remaps
   * `outline` and `default` to their on-media variants, since the backdrop
   * ignores the theme and a button drawn on it should too.
   */
  onMedia?: boolean
  /**
   * Any collection with an address: the field's
   * targets are widened to every listable collection with an `href` once
   * every plugin has run, so `relationTo` is whatever the registry holds.
   */
  reference?: LinkReference | null
  size?: VariantProps<typeof buttonVariants>['size']
  type?: 'custom' | 'reference' | null
  url?: string | null
  network?: SocialTypes | null
  /** Passed to the anchor, as a part that draws itself as this link sets it. */
  ref?: Ref<HTMLAnchorElement>
} & Omit<
  AnchorHTMLAttributes<HTMLAnchorElement>,
  'children' | 'className' | 'href' | 'type'
>

// Brand marks come from simple-icons, as lucide ships none. LinkedIn has no
// entry there (simple-icons/simple-icons#11372) and falls back to the generic
// icon, like any unmapped network.
const SOCIAL_ICONS: Partial<Record<SocialTypes, typeof SiGithub>> = {
  bluesky: SiBluesky,
  facebook: SiFacebook,
  github: SiGithub,
  instagram: SiInstagram,
  pinterest: SiPinterest,
  twitch: SiTwitch,
  twitter: SiX,
  vimeo: SiVimeo,
  youtube: SiYoutube,
}

function getSocialIcon(network: SocialTypes): typeof SiGithub {
  return SOCIAL_ICONS[network] ?? SocialFallbackIcon
}

/** Returns whether an href is the admin panel's path or one under it. */
const isPanelPath = (
  href: null | string | undefined,
  adminRoute: string,
): href is string =>
  typeof href === 'string' &&
  href.startsWith(adminRoute) &&
  /^(?:$|[/?#])/.test(href.slice(adminRoute.length))

/**
 * Returns a function that gives a link's address in the page's language:
 * the path of the document it names, or the address as typed. None where the
 * document has no path the reader may open.
 */
export const useLinkHref = () => {
  // Every route is under `[locale]`, read here from the route, so no call
  // site threads a locale through.
  const params = useParams<{ locale?: string }>()
  const {
    adminRoute,
    defaultLocale,
    isLocale,
    localeCodes,
    slugMap: slugs,
  } = useSite()
  const locale = isLocale(params?.locale) ? params.locale : defaultLocale

  return ({ reference, type, url }: LinkTarget) => {
    // A page answers at its stored path, the home page at
    // the root, a post at its stored path too, and an album under the albums
    // route whatever its collection is named; anything else at
    // `/<collection slug>/<slug>`, since a registry's `href` is a server
    // function that does not reach this client component.
    const rawHref =
      type === 'reference' && typeof reference?.value === 'object'
        ? reference.relationTo === slugs.pages
          ? buildPagePath(reference.value as Page) || '/'
          : reference.relationTo === slugs.albums && reference.value.slug
            ? buildAlbumPath(reference.value.slug)
            : reference.value.path
              ? `/${reference.value.path}`
              : reference.value.slug
                ? `/${reference.relationTo}/${reference.value.slug}`
                : url
        : url

    // The panel has no language: a path into it is kept as written.
    return isPanelPath(rawHref, adminRoute)
      ? rawHref
      : localizeHref(localeCodes, rawHref, locale)
  }
}

/**
 * A link as an editor set it up: to a document by reference or to an
 * address, in the page's locale, as text, a button or a social icon. Any
 * other anchor attribute, and a ref, reach the anchor, so a component part
 * can draw itself as this link.
 */
export function CMSLink({
  type,
  appearance = 'inline',
  children,
  className,
  label,
  summary,
  newTab,
  onMedia = false,
  reference,
  size: sizeFromProps,
  url,
  network,
  ...anchor
}: CMSLinkType) {
  const params = useParams<{ locale?: string }>()
  const { defaultLocale, isLocale, slugMap: slugs } = useSite()
  const locale = isLocale(params?.locale) ? params.locale : defaultLocale
  const getHref = useLinkHref()

  // A link to a glossary entry is a term with its meaning beside it, or the
  // plain word where the entry is gone or not published.
  if (type === 'reference' && reference?.relationTo === slugs.glossary) {
    const entry =
      typeof reference.value === 'object'
        ? (reference.value as LinkedEntry | null)
        : null
    if (!entry?.path) return <>{children}</>
    return (
      <Term
        entry={entry}
        href={`/${locale}/${entry.path}`}
        locale={locale}
        moreHref={entry.pagePath && `/${locale}${entry.pagePath}`}
      >
        {children}
      </Term>
    )
  }

  const href = getHref({ reference, type, url })
  // A target the reader may not open: its words stay, without a link.
  if (!href) return children ? <>{children}</> : null

  // No `title` attribute when there is nothing to say; an empty one is noise.
  const title = summary || label || undefined
  const size = appearance === 'link' ? 'default' : sizeFromProps
  const newTabProps = newTab
    ? { rel: 'noopener noreferrer', target: '_blank' }
    : {}

  if (appearance === 'social') {
    if (!network) return null

    // A stable reference from the static table, not a component made during
    // render; the suppression sits on the JSX that
    // `react-hooks/static-components` flags.
    const SocialIcon = getSocialIcon(network)

    // A link styled as an icon button, never Base UI's `Button` rendering one,
    // so it keeps a link's role; the editor's label or the network's name
    // names it.
    return (
      <Link
        {...anchor}
        aria-label={title || socialTypeLabels[network]}
        className={cn(
          buttonVariants({ size: 'icon', variant: 'outline' }),
          'rounded-full',
          className,
        )}
        href={href}
        {...newTabProps}
      >
        {/* eslint-disable-next-line react-hooks/static-components -- SocialIcon is a stable reference from a static lookup, see above */}
        <SocialIcon aria-hidden className="size-4" />
      </Link>
    )
  }

  // A navigation row: the label over its summary.
  if (appearance === 'navLink') {
    return (
      <Link
        {...anchor}
        className={cn(className)}
        href={href}
        {...newTabProps}
        title={title}
      >
        {label && (
          <div className="text-sm leading-none font-medium">{label}</div>
        )}
        {summary && (
          <p className="line-clamp-2 text-sm/snug text-muted-foreground">
            {summary}
          </p>
        )}
        {children && children}
      </Link>
    )
  }

  /* Inline links carry no button styling, so rich-text styles apply as-is. */
  if (appearance === 'inline') {
    return (
      <Link
        {...anchor}
        className={cn(className)}
        href={href}
        title={title}
        {...newTabProps}
      >
        {label && label}
        {children && children}
      </Link>
    )
  }

  // The on-media remap happens here, since an editor choosing `appearance`
  // cannot know whether the link lands on a photograph.
  const onMediaClass =
    onMedia && appearance && appearance in onMediaButton
      ? onMediaButton[appearance as OnMediaButtonVariant]
      : undefined

  // A link styled as a button, not Base UI's `Button`, for the reason the
  // social branch gives.
  return (
    <Link
      {...anchor}
      className={cn(
        buttonVariants({ size, variant: appearance }),
        onMediaClass,
        className,
      )}
      href={href}
      {...newTabProps}
    >
      {label && label}
      {children && children}
    </Link>
  )
}
