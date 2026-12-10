import { mcpPlugin, type MCPPluginConfig } from '@payloadcms/plugin-mcp'
import type { Plugin } from 'payload'

import { agentSessionTokens } from '@pravahaone/payload-profile/agents'
import { PLUGIN_ORDER } from '@pravahaone/shared/payload'

import { accessOf, PANEL_CAPABILITY, userCan } from '../access'
import { pravahaConfigOf } from '../plugin/registry'

/** The account plugin's slug, found among the plugins rather than imported. */
const PROFILE_PLUGIN_SLUG = '@pravahaone/payload-profile'

/** What a site adds to the agent endpoint: its own tools, prompts and resources, in Payload's shapes. */
export type AgentsOptions = Pick<
  MCPPluginConfig,
  'prompts' | 'resources' | 'tools'
>

/**
 * Payload's MCP endpoint at `/api/mcp`, for an AI agent acting as the
 * person who connects it: a holder of `core.panel`, once `access.agents`
 * lists a collection. Its token is a Better Auth session of theirs where
 * the profile plugin keeps the accounts, else Payload's own login token.
 * Deny-by-default access and `pravaha()`'s guard hold it to `access.agents`.
 *
 * @param options The site's own tools, prompts and resources.
 */
export const agents = (options: AgentsOptions = {}): Plugin => {
  const mcp = mcpPlugin({
    ...options,
    access: ({ req }) => {
      const { read, write } = pravahaConfigOf(req.payload).access.agents
      return (
        read.length + write.length > 0 &&
        userCan(accessOf(req), req.user, PANEL_CAPABILITY)
      )
    },
    oauth: { type: 'builtin' },
  })
  const plugin: Plugin = (config) => {
    if (config.plugins?.some(({ slug }) => slug === PROFILE_PLUGIN_SLUG)) {
      mcp.options = {
        ...mcp.options,
        oauth: { type: 'builtin', ...agentSessionTokens },
      }
    }
    return mcp(config)
  }
  plugin.slug = mcp.slug
  // After the modules that add collections, whose tools Payload makes.
  plugin.order = PLUGIN_ORDER.overAll
  return plugin
}
