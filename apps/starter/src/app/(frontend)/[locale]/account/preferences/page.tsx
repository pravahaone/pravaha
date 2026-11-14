import config from '@payload-config'

import type { RouteArgs } from '@pravahaone/next/views'
import { AccountPreferencesPage } from '@pravahaone/next/views/account'

export const dynamic = 'force-static'

const Page = ({ params }: RouteArgs) =>
  AccountPreferencesPage({ config, params })

export default Page
