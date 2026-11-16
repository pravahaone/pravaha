import { createMDX } from 'fumadocs-mdx/next'

const withMDX = createMDX()

/** @type {import('next').NextConfig} */
const config = {
  reactStrictMode: true,
  // Workspace packages ship TypeScript source.
  transpilePackages: ['@pravahaone/core', '@pravahaone/theme'],
}

export default withMDX(config)
