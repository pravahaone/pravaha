import config from '@payload-config'

import type { RouteArgs } from '@pravahaone/next/views'
import {
  generatePublicationsMetadata,
  PublicationsPage,
} from '@pravahaone/next/views/publication'

/**
 * A page of the publication index, rendered on every request: each
 * publication's `access` decides whether this reader sees it listed.
 */
export const dynamic = 'force-dynamic'

type Args = RouteArgs<{ locale: string; pageNumber: string }>

export const generateMetadata = ({ params }: Args) =>
  generatePublicationsMetadata({ config, params })

const Page = ({ params }: Args) => PublicationsPage({ config, params })

export default Page
