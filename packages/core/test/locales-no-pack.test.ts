import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterAll, describe, expect, it } from 'vitest'

import { getLibraryStrings } from '@pravahaone/payload-profile/lib'

import { addLibraryEnglish, localesCheck, OPEN } from '../src/cli/locales-check'
import { checkMessages } from '../src/cli/message-check'

/**
 * The sign-in library translates its screens into a few languages. A site
 * language it has none for shows the library's English unless the site
 * words those strings itself, under `profile.authUI`; the locale check
 * holds such a language to every one of them.
 */

const EVERY_WAY = {
  emailCode: true,
  emailLink: true,
  passkey: true,
  password: true,
}

/** The modules' English, of which profile words a few library strings. */
const english = {
  profile: {
    account: 'Account',
    authUI: { core: { auth: { signIn: 'Sign in' } } },
  },
}

/** A file worded wherever the modules' English has a key; stand-ins, not a translation. */
const worded = {
  profile: {
    account: '[hi] Account',
    authUI: { core: { auth: { signIn: '[hi] Sign in' } } },
  },
}

const findings = (file: string, messages: object, signIn = EVERY_WAY) =>
  checkMessages(addLibraryEnglish(english, file, signIn), messages, {
    open: ['profile.authUI.'],
  })

/** The library's strings, each as given, as a site that words them all. */
const complete = (signIn = EVERY_WAY) => ({
  profile: { ...worded.profile, authUI: getLibraryStrings(signIn) },
})

describe('a language the sign-in library has no translation of', () => {
  it('is held to every library string the screens show', () => {
    const missing = findings('hi.json', worded)

    expect(missing).toContain('missing profile.authUI.core.auth.email')
    expect(missing).toContain('missing profile.authUI.core.auth.password')
    expect(missing).toContain('missing profile.authUI.core.auth.fieldRequired')
    expect(missing).toContain(
      'missing profile.authUI.plugins.magicLink.sendMagicLink',
    )
    expect(missing).toContain(
      'missing profile.authUI.plugins.twoFactor.twoFactor',
    )
    expect(missing).not.toContain('missing profile.authUI.core.auth.signIn')
  })

  it('passes once the site words them all', () => {
    expect(findings('hi.json', complete())).toEqual([])
  })

  it('is held to the arguments of the library’s own string', () => {
    const file = complete() as {
      profile: { authUI: { core: { auth: Record<string, string> } } }
    }
    file.profile.authUI.core.auth.continueWith = '[hi] Continue'
    expect(findings('hi.json', file)).toEqual([
      'profile.authUI.core.auth.continueWith arguments differ from English (missing provider)',
    ])
  })

  it('is not held to the strings of a way in the site turned off', () => {
    const off = { ...EVERY_WAY, emailLink: false, passkey: false }
    const missing = findings('hi.json', worded, off)

    expect(missing.some((each) => each.includes('.plugins.magicLink.'))).toBe(
      false,
    )
    expect(missing.some((each) => each.includes('.plugins.passkey.'))).toBe(
      false,
    )
    expect(missing).toContain(
      'missing profile.authUI.plugins.emailOtp.sendCode',
    )
    expect(findings('hi.json', complete(off), off)).toEqual([])
  })
})

describe('a language the library translates, and English', () => {
  it('are held to the modules’ English alone', () => {
    for (const file of ['es.json', 'pt-PT.json', 'de.json', 'en-GB.json']) {
      expect(findings(file, worded), file).toEqual([])
    }
  })
})

describe('`payload locales:check` on a site', () => {
  const dir = mkdtempSync(join(tmpdir(), 'locales-no-pack-'))
  afterAll(() => {
    rmSync(dir, { force: true, recursive: true })
    process.exitCode = undefined
  })

  /** The profile module's English, as the check reads it from the site. */
  const profileEnglish = JSON.parse(
    readFileSync(
      join('node_modules', '@pravahaone/payload-profile/messages/en.json'),
      'utf8',
    ),
  ) as object

  const run = async (config: object = { custom: {} }) =>
    (await localesCheck.handler({
      args: { dir },
      getConfig: async () => config,
      getPayload: async () => undefined,
      help: () => undefined,
      isJSON: true,
    } as never)) as { exitCode?: number; result: { findings: string[] } }

  it('fails a language with no library translation that words only the modules’ keys, and passes one the library translates', async () => {
    writeFileSync(join(dir, 'hi.json'), JSON.stringify(profileEnglish))
    writeFileSync(join(dir, 'fr.json'), JSON.stringify(profileEnglish))
    const { exitCode, result } = await run()
    const library = result.findings.filter((each) =>
      each.includes('profile.authUI.'),
    )

    expect(library).toContain(
      `${dir}/hi.json: missing profile.authUI.core.auth.email`,
    )
    expect(library).toContain(
      `${dir}/hi.json: missing profile.authUI.plugins.passkey.passkey`,
    )
    expect(library.filter((each) => each.includes('fr.json'))).toEqual([])
    expect(exitCode).toBe(1)
  })

  it('holds a language of the site that has no file at all to the library’s strings', async () => {
    const { exitCode, result } = await run({
      custom: {},
      localization: { localeCodes: ['en', 'es', 'bn', 'hi'] },
    })

    // Bengali has no file; Hindi and French have theirs from the test above.
    expect(result.findings).toContain(
      `${dir}/bn.json: missing profile.authUI.core.auth.email`,
    )
    expect(result.findings.filter((each) => each.includes('/es.json'))).toEqual(
      [],
    )
    expect(result.findings.filter((each) => each.includes('/en.json'))).toEqual(
      [],
    )
    // Only the library's strings: a module's own falls back to English.
    expect(
      result.findings.filter(
        (each) =>
          each.includes('/bn.json') && !each.includes('profile.authUI.'),
      ),
    ).toEqual([])
    expect(exitCode).toBe(1)
  })
})

describe('a site’s own line for an event that takes no registrations', () => {
  const modules = {
    reservation: { event: { closed: 'Registration is closed.' } },
  }
  const check = (event: object) =>
    checkMessages(
      modules,
      { reservation: { event } },
      { open: OPEN, shipped: modules },
    )

  it('is a message the site may add, though English has none', () => {
    expect(check({ noRegistration: 'Come as you are.' })).toEqual([])
    expect(check({ welcome: 'Come as you are.' })).toEqual([
      'reservation.event.welcome is not in English',
    ])
  })
})
