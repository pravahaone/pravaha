import {
  anthropicResolver,
  matchesMimeType,
  mistralResolver,
  openAIResolver,
  payloadAltTextPlugin,
  validateAltText,
  type AltTextPluginConfig,
  type AltTextResolver,
  type VisionInstructions,
} from '@jhb.software/payload-alt-text-plugin'

import {
  createPayloadRequest,
  type CollectionSlug,
  type Config,
  type PayloadRequest,
  type TextareaField,
  type TextareaFieldValidation,
} from 'payload'
import { fieldAffectsData } from 'payload/shared'

import {
  getAccessRegistry,
  MEDIA_MANAGE_CAPABILITY,
  hasAnyCapability,
} from '../access'
import { getAbsoluteUrl } from '../env'
import { getAltTextSettings, type AltTextSettings } from '../env/alt-text'
import type { UploadRegistrations } from '../plugin/registry'
import { MEDIA_SLUG } from '../slugs'

/**
 * The resolver when no vision provider is configured: it declares no format
 * it can read, so the plugin disables the Generate button on every image
 * and a bulk run skips each as `unsupportedFormat`. Alt text is then
 * written by hand; the field and its rule are the same either way.
 */
export const unconfiguredResolver: AltTextResolver = {
  key: 'unconfigured',
  resolve: () =>
    Promise.resolve({
      error: 'No vision provider is configured for alt text.',
      success: false,
    }),
  resolveBulk: () =>
    Promise.resolve({
      error: 'No vision provider is configured for alt text.',
      success: false,
    }),
  supportedMimeTypes: [],
}

/**
 * The rule added to every provider's own instructions: alt text says
 * what can be seen, never who someone is or what they are assumed to be.
 */
export const ALT_TEXT_RULE =
  'Never name a person or guess who they are. Do not guess anyone’s age, ' +
  'faith, ethnicity or health. Describe what people are doing and what can ' +
  'be seen.'

const withHouseRule: VisionInstructions = ({ defaultInstructions }) =>
  `${defaultInstructions}\n\n${ALT_TEXT_RULE}`

/**
 * Returns the resolver the site's settings name, or `unconfiguredResolver`
 * for none.
 */
export const getAltTextResolver = (
  settings: AltTextSettings,
): AltTextResolver => {
  switch (settings.provider) {
    case 'anthropic':
      return anthropicResolver({
        apiKey: settings.apiKey,
        effort: 'low',
        instructions: withHouseRule,
        model: settings.model,
      })
    case 'mistral':
      return mistralResolver({
        apiKey: settings.apiKey,
        instructions: withHouseRule,
        model: settings.model,
      })
    case 'openai':
      return openAIResolver({
        apiKey: settings.apiKey,
        instructions: withHouseRule,
        model: settings.model,
      })
    case 'none':
      return unconfiguredResolver
  }
}

/** The files that carry alt text: images. A PDF in the library needs none. */
const ALT_TEXT_MIME_TYPES = ['image/*']

/**
 * Validates `alt` by the alt-text plugin's rule, except where a write does
 * not touch `alt`. The rule
 * lets an upload through without alt text, so a bulk upload of an event's
 * photos is not blocked, and asks for it on every later save of an image
 * in the locale being saved. Moving a file to a folder, or any partial
 * update that never sent `alt`, must not fail over it.
 */
const validateAltUnlessUntouched: TextareaFieldValidation = (value, args) => {
  const data = args.req.data as Record<string, unknown> | undefined
  if (!data || !('alt' in data)) return true
  return validateAltText(value, args, ALT_TEXT_MIME_TYPES)
}

/**
 * Returns the media library's `alt` validation. Where no vision provider is
 * configured, an
 * image's alt text is asked for when it is added: nothing can generate it
 * later, and whoever added it may afterwards change only their own files.
 * With a provider, the plugin's rule, under which the image is saved first
 * and Generate drafts its alt text. Album photos keep the plugin's rule
 * either way, so an event's photos still upload in bulk.
 */
export const validateAltOnUpload =
  (resolver: AltTextResolver): TextareaFieldValidation =>
  (value, args) => {
    // A resolver with no format list reads any image; an empty list is no
    // provider (`unconfiguredResolver`).
    const generates =
      resolver.supportedMimeTypes === undefined ||
      resolver.supportedMimeTypes.length > 0
    if (args.operation !== 'create' || generates) {
      return validateAltUnlessUntouched(value, args)
    }
    const mimeType = (args.data as { mimeType?: unknown } | undefined)?.mimeType
    if (
      typeof mimeType !== 'string' ||
      !matchesMimeType(mimeType, ALT_TEXT_MIME_TYPES)
    ) {
      return true
    }
    if (typeof value === 'string' && value.trim().length > 0) return true
    return args.req.t(
      '@jhb.software/payload-alt-text-plugin:theAlternateTextIsRequired' as never,
    )
  }

type StoredSize = { filename?: null | string; url?: null | string }

/**
 * Returns a private file as the one asking may fetch it, through Payload's own
 * file route and its access check: the signed URL a private bucket redirects
 * to, or, where files are kept on disk, the bytes as a `data:` URL. Either is
 * something a provider's fetch can read without the asker's session, and
 * neither outlives the request by more than the signed URL's minutes.
 */
const privateFileUrl = async (
  req: PayloadRequest,
  collection: string,
  filename: string,
): Promise<string> => {
  const route =
    req.payload.collections[collection as CollectionSlug]?.config.endpoints
  const endpoint = Array.isArray(route)
    ? route.find(
        ({ method, path }) => method === 'get' && path === '/file/:filename',
      )
    : undefined
  if (!endpoint) throw new Error(`${collection} serves no files.`)
  const fileReq = await createPayloadRequest({
    locale: req.locale ?? undefined,
    user: req.user ?? undefined,
    payload: req.payload,
  })
  fileReq.routeParams = { collection, filename }
  const response = await endpoint.handler(fileReq)
  const location = response.headers.get('location')
  if (response.status >= 300 && response.status < 400 && location) {
    return location
  }
  if (!response.ok) {
    throw new Error(`The image could not be read (status ${response.status}).`)
  }
  const type =
    response.headers.get('content-type') ?? 'application/octet-stream'
  const bytes = Buffer.from(await response.arrayBuffer())
  return `data:${type};base64,${bytes.toString('base64')}`
}

/**
 * Returns the function that gives the image the resolver describes: the
 * `medium` variant where it exists (a
 * resized copy, which carries no EXIF), else the file itself. A public
 * collection's is its absolute URL, which any provider can fetch; a private
 * collection's is fetched as the one asking (`privateFileUrl`).
 */
const altTextThumbnail =
  (
    privateCollections: ReadonlySet<string>,
  ): AltTextPluginConfig['getImageThumbnail'] =>
  (doc, { collection, req }) => {
    const medium = (
      doc.variants as Record<string, StoredSize | undefined> | undefined
    )?.medium
    if (privateCollections.has(collection)) {
      const filename =
        medium?.filename ?? (doc.filename as null | string | undefined)
      if (!filename) throw new Error('The image has no file to describe.')
      return privateFileUrl(req, collection, filename)
    }
    const url = medium?.url ?? (doc.url as null | string | undefined)
    if (!url) throw new Error('The image has no URL to describe.')
    return getAbsoluteUrl(req.payload, url)
  }

/**
 * Returns the alt-text plugin's `alt` field with two changes.
 *
 * It is not `required` in the schema: a required localized field is a NOT
 * NULL column, so saving an image in a locale that has no alt text yet
 * would fail in the database. The rule is `validate`'s.
 *
 * It is shown while a file is being added. The plugin's field hides itself
 * until the document has a MIME type, which a new upload has only once it
 * is saved, and the media library asks for it then where nothing can
 * generate it (`validateAltOnUpload`). What the rule requires, and which
 * files the health report counts, stay the collection's `mimeTypes`.
 */
const altAsPravahaShowsIt = (field: TextareaField): TextareaField => ({
  ...field,
  admin: {
    ...field.admin,
    custom: { ...field.admin?.custom, trackedMimeTypes: undefined },
  },
  required: false,
})

/**
 * Returns the config with the alt-text plugin over the upload collections that
 * registered for it: a localized, required `alt` with a Generate button,
 * generated `keywords` for the admin panel's search, bulk generation from the
 * list view and a health widget. Generating is for whoever adds images to one
 * of them, about the images they may read; the health report is for whoever
 * manages the media library.
 */
export const withAltText = (
  config: Config,
  uploads: Pick<UploadRegistrations, 'altText' | 'altTextBy' | 'private'>,
  resolver: AltTextResolver = getAltTextResolver(getAltTextSettings()),
): Config =>
  uploads.altText.size === 0
    ? config
    : payloadAltTextPlugin({
        access: ({ req }) =>
          hasAnyCapability(
            getAccessRegistry(req),
            req.user,
            ...uploads.altTextBy,
          ),
        collections: [...uploads.altText].map((slug) => ({
          mimeTypes: ALT_TEXT_MIME_TYPES,
          // Registered by modules as text; a site's generated types
          // narrow the slug union, which a module cannot see.
          slug: slug as CollectionSlug,
          validate:
            slug === MEDIA_SLUG
              ? validateAltOnUpload(resolver)
              : validateAltUnlessUntouched,
        })),
        fieldsOverride: ({ defaultFields }) =>
          defaultFields.map((field) =>
            fieldAffectsData(field) && field.name === 'alt'
              ? altAsPravahaShowsIt(field as TextareaField)
              : field,
          ),
        getImageThumbnail: altTextThumbnail(uploads.private),
        healthCheck: {
          access: ({ req }) =>
            hasAnyCapability(
              getAccessRegistry(req),
              req.user,
              MEDIA_MANAGE_CAPABILITY,
            ),
        },
        resolver,
      })(config)

/**
 * Returns the config with the alt-text fields alone, for a disabled
 * `pravaha()`: the same `alt` and `keywords` columns as {@link withAltText}
 * adds, written by hand, with no vision model, endpoint, start-up step,
 * dashboard widget, list button or hook.
 */
export const withAltTextFields = (
  config: Config,
  uploads: Pick<UploadRegistrations, 'altText' | 'altTextBy' | 'private'>,
): Config => {
  const added = withAltText(config, uploads, unconfiguredResolver)
  const before = new Map(
    (config.collections ?? []).map((collection) => [
      collection.slug,
      collection,
    ]),
  )
  return {
    ...added,
    admin: config.admin,
    collections: added.collections?.map((collection) => ({
      ...collection,
      admin: before.get(collection.slug)?.admin,
      hooks: before.get(collection.slug)?.hooks,
    })),
    endpoints: config.endpoints,
    onInit: config.onInit,
  }
}
