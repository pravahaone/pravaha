import config from '@payload-config'

import type { RouteArgs } from '@pravahaone/next/views'
import {
  AccountCloseConfirmPage,
  generateAccountCloseConfirmMetadata,
} from '@pravahaone/next/views/account'

export const generateMetadata = ({ params }: RouteArgs) =>
  generateAccountCloseConfirmMetadata({ config, params })

const Page = ({ params, searchParams }: RouteArgs) =>
  AccountCloseConfirmPage({ config, params, searchParams })

export default Page
