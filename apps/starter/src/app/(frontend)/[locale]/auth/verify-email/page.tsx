import config from '@payload-config'

import type { RouteArgs } from '@pravahaone/next/views'
import {
  generateVerifyEmailMetadata,
  VerifyEmailPage,
} from '@pravahaone/next/views/auth'

export const generateMetadata = ({ params }: RouteArgs) =>
  generateVerifyEmailMetadata({ config, params })

const Page = ({ params, searchParams }: RouteArgs) =>
  VerifyEmailPage({ config, params, searchParams })

export default Page
