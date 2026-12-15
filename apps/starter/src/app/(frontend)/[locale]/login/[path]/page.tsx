import config from '@payload-config'

import type { RouteArgs } from '@pravahaone/next/views'
import {
  generateLoginViewMetadata,
  LoginViewPage,
  generateLoginViewParams,
} from '@pravahaone/next/views/auth'

type Args = RouteArgs<{ locale: string; path: string }>

export const dynamic = 'force-static'

export const generateStaticParams = () => generateLoginViewParams(config)

export const generateMetadata = ({ params }: Args) =>
  generateLoginViewMetadata({ config, params })

const Page = ({ params }: Args) => LoginViewPage({ config, params })

export default Page
