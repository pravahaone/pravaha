import {
  Forbidden,
  type Access,
  type CollectionBeforeOperationHook,
  type Field,
  type FieldAccess,
  type Where,
} from 'payload'

import {
  accessOf,
  canFieldLevel,
  MEDIA_MANAGE_CAPABILITY,
  MEDIA_UPLOAD_CAPABILITY,
  ownerAccess,
  userCanAny,
} from '../access'

/**
 * Every file for `media.manage`; for `media.upload`, the files one added
 * (Payload's `createdBy`). A `Where`, so an uploader's list narrows rather
 * than refusing. A file the system added (a seed, a migration) carries no
 * stamp and is `media.manage`'s alone. What an uploader may change on their
 * own file is what describes it; the rest is `managersWrite`, and the file
 * itself is `keepFileToManagers`'.
 */
export const ownUploadsOrAll: Access = ownerAccess(
  ({ req }) => {
    const { user } = req
    if (!user) return false
    const access = accessOf(req)
    if (userCanAny(access, user, MEDIA_MANAGE_CAPABILITY)) return true
    if (userCanAny(access, user, MEDIA_UPLOAD_CAPABILITY)) {
      const own: Where = { 'createdBy.value': { equals: user.id } }
      return own
    }
    return false
  },
  [MEDIA_MANAGE_CAPABILITY, MEDIA_UPLOAD_CAPABILITY],
)

/**
 * What only `media.manage` changes once a file is added: anything that is
 * not a description of it. A file is shared by every page that shows it,
 * so its facts, its derived data and where it is filed are the library's.
 */
export const managersWrite: FieldAccess = canFieldLevel(MEDIA_MANAGE_CAPABILITY)

/**
 * Payload's own upload fields, each named again only to give it
 * `managersWrite`: Payload merges a field of the same name into its own, as
 * an auth collection's `email` is restricted, so everything else about it
 * stays Payload's. `variants` is restricted whole; its fields are Payload's.
 * Without these, an uploader's update could point `url` or a variant's
 * `filename` at another file.
 */
export const uploadFactsKeptByManagers = (): Field[] => [
  ...(['filename', 'mimeType', 'thumbnailURL', 'url'] as const).map(
    (name): Field => ({
      name,
      type: 'text',
      access: { update: managersWrite },
    }),
  ),
  ...(['filesize', 'focalX', 'focalY', 'height', 'width'] as const).map(
    (name): Field => ({
      name,
      type: 'number',
      access: { update: managersWrite },
    }),
  ),
  {
    name: 'variants',
    type: 'group',
    access: { update: managersWrite },
    fields: [],
  },
]

type UploadEdits = {
  crop?: unknown
  focalPoint?: unknown
  heightInPx?: unknown
  widthInPx?: unknown
}

const editsTheImage = (edits: unknown): boolean => {
  if (!edits || typeof edits !== 'object') return false
  const { crop, focalPoint, heightInPx, widthInPx } = edits as UploadEdits
  return Boolean(crop || focalPoint || heightInPx || widthInPx)
}

/**
 * Whoever may change only a file's description cannot change the file: a
 * new file, a rename, a crop, a resize or a new focal point is refused,
 * since each rewrites the image on every page that shows it. Field access
 * cannot hold this, because the file is no field and Payload processes it,
 * focal point included, before field access runs. The focal point the panel
 * resends with every save is dropped rather than refused, and so are the
 * saved transforms (`_transforms`), which Payload would apply to the file
 * and which the panel never sends. A write that overrides access (the
 * system's) is let through.
 */
export const keepFileToManagers: CollectionBeforeOperationHook = ({
  args,
  // eslint-disable-next-line @typescript-eslint/no-deprecated -- Payload marks the union's 'read' member; this reads 'update'
  operation,
  req,
}) => {
  if (operation !== 'update') return args
  // Payload's rename route (`POST /api/<slug>/:id/rename`) runs this hook as
  // an update whose arguments carry the new `filename`.
  const renaming = typeof (args as { filename?: unknown }).filename === 'string'
  if ((args as { overrideAccess?: boolean }).overrideAccess) return args
  if (userCanAny(accessOf(req), req.user, MEDIA_MANAGE_CAPABILITY)) return args
  if (renaming || req.file || editsTheImage(req.query?.uploadEdits)) {
    throw new Forbidden(req.t)
  }
  const { data } = args as { data?: Record<string, unknown> }
  if (!data || !('focalX' in data || 'focalY' in data || '_transforms' in data))
    return args
  const { focalX: _x, focalY: _y, _transforms: _t, ...rest } = data
  return { ...args, data: rest }
}
