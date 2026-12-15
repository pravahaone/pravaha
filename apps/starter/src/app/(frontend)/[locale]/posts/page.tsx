import config from '@payload-config'

import { generateLocaleParams, type RouteArgs } from '@pravahaone/next/views'
import {
  generatePostIndexMetadata,
  PostIndexPage,
} from '@pravahaone/next/views/content'

export const dynamic = 'force-static'
export const revalidate = 600

export const generateStaticParams = () => generateLocaleParams(config)

export const generateMetadata = ({ params }: RouteArgs) =>
  generatePostIndexMetadata({ config, params })

/**
 * The index of every post, whatever its kind; a kind's own index is at its
 * segment.
 */
const Page = ({ params }: RouteArgs) => PostIndexPage({ config, params })

export default Page
