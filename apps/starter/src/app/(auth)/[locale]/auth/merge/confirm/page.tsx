import config from '@payload-config'

import type { RouteArgs } from '@pravahaone/next/views'
import {
  MergeConfirmPage,
  generateMergeConfirmMetadata,
} from '@pravahaone/next/views/auth'

export const generateMetadata = ({ params }: RouteArgs) =>
  generateMergeConfirmMetadata({ config, params })

const Page = ({ params, searchParams }: RouteArgs) =>
  MergeConfirmPage({ config, params, searchParams })

export default Page
