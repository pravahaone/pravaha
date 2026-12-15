import config from '@payload-config'

import type { RouteArgs } from '@pravahaone/next/views'
import { AccountDeleteAccountWithDonationsPage } from '@pravahaone/next/views/donation'

export const dynamic = 'force-static'

const Page = ({ params }: RouteArgs) =>
  AccountDeleteAccountWithDonationsPage({ config, params })

export default Page
