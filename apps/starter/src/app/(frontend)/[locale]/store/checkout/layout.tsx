import config from '@payload-config'

import type { RouteArgs } from '@pravahaone/next/views'
import {
  CheckoutLayout,
  generateCheckoutMetadata,
} from '@pravahaone/next/views/store'

type Args = Omit<RouteArgs, 'searchParams'> & { children: React.ReactNode }

export const generateMetadata = ({ params }: Args) =>
  generateCheckoutMetadata({ config, params })

const Layout = ({ children, params }: Args) =>
  CheckoutLayout({ children, config, params })

export default Layout
