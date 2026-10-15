#!/usr/bin/env node
// Runs OpenTofu in a site's infrastructure directory with the state
// bucket's credentials, derived from the Cloudflare token already in the
// environment, so no second key is made or typed. R2's S3 key pair for a
// token is its id and the SHA-256 of its value. `init` also creates the
// state bucket the first time: a configuration cannot make the bucket that
// holds its own state.
//
// Usage: node infra/scripts/tofu.mjs <dir> <command> [args…]
//   e.g. node infra/scripts/tofu.mjs apps/example/infra plan
//
// Reads CLOUDFLARE_API_TOKEN, and every other provider's credential and the
// TF_VAR_ secrets from the environment; with PRAVAHA_OPS_ENV naming a file,
// loads that file first. Prints no secret.
import { spawnSync } from 'node:child_process'
import { createHash } from 'node:crypto'
import { existsSync, readFileSync } from 'node:fs'
import { join } from 'node:path'

const API =
  process.env.CLOUDFLARE_API_BASE ?? 'https://api.cloudflare.com/client/v4'
const LOCATION = 'enam'

const fail = (message) => {
  console.error(`tofu.mjs: ${message}`)
  process.exit(1)
}

const [dir, command, ...rest] = process.argv.slice(2)
if (!dir || !command)
  fail('usage: node infra/scripts/tofu.mjs <dir> <command> [args…]')

if (process.env.PRAVAHA_OPS_ENV)
  process.loadEnvFile(process.env.PRAVAHA_OPS_ENV)
const token = process.env.CLOUDFLARE_API_TOKEN
if (!token) fail('CLOUDFLARE_API_TOKEN is unset')

const backendFile = join(dir, 'backend.hcl')
if (!existsSync(backendFile))
  fail(`${backendFile} is missing; copy backend.hcl.example`)
const backend = readFileSync(backendFile, 'utf8')
const bucket = backend.match(/^\s*bucket\s*=\s*"([^"]+)"/m)?.[1]
const account = backend.match(
  /https:\/\/([0-9a-f]{32})\.r2\.cloudflarestorage\.com/,
)?.[1]
if (!bucket || !account) {
  fail(
    `${backendFile} names no bucket, or no https://<account id>.r2.cloudflarestorage.com endpoint`,
  )
}

const call = async (path, init = {}) => {
  const response = await fetch(`${API}${path}`, {
    ...init,
    headers: {
      Authorization: `Bearer ${token}`,
      'Content-Type': 'application/json',
    },
  })
  const body = await response.json().catch(() => ({}))
  return { body, status: response.status }
}

// An account-owned token verifies under its account, a user's token under
// the user.
const tokenId = async () => {
  for (const path of [
    `/accounts/${account}/tokens/verify`,
    '/user/tokens/verify',
  ]) {
    const { body } = await call(path)
    if (body.success && body.result?.status === 'active') return body.result.id
  }
  fail(
    'the Cloudflare token did not verify as active under the account or the user',
  )
}

const ensureStateBucket = async () => {
  const found = await call(`/accounts/${account}/r2/buckets/${bucket}`)
  if (found.status === 200) return
  if (found.status !== 404)
    fail(`reading the state bucket answered ${found.status}`)
  const made = await call(`/accounts/${account}/r2/buckets`, {
    body: JSON.stringify({ locationHint: LOCATION, name: bucket }),
    method: 'POST',
  })
  if (!made.body.success)
    fail(`creating the state bucket answered ${made.status}`)
  console.error(`tofu.mjs: made the state bucket ${bucket}`)
}

const env = {
  ...process.env,
  AWS_ACCESS_KEY_ID: await tokenId(),
  AWS_SECRET_ACCESS_KEY: createHash('sha256').update(token).digest('hex'),
}
if (command === 'init') await ensureStateBucket()

const args = [
  `-chdir=${dir}`,
  command,
  ...(command === 'init' ? ['-backend-config=backend.hcl'] : []),
  ...rest,
]
const run = spawnSync(process.env.TOFU ?? 'tofu', args, {
  env,
  stdio: 'inherit',
})
if (run.error) fail(`could not run tofu: ${run.error.message}`)
process.exit(run.status ?? 1)
