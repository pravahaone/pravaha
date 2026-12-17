import config from '@payload-config'

import type { RouteArgs } from '@pravahaone/next/views'
import {
  generateTwoFactorResetMetadata,
  TwoFactorResetPage,
} from '@pravahaone/next/views/auth'

export const generateMetadata = ({ params }: RouteArgs) =>
  generateTwoFactorResetMetadata({ config, params })

const Page = ({ params, searchParams }: RouteArgs) =>
  TwoFactorResetPage({ config, params, searchParams })

export default Page
