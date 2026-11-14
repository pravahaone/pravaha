import config from '@payload-config'

import type { RouteArgs } from '@pravahaone/next/views'
import { AccountPage } from '@pravahaone/next/views/account'

export const dynamic = 'force-static'

const Page = ({ params }: RouteArgs) => AccountPage({ config, params })

export default Page
