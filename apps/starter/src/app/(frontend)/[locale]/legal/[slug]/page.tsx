import config from '@payload-config'

import type { RouteArgs } from '@pravahaone/next/views'
import {
  generateLegalMetadata,
  LegalPage,
  generateLegalParams,
} from '@pravahaone/next/views/content'

import { sections } from '@/renderers'

type Args = RouteArgs<{ locale: string; slug?: string }>

export const generateStaticParams = () => generateLegalParams(config)

export const generateMetadata = ({ params }: Args) =>
  generateLegalMetadata({ config, params })

const Page = ({ params }: Args) => LegalPage({ config, params, sections })

export default Page
