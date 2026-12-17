import config from '@payload-config'

import type { RouteArgs } from '@pravahaone/next/views'
import {
  AuthErrorPage,
  generateAuthErrorMetadata,
} from '@pravahaone/next/views/auth'

export const generateMetadata = ({ params }: RouteArgs) =>
  generateAuthErrorMetadata({ config, params })

const Page = ({ params, searchParams }: RouteArgs) =>
  AuthErrorPage({ config, params, searchParams })

export default Page
