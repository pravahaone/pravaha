import { mcpPlugin, type MCPPluginConfig } from '@payloadcms/plugin-mcp'
import type { Plugin } from 'payload'

import { agentSessionTokens } from '@pravahaone/payload-profile/agents'
import { PLUGIN_ORDER } from '@pravahaone/shared/payload'

import { getAccessRegistry, PANEL_CAPABILITY, hasCapability } from '../access'
import { getPravahaConfig } from '../plugin/registry'

/** The account plugin's slug, found among the plugins rather than imported. */
const PROFILE_PLUGIN_SLUG = '@pravahaone/payload-profile'
/** `pravaha()`'s slug, found among the plugins rather than imported. */
const PRAVAHA_PLUGIN_SLUG = '@pravahaone/core'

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
 * A disabled `pravaha()` or profile plugin mounts none of it.
 * Deny-by-default access and `pravaha()`'s guard hold it to `access.agents`.
 *
 * @param options The site's own tools, prompts and resources.
 */
export const agents = (options: AgentsOptions = {}): Plugin => {
  const mcp = mcpPlugin({
    ...options,
    access: ({ req }) => {
      const { read, write } = getPravahaConfig(req.payload).access.agents
      return (
        read.length + write.length > 0 &&
        hasCapability(getAccessRegistry(req), req.user, PANEL_CAPABILITY)
      )
    },
    oauth: { type: 'builtin' },
  })
  const plugin: Plugin = (config) => {
    const listed = (slug: string) =>
      config.plugins?.find((candidate) => candidate.slug === slug)
    const disabled = (slug: string) =>
      (listed(slug)?.options as undefined | { disabled?: boolean })
        ?.disabled === true
    // A disabled profile plugin signs nobody in, so nobody could allow an
    // agent: neither it nor a disabled platform mounts the endpoint.
    if (disabled(PRAVAHA_PLUGIN_SLUG) || disabled(PROFILE_PLUGIN_SLUG)) {
      mcp.options = { ...mcp.options, disabled: true }
    } else if (listed(PROFILE_PLUGIN_SLUG)) {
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
