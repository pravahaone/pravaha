import config from '@payload-config'

import type { RouteArgs } from '@pravahaone/next/views'
import {
  EventPage,
  generateEventMetadata,
} from '@pravahaone/next/views/reservation'

/**
 * An event's page, rendered on every request: the places left change with
 * every registration.
 */
export const dynamic = 'force-dynamic'

type Args = RouteArgs<{ locale: string; slug?: string }>

export const generateMetadata = ({ params }: Args) =>
  generateEventMetadata({ config, params })

const Page = ({ params }: Args) => EventPage({ config, params })

export default Page
