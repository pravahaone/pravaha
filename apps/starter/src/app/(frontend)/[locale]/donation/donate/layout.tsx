import config from '@payload-config'

import type { RouteArgs } from '@pravahaone/next/views'
import {
  generateDonateMetadata,
  DonateLayout,
} from '@pravahaone/next/views/donation'

type Args = Omit<RouteArgs, 'searchParams'> & { children: React.ReactNode }

export const generateMetadata = ({ params }: Args) =>
  generateDonateMetadata({ config, params })

const Layout = ({ children, params }: Args) =>
  DonateLayout({ children, config, params })

export default Layout
