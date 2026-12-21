import { source } from '@/lib/source'
import { createFromSource } from 'fumadocs-core/search/server'

export const revalidate = false

/**
 * The generated API reference, kept out of the index: its pages are linked
 * from the guides and the sidebar.
 */
const API_REFERENCE = '/docs/reference/api/'

/**
 * The search index of the guides, written out with the site and searched
 * in the browser.
 */
export const { staticGET: GET } = createFromSource({
  ...source,
  getPages: (locale) =>
    source.getPages(locale).filter((page) => !page.url.startsWith(API_REFERENCE)),
})
