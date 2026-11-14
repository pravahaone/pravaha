#!/usr/bin/env node
/**
 * Prints the client secret Sign in with Apple needs: an ES256 JWT signed
 * with the key from the Apple Developer portal, which Apple accepts for at
 * most 180 days. The secret alone goes to stdout, so it can be piped into
 * a secrets store.
 *
 *   node scripts/generate-apple-client-secret.mjs --team-id TEAMID1234 \
 *     --client-id com.example.pravaha.web --key-id KEYID12345 \
 *     --key-path ./AuthKey_KEYID12345.p8 [--expires-in-days 150]
 *   node scripts/generate-apple-client-secret.mjs --self-test
 */
import { readFileSync } from 'node:fs'
import { parseArgs } from 'node:util'
import { generateKeyPair, importPKCS8, jwtVerify, SignJWT } from 'jose'

const AUDIENCE = 'https://appleid.apple.com'
const LONGEST_DAYS = 180

/** The secret for a team, a Services id and a key, valid for `days` days. */
const clientSecret = ({ clientId, days, key, keyId, teamId }) =>
  new SignJWT({})
    .setProtectedHeader({ alg: 'ES256', kid: keyId })
    .setIssuer(teamId)
    .setSubject(clientId)
    .setAudience(AUDIENCE)
    .setIssuedAt()
    .setExpirationTime(`${days}d`)
    .sign(key)

/** Signs a secret with a throwaway key and verifies it. */
const selfTest = async () => {
  const { privateKey, publicKey } = await generateKeyPair('ES256')
  const secret = await clientSecret({
    clientId: 'com.example.selftest',
    days: 1,
    key: privateKey,
    keyId: 'SELFTESTKEY',
    teamId: 'SELFTESTTEAM',
  })
  const { payload, protectedHeader } = await jwtVerify(secret, publicKey, {
    audience: AUDIENCE,
    issuer: 'SELFTESTTEAM',
  })
  if (protectedHeader.kid !== 'SELFTESTKEY') {
    throw new Error('The secret does not carry its key id.')
  }
  if (payload.sub !== 'com.example.selftest') {
    throw new Error('The secret does not carry its Services id.')
  }
  console.log('OK: a secret signed and verified with a throwaway key.')
}

const { values } = parseArgs({
  options: {
    'client-id': { type: 'string' },
    'expires-in-days': { default: '150', type: 'string' },
    'key-id': { type: 'string' },
    'key-path': { type: 'string' },
    'self-test': { type: 'boolean' },
    'team-id': { type: 'string' },
  },
})

const fail = (message) => {
  console.error(message)
  process.exitCode = 1
}

if (values['self-test']) {
  await selfTest()
} else {
  const days = Number(values['expires-in-days'])
  const { 'client-id': clientId, 'key-id': keyId, 'team-id': teamId } = values
  if (!teamId || !clientId || !keyId || !values['key-path']) {
    fail(
      'Give --team-id, --client-id, --key-id and --key-path, or --self-test.',
    )
  } else if (!(days > 0 && days <= LONGEST_DAYS)) {
    fail(`--expires-in-days must be from 1 to ${LONGEST_DAYS}, Apple's cap.`)
  } else {
    const pem = readFileSync(values['key-path'], 'utf8')
    const key = await importPKCS8(pem, 'ES256').catch(() => undefined)
    if (!key) {
      fail('The key is not an EC key; download the .p8 from Apple again.')
    } else {
      console.log(await clientSecret({ clientId, days, key, keyId, teamId }))
    }
  }
}
