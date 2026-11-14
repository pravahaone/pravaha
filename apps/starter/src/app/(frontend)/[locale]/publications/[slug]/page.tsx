import config from '@payload-config'

import type { RouteArgs } from '@pravahaone/next/views'
import {
  generatePublicationMetadata,
  PublicationPage,
} from '@pravahaone/next/views/publication'

/**
 * A publication's page, rendered on every request: its `access` decides
 * whether this reader sees it at all.
 */
export const dynamic = 'force-dynamic'

type Args = RouteArgs<{ locale: string; slug: string }>

export const generateMetadata = ({ params }: Args) =>
  generatePublicationMetadata({ config, params })

const Page = ({ params }: Args) => PublicationPage({ config, params })

export default Page
