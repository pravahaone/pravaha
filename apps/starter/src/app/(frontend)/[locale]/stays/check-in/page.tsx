import config from '@payload-config'

import type { RouteArgs } from '@pravahaone/next/views'
import {
  staffMetadata,
  StayCheckInPage,
} from '@pravahaone/next/views/reservation'

/**
 * The check-in desk, rendered on every request: guests arrive and leave all
 * day.
 */
export const dynamic = 'force-dynamic'

export const metadata = staffMetadata

const Page = ({ params }: RouteArgs) => StayCheckInPage({ config, params })

export default Page
