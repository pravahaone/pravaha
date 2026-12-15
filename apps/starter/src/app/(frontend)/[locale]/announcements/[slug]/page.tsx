import config from '@payload-config'

import type { RouteArgs } from '@pravahaone/next/views'
import {
  generatePostMetadata,
  PostPage,
  generatePostParams,
} from '@pravahaone/next/views/content'

import { sections } from '@/renderers'

const kind = 'announcement'

type Args = RouteArgs<{ locale: string; slug?: string }>

export const generateStaticParams = () => generatePostParams(config, kind)

export const generateMetadata = ({ params }: Args) =>
  generatePostMetadata({ config, kind, params })

const Page = ({ params }: Args) => PostPage({ config, kind, params, sections })

export default Page
