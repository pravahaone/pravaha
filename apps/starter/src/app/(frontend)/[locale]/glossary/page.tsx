import config from '@payload-config'

import { generateLocaleParams, type RouteArgs } from '@pravahaone/next/views'
import {
  generateGlossaryMetadata,
  GlossaryPage,
} from '@pravahaone/next/views/content'

/** The glossary, rebuilt when an entry is saved, and hourly. */
export const dynamic = 'force-static'
export const revalidate = 3600

export const generateStaticParams = () => generateLocaleParams(config)

export const generateMetadata = ({ params }: RouteArgs) =>
  generateGlossaryMetadata({ config, params })

const Page = ({ params }: RouteArgs) => GlossaryPage({ config, params })

export default Page
