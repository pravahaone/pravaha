import type { ReactNode } from 'react'

import { StoreProvider } from '@pravahaone/next/store'

import config from '@/pravaha.config'

/**
 * What this site's modules need around every page, inside the site's frame:
 * the store's cart, in the store's currency.
 */
export function Providers({ children }: { children: ReactNode }) {
  return <StoreProvider currency={config.currency}>{children}</StoreProvider>
}
