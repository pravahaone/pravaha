import { oauthProtectedResourceHandler } from '@payloadcms/plugin-mcp'
import config from '@payload-config'

/**
 * The agent endpoint's protected-resource metadata (RFC 9728) at the site
 * root, for a client that looks only there; Payload's MCP plugin serves it.
 */
export const GET = oauthProtectedResourceHandler({ config })
