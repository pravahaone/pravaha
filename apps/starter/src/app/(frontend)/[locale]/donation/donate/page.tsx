import config from '@payload-config'

import type { RouteArgs } from '@pravahaone/next/views'
import { DonatePage } from '@pravahaone/next/views/donation'

export const dynamic = 'force-static'

const Page = ({ params }: RouteArgs) => DonatePage({ config, params })

export default Page
