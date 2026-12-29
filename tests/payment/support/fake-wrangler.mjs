// Stands for "npx wrangler" in deploy.test.ts. It answers from the file named by FAKE_WRANGLER_STATE,
// writes down what it was asked, and reaches nothing.
import { readFileSync, statSync, writeFileSync } from 'node:fs';

const file = process.env['FAKE_WRANGLER_STATE'];
const state = JSON.parse(readFileSync(file, 'utf8'));
const args = process.argv.slice(2);
const account = process.env['CLOUDFLARE_ACCOUNT_ID'];
const option = (name) => args[args.indexOf(name) + 1];
state.calls.push({ command: args.join(' '), account, banner: process.env['WRANGLER_HIDE_BANNER'] });

function answer(value, code = 0) {
  console.log(JSON.stringify(value, null, 2));
  process.exitCode = code;
}
function fail(message) {
  console.error(message);
  process.exitCode = 1;
}

switch (args[0]) {
  case '--version':
    break;
  case 'login':
    state.loggedIn = true;
    break;
  case 'whoami':
    if (state.loggedIn) answer({ loggedIn: true, accounts: state.accounts });
    else answer({ loggedIn: false }, 1);
    break;
  case 'auth':
    answer({ type: 'oauth', token: 'token-of-the-sign-in' });
    break;
  case 'secret': {
    const worker = state.workers[`${account}/${option('--name')}`];
    if (state.apiDown) fail('✘ [ERROR] A request to the Cloudflare API failed. [code: 10000]');
    else if (worker) answer(Object.keys(worker).map((name) => ({ name, type: 'secret_text' })));
    else fail(`✘ [ERROR] Worker "${option('--name')}" not found.`);
    break;
  }
  case 'deploy': {
    const name = /"name": "([^"]*)"/.exec(readFileSync('wrangler.jsonc', 'utf8'))[1];
    const worker = (state.workers[`${account}/${name}`] ??= {});
    const secrets = args.includes('--secrets-file') ? option('--secrets-file') : undefined;
    if (secrets) state.secretsFile = { path: secrets, mode: statSync(secrets).mode & 0o777 };
    if (state.deployFails) fail('✘ [ERROR] The upload failed.');
    else if (secrets) Object.assign(worker, JSON.parse(readFileSync(secrets, 'utf8')));
    break;
  }
  default:
    fail(`Unknown command ${args[0]}`);
}
writeFileSync(file, JSON.stringify(state));
