import config from '@payload-config'

import type { RouteArgs } from '@pravahaone/next/views'
import {
  DeleteAccountConfirmPage,
  generateDeleteAccountConfirmMetadata,
} from '@pravahaone/next/views/auth'

export const generateMetadata = ({ params }: RouteArgs) =>
  generateDeleteAccountConfirmMetadata({ config, params })

const Page = ({ params, searchParams }: RouteArgs) =>
  DeleteAccountConfirmPage({ config, params, searchParams })

export default Page
