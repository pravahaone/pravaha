import config from '@payload-config'

import type { RouteArgs } from '@pravahaone/next/views'
import {
  generateSeriesMetadata,
  SeriesPage,
} from '@pravahaone/next/views/publication'

/**
 * A series' page, rendered on every request: each part's `access` decides
 * whether this reader sees it listed.
 */
export const dynamic = 'force-dynamic'

type Args = RouteArgs<{ locale: string; slug: string }>

export const generateMetadata = ({ params }: Args) =>
  generateSeriesMetadata({ config, params })

const Page = ({ params }: Args) => SeriesPage({ config, params })

export default Page
