import config from '@payload-config'

import type { RouteArgs } from '@pravahaone/next/views'
import { AccountRegistrationsPage } from '@pravahaone/next/views/reservation'

export const dynamic = 'force-static'

const Page = ({ params }: RouteArgs) =>
  AccountRegistrationsPage({ config, params })

export default Page
