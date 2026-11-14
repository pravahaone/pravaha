import config from '@payload-config'

import type { RouteArgs } from '@pravahaone/next/views'
import { CheckoutPage } from '@pravahaone/next/views/store'

const Page = ({ params, searchParams }: RouteArgs) =>
  CheckoutPage({ config, params, searchParams })

export default Page
