import config from '@payload-config'

import type { RouteArgs } from '@pravahaone/next/views'
import {
  generateProductMetadata,
  ProductPage,
  generateProductParams,
} from '@pravahaone/next/views/store'

type Args = RouteArgs<{ locale: string; slug?: string }>

export const dynamic = 'force-static'

export const generateStaticParams = () => generateProductParams(config)

export const generateMetadata = ({ params }: Args) =>
  generateProductMetadata({ config, params })

const Page = ({ params }: Args) => ProductPage({ config, params })

export default Page
