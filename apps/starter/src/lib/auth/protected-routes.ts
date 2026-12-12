import { TICKET_LINK_PARAM } from '@pravahaone/payload-reservation/lib'

/**
 * A signed-in-only area, as the proxy checks it: a prefix of the path after
 * its locale, and the sub-paths beneath it that an emailed link opens in a
 * browser that may have no session, each page checking the link's token.
 * `openWith` names a query parameter that does the same for any page of the
 * area. A new area is one entry, with its own carve-outs.
 */
type ProtectedRoute = {
  openWith?: string
  prefix: `/${string}`
  publicSubpaths?: readonly `/${string}`[]
}

const PROTECTED_ROUTES: readonly ProtectedRoute[] = [
  {
    prefix: '/account',
    publicSubpaths: [
      '/account/add-email',
      '/account/revert-email',
      '/account/merge/confirm',
      '/account/invitation',
      '/account/which-address',
      '/account/delete-account/confirm',
    ],
  },
  // The event check-in desk and tickets: signing in first reveals nothing a
  // 404 would not. A guest's ticket link carries a key the page checks.
  { openWith: TICKET_LINK_PARAM, prefix: '/events/check-in' },
  // The stay check-in desk, for a house's coordinators; the page decides who.
  { prefix: '/stays/check-in' },
]

/** Returns whether `path` is `prefix` or beneath it, not a longer sibling. */
const within = (path: string, prefix: string) =>
  path === prefix || path.startsWith(`${prefix}/`)

/** Returns whether a path, without its locale, needs a session. */
export const needsSession = (
  path: string,
  query: URLSearchParams = new URLSearchParams(),
): boolean =>
  PROTECTED_ROUTES.some(
    ({ openWith, prefix, publicSubpaths = [] }) =>
      within(path, prefix) &&
      !publicSubpaths.some((open) => within(path, open)) &&
      !(openWith && query.has(openWith)),
  )
