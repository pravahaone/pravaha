import config from '@payload-config'

import type { RouteArgs } from '@pravahaone/next/views'
import { AccountReservationsPage } from '@pravahaone/next/views/reservation'

export const dynamic = 'force-static'

const Page = ({ params }: RouteArgs) =>
  AccountReservationsPage({ config, params })

export default Page
