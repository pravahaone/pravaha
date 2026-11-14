import config from '@payload-config'

import type { RouteArgs } from '@pravahaone/next/views'
import {
  generateSearchMetadata,
  SearchPage,
} from '@pravahaone/next/views/content'

export const generateMetadata = ({ params }: RouteArgs) =>
  generateSearchMetadata({ config, params })

const Page = ({ params, searchParams }: RouteArgs) =>
  SearchPage({ config, params, searchParams })

export default Page
