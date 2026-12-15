'use client'

import { useRouter } from 'next/navigation'
import { useTranslations } from 'next-intl'

import { formatAdminURL } from 'payload/shared'

import { hasListedCapability, useCurrentUser } from '@pravahaone/core/react'
import { exitPreview } from '@pravahaone/payload-content/api'
import {
  useAnnounceEditTarget,
  useEditTarget,
  type EditTargetValue,
} from '@pravahaone/payload-content/client/react'

/**
 * Returns whether the viewer may enter the admin panel, once the session is
 * known; `false` until then. It reads the session the header already holds,
 * so it makes no request of its own.
 */
const useCanEnterPanel = (): boolean =>
  hasListedCapability(useCurrentUser().user, 'core.panel')

/**
 * A marker a route that shows one document renders, so the bar in the layout
 * can link to that document. Renders nothing; it announces the document
 * with the content plugin's `useAnnounceEditTarget`.
 */
export const EditTarget = (target: EditTargetValue) => {
  useAnnounceEditTarget(target)
  return null
}

/**
 * The bar staff see above every page of the site: links to the dashboard,
 * to the document on screen, and out of preview. It renders nothing for
 * anyone else, and nothing before the session is known, so a visitor never
 * sees it flash. Its links are built from `adminPath`, as Payload builds the
 * panel's own.
 */
export const EditBar = ({
  adminPath = '/admin',
  exitPreviewPath = '/next/exit-preview',
  preview = false,
}: {
  /**
   * The admin panel's path: the app's `routes.admin`.
   * @default '/admin'
   */
  adminPath?: string
  /**
   * The route that ends draft mode, where the content module serves it.
   * @default '/next/exit-preview'
   */
  exitPreviewPath?: string
  /** Whether draft mode is on for this request. */
  preview?: boolean
}) => {
  const mayEnterPanel = useCanEnterPanel()
  const target = useEditTarget()
  const router = useRouter()
  const t = useTranslations('content.staff')

  // The bar links into the admin panel, so it is for whoever may enter it.
  if (!mayEnterPanel) return null

  const leavePreview = async () => {
    await exitPreview(exitPreviewPath)
    router.refresh()
  }
  // Plain anchors, so the application's `basePath` is written in, as it is
  // for a Next `Link` on its own.
  const panel = (path: '' | `/${string}` = '') =>
    formatAdminURL({ adminRoute: adminPath, includeBasePath: true, path })

  return (
    <div
      className="border-b border-border bg-card text-sm text-foreground print:hidden"
      data-edit-bar
    >
      <div className="container flex items-center gap-x-5 gap-y-1 py-2">
        <span className="text-muted-foreground">{t('label')}</span>
        <a className="hover:underline" href={panel()}>
          {t('dashboard')}
        </a>
        {target ? (
          <a
            className="hover:underline"
            href={panel(`/collections/${target.collection}/${target.id}`)}
          >
            {target.label}
          </a>
        ) : null}
        {preview ? (
          <button
            className="ms-auto font-medium hover:underline"
            onClick={leavePreview}
            type="button"
          >
            {t('exitPreview')}
          </button>
        ) : null}
      </div>
    </div>
  )
}
