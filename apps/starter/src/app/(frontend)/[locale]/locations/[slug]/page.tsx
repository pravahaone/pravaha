import config from '@payload-config'

import type { RouteArgs } from '@pravahaone/next/views'
import {
  generateLocationMetadata,
  LocationPage,
  generateLocationParams,
} from '@pravahaone/next/views/location'

/**
 * An hour, in seconds: a location's page is built once and served as built,
 * but its list of related posts, events and albums changes with them, so it
 * is rendered again within the hour.
 */
export const revalidate = 3600

type Args = RouteArgs<{ locale: string; slug?: string }>

export const generateStaticParams = () => generateLocationParams(config)

export const generateMetadata = ({ params }: Args) =>
  generateLocationMetadata({ config, params })

const Page = ({ params }: Args) => LocationPage({ config, params })

export default Page
