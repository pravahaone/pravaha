import config from '@payload-config'

import { generateLocaleParams, type RouteArgs } from '@pravahaone/next/views'
import {
  generatePostIndexMetadata,
  PostIndexPage,
} from '@pravahaone/next/views/content'

export const dynamic = 'force-static'
export const revalidate = 600

const kind = 'announcement'

export const generateStaticParams = () => generateLocaleParams(config)

export const generateMetadata = ({ params }: RouteArgs) =>
  generatePostIndexMetadata({ config, kind, params })

const Page = ({ params }: RouteArgs) => PostIndexPage({ config, kind, params })

export default Page
