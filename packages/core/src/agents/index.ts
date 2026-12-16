import { mcpPlugin, type MCPPluginConfig } from '@payloadcms/plugin-mcp'
import type { Plugin } from 'payload'

import { agentSessionTokens } from '@pravahaone/payload-profile/agents'
import { PLUGIN_ORDER } from '@pravahaone/shared/payload'

import { getAccessRegistry, PANEL_CAPABILITY, hasCapability } from '../access'
import { getPravahaConfig } from '../plugin/registry'

/** The profile module's plugin slug, found in `plugins`, not imported. */
const PROFILE_PLUGIN_SLUG = '@pravahaone/payload-profile'
/** `pravaha()`'s slug, found in `plugins`, not imported. */
const PRAVAHA_PLUGIN_SLUG = '@pravahaone/core'

/** A site's own agent tools, prompts and resources, in Payload's shapes. */
export type AgentsOptions = Pick<
  MCPPluginConfig,
  'prompts' | 'resources' | 'tools'
>

/**
 * Returns the plugin that mounts Payload's MCP endpoint at `/api/mcp`, for
 * an AI agent acting as a holder of `core.panel` who connects it, once
 * `access.agents` lists a collection. Its token is a Better Auth session
 * where the profile module keeps the accounts, else Payload's login token.
 *
 * @example
 * ```ts
 * plugins: [...pravaha(config, options), agents()]
 * ```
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
