import config from '@payload-config'

import type { RouteArgs } from '@pravahaone/next/views'
import {
  AccountRevertEmailPage,
  generateAccountRevertEmailMetadata,
} from '@pravahaone/next/views/account'

export const generateMetadata = ({ params }: RouteArgs) =>
  generateAccountRevertEmailMetadata({ config, params })

const Page = ({ params, searchParams }: RouteArgs) =>
  AccountRevertEmailPage({ config, params, searchParams })

export default Page
