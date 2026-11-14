import config from '@payload-config'

import type { RouteArgs } from '@pravahaone/next/views'
import {
  EntryPage,
  generateEntryMetadata,
} from '@pravahaone/next/views/publication'

/**
 * A publication entry's page, rendered on every request: `access` decides
 * whether this reader sees it at all.
 */
export const dynamic = 'force-dynamic'

type Args = RouteArgs<{ locale: string; path: string[]; slug: string }>

export const generateMetadata = ({ params }: Args) =>
  generateEntryMetadata({ config, params })

const Page = ({ params }: Args) => EntryPage({ config, params })

export default Page
