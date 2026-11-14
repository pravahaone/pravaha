import config from '@payload-config'

import type { RouteArgs } from '@pravahaone/next/views'
import {
  AccountAddEmailPage,
  generateAccountAddEmailMetadata,
} from '@pravahaone/next/views/account'

export const generateMetadata = ({ params }: RouteArgs) =>
  generateAccountAddEmailMetadata({ config, params })

const Page = ({ params, searchParams }: RouteArgs) =>
  AccountAddEmailPage({ config, params, searchParams })

export default Page
