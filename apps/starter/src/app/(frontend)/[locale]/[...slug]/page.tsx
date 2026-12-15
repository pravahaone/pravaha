import config from '@payload-config'

import type { RouteArgs } from '@pravahaone/next/views'
import {
  generateSitePageMetadata,
  SitePage,
  generateSitePageParams,
} from '@pravahaone/next/views/content'

import { sections } from '@/renderers'

/**
 * An hour, in seconds: a page is built once and served as built, but a
 * listing on it may show what falls from today or in this month, so it is
 * rendered again within the hour, without what has passed.
 */
export const revalidate = 3600

type Args = RouteArgs<{ locale: string; slug?: string[] }>

export const generateStaticParams = () => generateSitePageParams(config)

export const generateMetadata = ({ params }: Args) =>
  generateSitePageMetadata({ config, params })

const Page = ({ params }: Args) => SitePage({ config, params, sections })

export default Page
