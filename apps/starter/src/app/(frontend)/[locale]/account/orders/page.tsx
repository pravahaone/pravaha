import config from '@payload-config'

import type { RouteArgs } from '@pravahaone/next/views'
import { AccountOrdersPage } from '@pravahaone/next/views/store'

const Page = ({ params, searchParams }: RouteArgs) =>
  AccountOrdersPage({ config, params, searchParams })

export default Page
