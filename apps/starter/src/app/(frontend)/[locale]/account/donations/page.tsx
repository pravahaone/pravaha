import config from '@payload-config'

import type { RouteArgs } from '@pravahaone/next/views'
import { AccountDonationsPage } from '@pravahaone/next/views/donation'

export const dynamic = 'force-static'

const Page = ({ params }: RouteArgs) => AccountDonationsPage({ config, params })

export default Page
