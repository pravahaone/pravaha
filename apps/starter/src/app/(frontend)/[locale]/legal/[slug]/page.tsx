import config from '@payload-config'

import type { RouteArgs } from '@pravahaone/next/views'
import {
  generateLegalMetadata,
  LegalPage,
  legalParams,
} from '@pravahaone/next/views/content'

type Args = RouteArgs<{ locale: string; slug?: string }>

export const generateStaticParams = () => legalParams(config)

export const generateMetadata = ({ params }: Args) =>
  generateLegalMetadata({ config, params })

const Page = ({ params }: Args) => LegalPage({ config, params })

export default Page
