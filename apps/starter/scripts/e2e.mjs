import { spawnSync } from 'node:child_process'

/**
 * The e2e run as one command: the browser, Playwright, then the skip guard over its
 * report, whatever Playwright's own verdict. A run that fails and also
 * silently skips half the suite is the case the guard exists for, so it
 * runs every time and the exit status is the worse of the two.
 */
const run = (command, args) =>
  spawnSync(command, args, {
    env: { ...process.env, NODE_OPTIONS: '--no-deprecation --import=tsx/esm' },
    shell: process.platform === 'win32',
    stdio: 'inherit',
  }).status ?? 1

// The browser build the installed Playwright drives, fetched when a bump
// moves it and a no-op otherwise; a failed fetch leaves the run to fail on
// the browser it lacks, so its status is not taken.
run('pnpm', ['exec', 'playwright', 'install', 'chromium'])
const playwright = run('pnpm', [
  'exec',
  'playwright',
  'test',
  '--config=playwright.config.ts',
  ...process.argv.slice(2),
])
const skips = run('node', [
  'scripts/check-e2e-skips.mjs',
  'playwright-report/results.json',
])

process.exit(playwright || skips)
