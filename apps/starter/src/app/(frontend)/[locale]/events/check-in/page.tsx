import config from '@payload-config'

import type { RouteArgs } from '@pravahaone/next/views'
import {
  CheckInHomePage,
  staffMetadata,
} from '@pravahaone/next/views/reservation'

/**
 * The check-in desk, rendered on every request: registrations arrive until
 * the doors open.
 */
export const dynamic = 'force-dynamic'

export const metadata = staffMetadata

const Page = ({ params }: RouteArgs) => CheckInHomePage({ config, params })

export default Page
