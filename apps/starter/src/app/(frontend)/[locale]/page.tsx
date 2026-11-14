import config from '@payload-config'

import type { RouteArgs } from '@pravahaone/next/views'
import {
  generateSitePageMetadata,
  SitePage,
} from '@pravahaone/next/views/content'

import { sections } from '@/renderers'

/**
 * An hour, in seconds, as for every page: a listing may show what falls from
 * today, so the page is rendered again within the hour.
 */
export const revalidate = 3600

export const generateMetadata = ({ params }: RouteArgs) =>
  generateSitePageMetadata({ config, params })

const Page = ({ params }: RouteArgs) => SitePage({ config, params, sections })

export default Page
