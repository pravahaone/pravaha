#!/usr/bin/env node
/**
 * Fails an e2e run that skipped or flaked more than allowed. Playwright
 * counts a skip and a retried pass as green, so a run whose specs skipped
 * for want of a seed, a database row or an env var would pass while
 * testing nothing.
 *
 * The skip allowance covers the tests a default run may skip: those that
 * prove a setting it does not configure, such as a bucket. It is a count
 * rather than a list of names, so it fails closed: a new conditional skip
 * breaks the run until the count is raised, and raising it is a decision
 * about why a spec stopped running.
 */
import { readFileSync } from 'node:fs'

const REPORT = process.argv[2] ?? 'playwright-report/results.json'
const ALLOWED = Number(process.env.E2E_EXPECTED_SKIPS ?? '2')

// Playwright exits 0 once a retry passes, but a flake that reproduces under
// load is a bug in the test. None is allowed by default; raise it only to
// get an urgent fix through, then put it back.
const ALLOWED_FLAKY = Number(process.env.E2E_ALLOWED_FLAKY ?? '0')

let report

try {
  report = JSON.parse(readFileSync(REPORT, 'utf8'))
} catch (error) {
  console.error(
    `Could not read the Playwright JSON report at ${REPORT}.\n` +
      'Is the `json` reporter configured in playwright.config.ts?\n' +
      String(error),
  )
  process.exit(1)
}

// The report nests suites to any depth (file, then describe), and its
// `stats` are totals; walking the tree lets a failure name each test.
const skipped = []
const flaky = []

const walk = (suite) => {
  for (const spec of suite.specs ?? []) {
    for (const test of spec.tests ?? []) {
      const outcomes = (test.results ?? []).map((result) => result.status)

      if (
        outcomes.length > 0 &&
        outcomes.every((status) => status === 'skipped')
      ) {
        skipped.push(spec.title)
      }

      // Flaky as Playwright defines it: failed at least once and passed at
      // least once. The final status alone says passed.
      if (
        outcomes.some((status) => status === 'passed') &&
        outcomes.some((status) => status === 'failed' || status === 'timedOut')
      ) {
        flaky.push(spec.title)
      }
    }
  }

  for (const child of suite.suites ?? []) walk(child)
}

for (const suite of report.suites ?? []) walk(suite)

const summary = `${skipped.length} skipped, ${ALLOWED} allowed`

if (skipped.length > ALLOWED) {
  console.error(`\n⚠️  TOO MANY SKIPPED SPECS: ${summary}\n`)

  for (const title of skipped) console.error(`   · ${title}`)

  console.error(
    '\nA skip is not a pass. Something a spec needs was missing on this runner:\n' +
      'a seed, a database row, an env var. Fix the precondition rather than the\n' +
      'allowance; raise E2E_EXPECTED_SKIPS only as a deliberate decision.\n',
  )
  process.exit(1)
}

if (flaky.length > ALLOWED_FLAKY) {
  console.error(
    `\n⚠️  FLAKY SPECS: ${flaky.length} flaky, ${ALLOWED_FLAKY} allowed\n`,
  )

  for (const title of flaky) console.error(`   · ${title}`)

  console.error(
    '\nA flake is not a pass. Every flake in this suite so far has been a real bug in\n' +
      'the test: a hover race, a hydration race, a backoff longer than the test\n' +
      'timeout. Diagnose it rather than raising E2E_ALLOWED_FLAKY.\n',
  )
  process.exit(1)
}

// Fewer skips than allowed means a gap closed: not a failure, but the
// allowance comes down so the guard keeps its teeth.
if (skipped.length < ALLOWED) {
  console.log(
    `✓ ${summary}, fewer than allowed. If a gap closed for good, lower ` +
      'E2E_EXPECTED_SKIPS so this guard stays meaningful.',
  )
} else {
  console.log(`✓ ${summary}`)
}
