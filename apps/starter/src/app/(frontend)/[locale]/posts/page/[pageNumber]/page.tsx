import config from '@payload-config'

import type { RouteArgs } from '@pravahaone/next/views'
import {
  generatePostIndexMetadata,
  PostIndexPage,
  generatePostIndexParams,
} from '@pravahaone/next/views/content'

export const revalidate = 600

type Args = RouteArgs<{ locale: string; pageNumber: string }>

export const generateStaticParams = () => generatePostIndexParams(config)

export const generateMetadata = ({ params }: Args) =>
  generatePostIndexMetadata({ config, params })

const Page = ({ params }: Args) => PostIndexPage({ config, params })

export default Page
