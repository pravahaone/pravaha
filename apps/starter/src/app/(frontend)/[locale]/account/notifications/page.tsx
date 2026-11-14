import config from '@payload-config'

import type { RouteArgs } from '@pravahaone/next/views'
import { AccountNotificationsPage } from '@pravahaone/next/views/newsletter'

export const dynamic = 'force-static'

const Page = ({ params }: RouteArgs) =>
  AccountNotificationsPage({ config, params })

export default Page
