import config from '@payload-config'

import { localeParams, type RouteArgs } from '@pravahaone/next/views'
import { generateStoreMetadata, StorePage } from '@pravahaone/next/views/store'

export const generateStaticParams = () => localeParams(config)

export const generateMetadata = ({ params }: RouteArgs) =>
  generateStoreMetadata({ config, params })

const Page = ({ params, searchParams }: RouteArgs) =>
  StorePage({ config, params, searchParams })

export default Page
