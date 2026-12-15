import config from '@payload-config'

import type { RouteArgs } from '@pravahaone/next/views'
import {
  AccountDeleteAccountConfirmPage,
  generateAccountDeleteAccountConfirmMetadata,
} from '@pravahaone/next/views/account'

export const generateMetadata = ({ params }: RouteArgs) =>
  generateAccountDeleteAccountConfirmMetadata({ config, params })

const Page = ({ params, searchParams }: RouteArgs) =>
  AccountDeleteAccountConfirmPage({ config, params, searchParams })

export default Page
