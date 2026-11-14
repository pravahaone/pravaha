import config from '@payload-config'

import type { RouteArgs } from '@pravahaone/next/views'
import { AccountSecurityPage } from '@pravahaone/next/views/account'

export const dynamic = 'force-static'

const Page = ({ params }: RouteArgs) => AccountSecurityPage({ config, params })

export default Page
