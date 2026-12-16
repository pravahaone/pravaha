import type { ConfigDescriber } from './report'

const PREVIEW_VAR = 'PREVIEW_SECRET'

/**
 * Returns the boot report's entry for the secret a content preview link
 * carries, as the content module resolved it from `PREVIEW_SECRET`: set or
 * not, never its value.
 */
export const describePreview =
  (secret: string): ConfigDescriber =>
  () => {
    const set = secret.trim() !== ''
    return {
      domain: 'content',
      entries: [
        {
          envVar: PREVIEW_VAR,
          name: 'preview secret',
          source: set ? 'env' : 'default',
          value: set ? 'set' : '(unset: preview links are refused)',
        },
      ],
      knownEnvVars: [PREVIEW_VAR],
      warnings: [],
    }
  }
