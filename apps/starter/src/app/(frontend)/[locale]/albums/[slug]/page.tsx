import config from '@payload-config'

import type { RouteArgs } from '@pravahaone/next/views'
import {
  AlbumPage,
  generateAlbumMetadata,
} from '@pravahaone/next/views/content'

/**
 * An album's page, rendered on every request: the album's `access` and each
 * photo's decide what this reader sees.
 */
export const dynamic = 'force-dynamic'

type Args = RouteArgs<{ locale: string; slug: string }>

export const generateMetadata = ({ params, searchParams }: Args) =>
  generateAlbumMetadata({ config, params, searchParams })

const Page = ({ params, searchParams }: Args) =>
  AlbumPage({ config, params, searchParams })

export default Page
