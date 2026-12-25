'use client'

import type { ComponentProps } from 'react'
import { usePathname } from 'next/navigation'

import type { Header } from '@pravahaone/payload-content/types'

import { CMSLink, useLinkHref, type LinkTarget } from '../link'

/**
 * Returns a function that says whether a link names the page shown. A link
 * to a part of a page, or to a page with a query, does not.
 */
export const useIsCurrentPage = () => {
  const pathname = usePathname() ?? ''
  const getHref = useLinkHref()
  // The browser's address is percent-encoded; a stored one may not be.
  const addresses = [pathname, decodeURI(pathname)]
  return (link?: LinkTarget | null): boolean => {
    const href = link ? getHref(link)?.replace(/(?<=.)\/$/, '') : undefined
    return href !== undefined && addresses.includes(href)
  }
}

/**
 * Returns whether a section of the menu holds the page shown: its own page,
 * a link in its panel's columns, or the panel's call to action.
 */
export const holdsPage = (
  { link, panel }: NonNullable<Header['navItems']>[number],
  isCurrentPage: ReturnType<typeof useIsCurrentPage>,
): boolean =>
  [
    link,
    panel?.cta?.link,
    ...(panel?.groups ?? []).flatMap(
      ({ items }) => items?.map((row) => row.link) ?? [],
    ),
  ].some(isCurrentPage)

/**
 * A link of the site's menu: a `CMSLink` that tells a screen reader, with
 * `aria-current`, that it names the page shown.
 */
export function NavLink(props: ComponentProps<typeof CMSLink>) {
  const isCurrentPage = useIsCurrentPage()
  return (
    <CMSLink
      {...props}
      aria-current={isCurrentPage(props) ? 'page' : undefined}
    />
  )
}
