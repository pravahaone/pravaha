import { existsSync, readFileSync, writeFileSync } from 'node:fs'
import { resolve } from 'node:path'

import { strictObject, z } from 'payload'
import { defineCLICommand } from 'payload/cli'

import { auditAccess, type AccessFinding } from '../access/audit'
import {
  auditEndpoints,
  pruneInventory,
  type EndpointEntry,
} from '../access/endpoint-audit'
import { requirePravahaRegistry } from '../plugin/registry'

const DEFAULT_ALLOWANCE = 'access-check.json'
const DEFAULT_ENDPOINTS = 'access-endpoints.json'

/** The findings a site carries today, by operation, as the file holds them. */
type Allowance = Record<string, string>

const formatEndpointCaller = (
  entry: EndpointEntry | undefined,
): string | undefined =>
  typeof entry === 'object' ? `${entry.who} (when ${entry.when})` : entry

const readAllowance = (path: string): Allowance =>
  existsSync(path) ? (JSON.parse(readFileSync(path, 'utf8')) as Allowance) : {}

/** Who may call each endpoint the site mounts, as its file says. */
type EndpointInventory = Record<string, EndpointEntry>

const buildAllowance = (findings: readonly AccessFinding[]): Allowance =>
  Object.fromEntries(
    findings
      .map((finding) => [finding.operation, finding.detail] as const)
      .sort(([a], [b]) => a.localeCompare(b)),
  )

/**
 * The `payload access:check` command, which audits the access every
 * collection and global was given, plugins' included, against the
 * capabilities the modules registered. It reads the config without
 * connecting to the database.
 *
 * A finding is an operation left to Payload's default, a rule with no
 * declaration, or a capability nobody registered. The site's allowance file
 * lists the findings it has: a new finding fails, and so does one that has
 * gone, until `--write` records it.
 *
 * Deny-by-default access never covers an endpoint, so the command also holds
 * every endpoint the config mounts to the site's endpoint inventory, in the
 * words `auditEndpoints` knows: an endpoint mounted and not listed fails, and
 * so does one listed and no longer mounted.
 *
 * `--prune` fits both files to a site that installs fewer modules than they
 * were written for: it drops what the config does not have and adds
 * nothing. An endpoint listed with `when` stays.
 */
export const accessCheck = defineCLICommand({
  description:
    'Verify that every collection and global declares every operation through registered capabilities.',
  examples: [
    'payload access:check',
    'payload access:check --list',
    'payload access:check --write',
    'payload access:check --prune',
  ],
  input: strictObject({
    allowance: z._default(
      z
        .string()
        .check(
          z.describe(
            'The allowance file, relative to the working directory: the findings carried today, by operation.',
          ),
        ),
      DEFAULT_ALLOWANCE,
    ),
    endpoints: z._default(
      z
        .string()
        .check(
          z.describe(
            'The endpoint inventory, relative to the working directory: who may call each endpoint the config mounts.',
          ),
        ),
      DEFAULT_ENDPOINTS,
    ),
    list: z._default(
      z
        .boolean()
        .check(
          z.describe(
            'Print every operation with what it declares, and every endpoint with who may call it.',
          ),
        ),
      false,
    ),
    prune: z._default(
      z
        .boolean()
        .check(
          z.describe(
            'Drop from both files what this config does not have, an operation of a collection it lacks or an endpoint it does not mount, and add nothing: files written for more modules than are installed fit this site.',
          ),
        ),
      false,
    ),
    write: z._default(
      z
        .boolean()
        .check(
          z.describe(
            'Rewrite the allowance file with the findings as they are today.',
          ),
        ),
      false,
    ),
  }),
  handler: async ({ args, getConfig, isJSON }) => {
    const config = await getConfig()
    const registry = requirePravahaRegistry(config)
    const { entries, findings } = auditAccess(
      registry.access,
      registry.defaultAccess.own,
    )
    const inventoryPath = resolve(args.endpoints)
    const listed: EndpointInventory = existsSync(inventoryPath)
      ? (JSON.parse(readFileSync(inventoryPath, 'utf8')) as EndpointInventory)
      : {}
    const inventory = args.prune
      ? pruneInventory(listed, registry.endpoints)
      : listed
    if (args.prune) {
      writeFileSync(inventoryPath, `${JSON.stringify(inventory, null, 2)}\n`)
    }
    const capabilities = registry.access.capabilities
    const endpointFindings = auditEndpoints(
      registry.endpoints,
      inventory,
      (name) => capabilities.has(name),
    )
    const path = resolve(args.allowance)
    const operations = new Set(entries.map((entry) => entry.operation))
    const allowance = args.prune
      ? Object.fromEntries(
          Object.entries(readAllowance(path)).filter(([operation]) =>
            operations.has(operation),
          ),
        )
      : readAllowance(path)
    if (args.prune && !args.write) {
      writeFileSync(path, `${JSON.stringify(allowance, null, 2)}\n`)
    }
    const current = buildAllowance(findings)

    const fresh = Object.entries(current).filter(
      ([operation, detail]) => allowance[operation] !== detail,
    )
    const gone = Object.entries(allowance).filter(
      ([operation, detail]) => current[operation] !== detail,
    )
    const declared = entries.filter(
      (entry) => !['unnamed', 'untraceable'].includes(entry.kind),
    )

    if (args.write) {
      writeFileSync(path, `${JSON.stringify(current, null, 2)}\n`)
    }

    if (!isJSON) {
      if (args.list) {
        for (const entry of entries) {
          const capabilities = entry.capabilities.length
            ? ` ${entry.capabilities.join(', ')}`
            : ''
          process.stdout.write(
            `${entry.operation.padEnd(40)} ${entry.kind}${capabilities}\n`,
          )
        }
        for (const endpoint of registry.endpoints) {
          process.stdout.write(
            `${endpoint.padEnd(60)} ${formatEndpointCaller(inventory[endpoint]) ?? '(not listed)'}\n`,
          )
        }
      }
      for (const [operation, detail] of fresh) {
        process.stderr.write(
          `${operation} is ${detail}, and the allowance does not carry it\n`,
        )
      }
      if (!args.write) {
        for (const [operation, detail] of gone) {
          process.stderr.write(
            `${operation} is no longer ${detail}; run with --write to record it\n`,
          )
        }
      }
      for (const { detail, endpoint } of endpointFindings) {
        process.stderr.write(`${endpoint} ${detail} (${args.endpoints})\n`)
      }
      process.stdout.write(
        `${declared.length} operation(s) declared, ${findings.length} finding(s) ${args.write ? 'recorded in' : 'under'} ${args.allowance}, ${fresh.length} new, ${args.write ? 0 : gone.length} gone; ${registry.endpoints.length} endpoint(s) mounted, ${endpointFindings.length} finding(s) against ${args.endpoints}\n`,
      )
    }

    const failed =
      fresh.length > 0 ||
      (!args.write && gone.length > 0) ||
      endpointFindings.length > 0
    return {
      exitCode: failed ? 1 : undefined,
      result: { endpointFindings, entries, findings, fresh, gone },
    }
  },
})
