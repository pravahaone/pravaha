import config from '@payload-config'

import type { RouteArgs } from '@pravahaone/next/views'
import {
  BiographyPage,
  generateBiographyMetadata,
} from '@pravahaone/next/views/content'

import { sections } from '@/renderers'

/**
 * A biography's page, at the content module's `records.biographyPath`,
 * rendered on every request: a biography that changes is shown at once.
 */
export const dynamic = 'force-dynamic'

type Args = RouteArgs<{ locale: string; slug: string }>

export const generateMetadata = ({ params }: Args) =>
  generateBiographyMetadata({ config, params })

const Page = ({ params }: Args) => BiographyPage({ config, params, sections })

export default Page
