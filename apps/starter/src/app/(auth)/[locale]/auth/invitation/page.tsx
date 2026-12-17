import config from '@payload-config'

import type { RouteArgs } from '@pravahaone/next/views'
import {
  InvitationPage,
  generateInvitationMetadata,
} from '@pravahaone/next/views/auth'

export const generateMetadata = ({ params }: RouteArgs) =>
  generateInvitationMetadata({ config, params })

const Page = ({ params, searchParams }: RouteArgs) =>
  InvitationPage({ config, params, searchParams })

export default Page
