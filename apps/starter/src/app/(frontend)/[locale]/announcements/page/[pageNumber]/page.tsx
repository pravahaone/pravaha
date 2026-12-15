import config from '@payload-config'

import type { RouteArgs } from '@pravahaone/next/views'
import {
  generatePostIndexMetadata,
  PostIndexPage,
  generatePostIndexParams,
} from '@pravahaone/next/views/content'

export const revalidate = 600

const kind = 'announcement'

type Args = RouteArgs<{ locale: string; pageNumber: string }>

export const generateStaticParams = () => generatePostIndexParams(config, kind)

export const generateMetadata = ({ params }: Args) =>
  generatePostIndexMetadata({ config, kind, params })

const Page = ({ params }: Args) => PostIndexPage({ config, kind, params })

export default Page
