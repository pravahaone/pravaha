import config from '@payload-config'

import type { RouteArgs } from '@pravahaone/next/views'
import {
  AlbumsPage,
  generateAlbumsMetadata,
} from '@pravahaone/next/views/content'

/**
 * The album index, rendered on every request: each album's `access` decides
 * whether this reader sees it listed.
 */
export const dynamic = 'force-dynamic'

export const generateMetadata = ({ params }: RouteArgs) =>
  generateAlbumsMetadata({ config, params })

const Page = ({ params }: RouteArgs) => AlbumsPage({ config, params })

export default Page
