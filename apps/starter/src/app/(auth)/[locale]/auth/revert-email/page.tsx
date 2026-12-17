import config from '@payload-config'

import type { RouteArgs } from '@pravahaone/next/views'
import {
  RevertEmailPage,
  generateRevertEmailMetadata,
} from '@pravahaone/next/views/auth'

export const generateMetadata = ({ params }: RouteArgs) =>
  generateRevertEmailMetadata({ config, params })

const Page = ({ params, searchParams }: RouteArgs) =>
  RevertEmailPage({ config, params, searchParams })

export default Page
