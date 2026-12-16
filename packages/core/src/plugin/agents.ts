import {
  APIError,
  type CollectionBeforeOperationHook,
  type Config,
} from 'payload'

import { isAgentRequest, type AgentReach } from '../access/default-access'
import { createTranslatedLabel } from '../translations/labels'

/**
 * Holds an agent (MCP) to drafts and keeps it from deleting, on every
 * collection it reaches, even past access: Payload runs `beforeOperation`
 * under `overrideAccess`, which deny-by-default access cannot see. A save to
 * a collection with drafts must be a plain draft save unless the site listed
 * it in `access.agents.publish`; a delete is refused unless listed in
 * `access.agents.delete`. Where listed, the person's own access decides.
 * Collections the agent does not reach are left to deny-by-default access
 * alone, so the hooks of an allowed save may keep their own records in sync
 * (the search index).
 */
export const restrictAgentWrites = (
  config: Config,
  agents: AgentReach,
): void => {
  const reached = new Set([...agents.write, ...agents.read])
  config.collections = config.collections?.map((collection) => {
    const { slug } = collection
    if (!reached.has(slug)) return collection
    const drafts =
      typeof collection.versions === 'object' &&
      Boolean(collection.versions.drafts)
    const assertAgentCanWrite: CollectionBeforeOperationHook = ({
      args,
      // oxlint-disable-next-line typescript/no-deprecated -- Payload marks the union's 'read' member; this reads 'create', 'update', 'restoreVersion' and 'delete'
      operation,
      req,
    }) => {
      if (!isAgentRequest(req)) return args
      if (operation === 'delete' && !agents.delete.includes(slug)) {
        // server-string: an agent reads it as its tool's error; no page shows it
        throw new APIError(`An agent cannot delete in ${slug}.`, 403)
      }
      if (
        drafts &&
        !agents.publish.includes(slug) &&
        (operation === 'create' ||
          operation === 'update' ||
          operation === 'restoreVersion')
      ) {
        const { data, draft, publishAllLocales, unpublishAllLocales } =
          args as {
            data?: { _status?: unknown }
            draft?: boolean
            publishAllLocales?: boolean
            unpublishAllLocales?: boolean
          }
        if (
          draft !== true ||
          publishAllLocales ||
          unpublishAllLocales ||
          data?._status === 'published'
        ) {
          // server-string: an agent reads it as its tool's error; no page shows it
          throw new APIError(
            `An agent saves ${slug} as drafts only: save with draft: true, and a person publishes.`,
            403,
          )
        }
      }
      return args
    }
    return {
      ...collection,
      hooks: {
        ...collection.hooks,
        // First, so no other hook acts on a save that is refused.
        beforeOperation: [
          assertAgentCanWrite,
          ...(collection.hooks?.beforeOperation ?? []),
        ],
      },
    }
  })
}

/**
 * Adds `updatedVia` to each collection an agent may write: which API the last
 * save came through (`req.payloadAPI`): `REST` from the panel or the site,
 * `MCP` from an agent, `local` from the server. Each version keeps it, so an
 * agent's save can be told from its person's afterwards. Text, not a select,
 * since Payload may add APIs; no input is kept, as Payload's `updatedBy` keeps
 * none.
 */
export const addUpdatedViaField = (
  config: Config,
  agents: AgentReach,
): void => {
  config.collections = config.collections?.map((collection) =>
    agents.write.includes(collection.slug)
      ? {
          ...collection,
          fields: [
            ...collection.fields,
            {
              name: 'updatedVia',
              type: 'text',
              access: { create: () => false, update: () => false },
              admin: {
                description: createTranslatedLabel(
                  'core:agents.updatedVia.description',
                ),
                disabled: { bulkEdit: true },
                position: 'sidebar',
                readOnly: true,
              },
              hooks: { beforeChange: [({ req }) => req.payloadAPI] },
              label: createTranslatedLabel('core:agents.updatedVia.label'),
            },
          ],
        }
      : collection,
  )
}
