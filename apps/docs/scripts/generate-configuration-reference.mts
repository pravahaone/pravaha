/**
 * The configuration reference: every key of `pravaha.config.ts`, its type,
 * its default and its allowed values, read from the schema `defineConfig`
 * validates with, and each key's description from the comment above it in
 * the schema's source. Generated before every build and never hand-edited;
 * the output file is ignored by git.
 */
import { readFileSync, writeFileSync } from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import * as z from 'zod/mini'

import { pravahaConfigSchema } from '@pravahaone/core/config'

import { escapeMdxText, readKeyComments } from './lib/mdx-text.mjs'

const APP = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const ROOT = path.resolve(APP, '../..')
const SOURCE = path.join(ROOT, 'packages/core/src/config/define.ts')
const OUT = path.join(APP, 'content/docs/reference/configuration.mdx')

type JsonSchema = {
  type?: string | string[]
  properties?: Record<string, JsonSchema>
  required?: string[]
  items?: JsonSchema
  enum?: unknown[]
  default?: unknown
  anyOf?: JsonSchema[]
  additionalProperties?: boolean | JsonSchema
  minimum?: number
  minLength?: number
  maxLength?: number
  pattern?: string
}

const getType = (schema: JsonSchema): string => {
  if (schema.enum)
    return schema.enum.map((value) => `\`${String(value)}\``).join(' · ')
  if (schema.anyOf) return schema.anyOf.map(getType).join(' or ')
  if (schema.type === 'array') return `array of ${getType(schema.items ?? {})}`
  if (schema.type === 'object') {
    if (schema.properties) return 'object'
    return 'record'
  }
  if (Array.isArray(schema.type)) return schema.type.join(' or ')
  return schema.type ?? 'unknown'
}

const constraints = (schema: JsonSchema): string => {
  const parts: string[] = []
  if (schema.pattern) parts.push(`matches \`${schema.pattern}\``)
  if (schema.minLength !== undefined)
    parts.push(`at least ${schema.minLength} characters`)
  if (schema.maxLength !== undefined)
    parts.push(`at most ${schema.maxLength} characters`)
  if (schema.minimum !== undefined) parts.push(`at least ${schema.minimum}`)
  return parts.join(', ')
}

const escape = (value: string) => value.replace(/\|/g, '\\|')

const rows: string[] = []

/** One table row per leaf key, and a heading per object, depth first. */
const walk = (
  schema: JsonSchema,
  prefix: string,
  docs: Map<string, string[]>,
) => {
  for (const [key, child] of Object.entries(schema.properties ?? {})) {
    const name = prefix ? `${prefix}.${key}` : key
    const required = schema.required?.includes(key) ?? false
    const description = docs.get(key)?.shift() ?? ''
    const fallback =
      child.default === undefined
        ? required
          ? 'required'
          : 'unset'
        : `\`${JSON.stringify(child.default)}\``
    const detail = escapeMdxText(
      [description, constraints(child)].filter(Boolean).join(' '),
    )
    rows.push(
      `| \`${name}\` | ${escape(getType(child))} | ${escape(fallback)} | ${escape(detail)} |`,
    )
    const nested = child.type === 'array' ? child.items : child
    if (nested?.properties)
      walk(nested, child.type === 'array' ? `${name}[]` : name, docs)
  }
}

const schema = z.toJSONSchema(pravahaConfigSchema, {
  io: 'input',
}) as JsonSchema
walk(schema, '', readKeyComments(readFileSync(SOURCE, 'utf8')))

writeFileSync(
  OUT,
  `---
title: Configuration reference
description: Every key of pravaha.config.ts, its type, its default and its allowed values.
---

Generated from the schema \`defineConfig\` validates with. A key marked
\`required\` has no default; \`unset\` means the platform's own value applies.
Module options are validated by each module's plugin and documented with the
module.

| Key | Type | Default | Description |
| --- | --- | --- | --- |
${rows.join('\n')}
`,
)

console.log(`generate-configuration-reference: ${rows.length} keys`)
