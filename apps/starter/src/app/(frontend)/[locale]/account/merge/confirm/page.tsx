import config from '@payload-config'

import type { RouteArgs } from '@pravahaone/next/views'
import {
  AccountMergeConfirmPage,
  generateAccountMergeConfirmMetadata,
} from '@pravahaone/next/views/account'

export const generateMetadata = ({ params }: RouteArgs) =>
  generateAccountMergeConfirmMetadata({ config, params })

const Page = ({ params, searchParams }: RouteArgs) =>
  AccountMergeConfirmPage({ config, params, searchParams })

export default Page
