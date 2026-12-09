import { createMDX } from 'fumadocs-mdx/next'

const withMDX = createMDX()

/** @type {import('next').NextConfig} */
const config = {
  // A repository keeps its own rules for coding agents; `next dev` would
  // otherwise write a managed AGENTS.md of them, and of upgrade reminders,
  // beside this file.
  agentRules: false,
  experimental: { agentUpgrade: false },
  reactStrictMode: true,
  // Workspace packages ship TypeScript source.
  transpilePackages: ['@pravahaone/core', '@pravahaone/theme'],
}

export default withMDX(config)
