'use client'

import { useRouter } from 'next/navigation'
import { useTranslations } from 'next-intl'

import { formatAdminURL } from 'payload/shared'

import { currentUserCan, useCurrentUser } from '@pravahaone/core/react'
import { exitPreview } from '@pravahaone/payload-content/api'
import {
  useAnnounceEditTarget,
  useEditTarget,
  type EditTargetValue,
} from '@pravahaone/payload-content/client/react'

/**
 * Whether the viewer may enter the staff panel, once the session is known;
 * `false` until then. The session is the platform's, which the header
 * already holds, so this costs no request of its own.
 */
const useMayEnterPanel = (): boolean =>
  currentUserCan(useCurrentUser().user, 'core.panel')

/**
 * Rendered by a route that shows one document, so the bar in the layout can
 * link to it. Renders nothing; the announcement is the headless tier's
 * `useAnnounceEditTarget`.
 */
export const EditTarget = (target: EditTargetValue) => {
  useAnnounceEditTarget(target)
  return null
}

/**
 * The strip staff see above every site page: the way to the dashboard, to
 * the document on screen, and out of preview. Nothing renders for anyone
 * else, and nothing renders before the session is known
 * (`useMayEnterPanel`), so a visitor never sees it flash.
 *
 * The bar's links are built the way Payload builds the panel's own, from
 * the site's `routes.admin`, which the application passes; the
 * default is Payload's, not a path this module assumes.
 */
export const EditBar = ({
  adminPath = '/admin',
  exitPreviewPath = '/next/exit-preview',
  preview = false,
}: {
  /** Where the staff panel is: the site's `routes.admin`. */
  adminPath?: string
  /** The route that ends draft mode; the content module's preview convention. */
  exitPreviewPath?: string
  /** Whether draft mode is on for this request. */
  preview?: boolean
}) => {
  const mayEnterPanel = useMayEnterPanel()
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
