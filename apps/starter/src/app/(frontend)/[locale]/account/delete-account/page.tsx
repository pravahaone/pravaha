import config from '@payload-config'

import type { RouteArgs } from '@pravahaone/next/views'
import { AccountDeleteAccountPage } from '@pravahaone/next/views/donation'

export const dynamic = 'force-static'

const Page = ({ params }: RouteArgs) =>
  AccountDeleteAccountPage({ config, params })

export default Page
