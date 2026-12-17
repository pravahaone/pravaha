import config from '@payload-config'

import type { RouteArgs } from '@pravahaone/next/views'
import {
  WhichAddressPage,
  generateWhichAddressMetadata,
} from '@pravahaone/next/views/auth'

export const generateMetadata = ({ params }: RouteArgs) =>
  generateWhichAddressMetadata({ config, params })

const Page = ({ params, searchParams }: RouteArgs) =>
  WhichAddressPage({ config, params, searchParams })

export default Page
