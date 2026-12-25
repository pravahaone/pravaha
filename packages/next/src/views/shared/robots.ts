import type { Metadata } from 'next'

import { shouldRefuseSearchEngines } from '@pravahaone/core/env'

/**
 * Returns the `robots` metadata every page starts from: `noindex, nofollow`
 * where the deployment refuses search engines, else none.
 */
export const getSiteRobots = (): Metadata['robots'] =>
  shouldRefuseSearchEngines() ? { follow: false, index: false } : undefined

/**
 * Returns the `robots` metadata of a page that asks to be indexed. Next lets
 * a page's `robots` replace the layout's, so the page reads the setting too.
 */
export const getIndexedRobots = (): Metadata['robots'] =>
  getSiteRobots() ?? { follow: true, index: true }
