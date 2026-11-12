'use client'

import { configureRequests } from '@pravahaone/core/api'

/**
 * A component that hands every plugin's requests on the page Payload's API
 * route and the page's language before any is made: rendered at the top of
 * the site's frame, it runs ahead of every effect that fetches. The server's
 * render makes no request and sets nothing.
 */
export const RequestDefaults = ({
  apiRoute,
  language,
}: {
  apiRoute?: string
  language: string
}) => {
  if (typeof window !== 'undefined') configureRequests({ apiRoute, language })
  return null
}
