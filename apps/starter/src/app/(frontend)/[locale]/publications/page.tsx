import config from '@payload-config'

import type { RouteArgs } from '@pravahaone/next/views'
import {
  generatePublicationsMetadata,
  PublicationsPage,
} from '@pravahaone/next/views/publication'

/**
 * The publication index, rendered on every request: each publication's
 * `access` decides whether this reader sees it listed.
 */
export const dynamic = 'force-dynamic'

export const generateMetadata = ({ params }: RouteArgs) =>
  generatePublicationsMetadata({ config, params })

const Page = ({ params }: RouteArgs) => PublicationsPage({ config, params })

export default Page
