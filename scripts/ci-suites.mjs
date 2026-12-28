// Picks the integration jobs that a change can affect, for .github/workflows/ci.yml.
//
//   node scripts/ci-suites.mjs <file>...      the changed files, or one per line on stdin
//   git diff --no-renames --name-only main | node scripts/ci-suites.mjs
//
// Prints "matrix=<JSON>" for $GITHUB_OUTPUT. A path that no rule below knows runs everything.
import { readFileSync, realpathSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

// The payment files that are slow enough on Cloudflare to have a runner of their own. The other
// job there runs all of tests/payment but these, so a new file cannot be left out of both.
export const APART = ['tests/payment/sleep.integration.test.ts', 'tests/payment/demo.integration.test.ts'];

// Real Hexcore and hydra-node containers. Each job runs on its own runner with its own head.
const JOBS = [
  {
    group: 'devkit',
    suite: 'devkit',
    'node-version': 24,
    browser: true,
    // Everything that no other job takes, so that a new suite cannot be left out.
    filter: '--exclude "tests/payment/**" --exclude "tests/match/**" --exclude "packages/cli/test/package/**"',
  },
  // Races in real time against the game server, on both runtimes of the template like the payment
  // cases below. They use no head of their own.
  { group: 'match', suite: 'match', 'node-version': 24, filter: 'tests/match', 'match-target': 'node' },
  { group: 'match', suite: 'match-cloudflare', 'node-version': 24, filter: 'tests/match', 'match-target': 'cloudflare' },
  // The payment cases run on both runtimes of the template.
  { group: 'payment', suite: 'payment', 'node-version': 24, filter: 'tests/payment', 'payment-target': 'node' },
  // "wrangler dev" runs the Cloudflare runtime on the runner and needs no account.
  {
    group: 'payment',
    suite: 'payment-cloudflare',
    'node-version': 24,
    filter: ['tests/payment', ...APART.map((file) => `--exclude ${file}`)].join(' '),
    'payment-target': 'cloudflare',
  },
  {
    group: 'payment',
    suite: 'payment-sleep-cloudflare',
    'node-version': 24,
    filter: APART.join(' '),
    'payment-target': 'cloudflare',
  },
  // On the oldest supported line, because this is what a user installs.
  { group: 'package', suite: 'package', 'node-version': 22, browser: true, filter: 'packages/cli/test/package' },
];

const ALL = ['devkit', 'match', 'payment', 'package'];
// The suites that run the CLI itself. The others only build it and start their head with it.
const CLI = ['devkit', 'package'];

// The first rule that matches a path decides. templates/payment has none: every suite runs it.
const RULES = [
  // No suite reads these. Markdown is copied into a created game, where nothing reads it either.
  [/^(apps\/landing|skills|docs)\/|\.md$|^\.github\/workflows\/release\.yml$/, []],
  [/^tests\/payment\/[^/]+\.test\.ts$/, ['payment']],
  // The match tests import the support files, and get wrangler through this directory.
  [/^tests\/payment\//, ['payment', 'match', 'devkit']],
  [/^tests\/match\//, ['match']],
  // The second template is packaged with the CLI. Its integration tests run in the devkit job.
  [/^templates\/prizes\//, ['devkit', 'package']],
  [/^tests\/prizes\//, ['devkit']],
  // What the shared head of the payment suites is started with: global-setup.ts, and through it
  // the build and "head up". Those are left to "everything"; only what they never load is named.
  [/^packages\/cli\/test\/(global-setup|devkit)\.ts$/, ALL],
  [/^packages\/cli\/test\//, CLI],
  [/^packages\/cli\/src\/(create|dev|dev-host|doctor|playtest)\//, CLI],
  [/^packages\/cli\/src\/commands\/(create|dev|doctor|test|wallet)\.ts$/, CLI],
];

export function groupsFor(file) {
  return RULES.find(([pattern]) => pattern.test(file))?.[1] ?? ALL;
}

/** The entries of the job matrix for a change to `files`. No files at all means: not known. */
export function jobsFor(files) {
  const groups = new Set(files.length ? files.flatMap(groupsFor) : ALL);
  return JOBS.filter((job) => groups.has(job.group)).map((job) => {
    const entry = { ...job };
    delete entry.group;
    return entry;
  });
}

if (process.argv[1] && realpathSync(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const args = process.argv.slice(2);
  const files = (args.length ? args : readFileSync(0, 'utf8').split('\n')).map((line) => line.trim()).filter(Boolean);
  const jobs = jobsFor(files);
  console.error(`Integration jobs: ${jobs.map((job) => job.suite).join(', ') || 'none'}`);
  console.log(`matrix=${JSON.stringify(jobs)}`);
}
