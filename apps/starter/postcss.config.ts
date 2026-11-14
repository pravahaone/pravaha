/**
 * PostCSS configuration.
 *
 * `.ts` is supported: Next 16's Turbopack config resolution accepts
 * `postcss.config.js`, `.mjs`, `.cjs`, `.ts`, `.mts` and `.cts`, run in a
 * Node.js worker pool (`vercel/next.js#89049`).
 *
 * Only `plugins` is read (verified against Next's own loader,
 * `getPostCssPlugins`, the webpack path; Turbopack's own resolution is
 * native code with no JS surface to read). Any other top-level key is
 * silently warned-and-ignored.
 * Each `plugins` entry is a plugin NAME: a bare string, a `[name, options]`
 * tuple, or, in map form, `{ [name]: options }`; `options` is always
 * `string | boolean | object`. An actual plugin instance or function is
 * explicitly REJECTED with an error: Next insists on resolving plugins by
 * name itself, it will not accept one you already `require()`d.
 */
type PostcssPluginOptions = string | boolean | Record<string, unknown>

type PostcssConfig = {
  plugins:
    | Record<string, PostcssPluginOptions>
    | Array<string | [string, PostcssPluginOptions]>
}

const config: PostcssConfig = {
  plugins: ['@tailwindcss/postcss'],
}

export default config
