import config from '@payload-config'

import type { RouteArgs } from '@pravahaone/next/views'
import {
  generateSignInLinkMetadata,
  SignInLinkPage,
} from '@pravahaone/next/views/auth'

export const generateMetadata = ({ params }: RouteArgs) =>
  generateSignInLinkMetadata({ config, params })

const Page = ({ params, searchParams }: RouteArgs) =>
  SignInLinkPage({ config, params, searchParams })

export default Page
