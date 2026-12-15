import config from '@payload-config'

import { generateLocaleParams, type RouteArgs } from '@pravahaone/next/views'
import { LoginPage } from '@pravahaone/next/views/auth'

export const dynamic = 'force-static'

export const generateStaticParams = () => generateLocaleParams(config)

const Page = ({ params }: RouteArgs) => LoginPage({ config, params })

export default Page
