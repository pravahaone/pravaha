'use client'

import type { ReactNode } from 'react'
import {
  environmentManager,
  QueryClient,
  QueryClientProvider,
} from '@tanstack/react-query'

const makeQueryClient = () =>
  new QueryClient({
    // A read a moment old is not read again because another section
    // mounted; a write invalidates what it changed.
    defaultOptions: { queries: { staleTime: 5_000 } },
  })

let browserQueryClient: QueryClient | undefined

/**
 * Returns one client per server render, so one visitor's reads never reach
 * another's, and one for the life of the browser tab, so a client made
 * again on a suspended render does not drop what is cached.
 */
const getQueryClient = () =>
  environmentManager.isServer()
    ? makeQueryClient()
    : (browserQueryClient ??= makeQueryClient())

/**
 * The one query client a page's reads share: on the site, the signed-in
 * user's document, every account section's reads and the auth kit's
 * session, which takes the client from this provider when it finds one;
 * in the admin panel, the admin components' reads (`pravaha()` registers it as
 * an admin provider).
 */
export function QueryProvider({ children }: { children: ReactNode }) {
  return (
    <QueryClientProvider client={getQueryClient()}>
      {children}
    </QueryClientProvider>
  )
}
