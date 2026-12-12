import config from '@payload-config'

import type { RouteArgs } from '@pravahaone/next/views'
import {
  AccountWhichAddressPage,
  generateAccountWhichAddressMetadata,
} from '@pravahaone/next/views/account'

export const generateMetadata = ({ params }: RouteArgs) =>
  generateAccountWhichAddressMetadata({ config, params })

const Page = ({ params, searchParams }: RouteArgs) =>
  AccountWhichAddressPage({ config, params, searchParams })

export default Page
