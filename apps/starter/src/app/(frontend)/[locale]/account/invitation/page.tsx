import config from '@payload-config'

import type { RouteArgs } from '@pravahaone/next/views'
import {
  AccountInvitationPage,
  generateAccountInvitationMetadata,
} from '@pravahaone/next/views/account'

export const generateMetadata = ({ params }: RouteArgs) =>
  generateAccountInvitationMetadata({ config, params })

const Page = ({ params, searchParams }: RouteArgs) =>
  AccountInvitationPage({ config, params, searchParams })

export default Page
