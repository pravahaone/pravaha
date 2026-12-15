import config from '@payload-config'

import { generateLocaleParams } from '@pravahaone/next/views'
import {
  AccountLayout,
  generateAccountMetadata,
} from '@pravahaone/next/views/account'

import { CalendarLocales } from '@/components/account/calendar-locales'

type Args = {
  children: React.ReactNode
  params: Promise<{ locale: string }>
}

// `[locale]` is the one dynamic segment of the whole subtree, enumerated
// once here.
export const generateStaticParams = () => generateLocaleParams(config)

export const generateMetadata = ({ params }: Args) =>
  generateAccountMetadata({ config, params })

const Layout = ({ children, params }: Args) =>
  AccountLayout({
    children: <CalendarLocales>{children}</CalendarLocales>,
    config,
    params,
  })

export default Layout
