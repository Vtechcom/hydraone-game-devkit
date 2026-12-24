// The steps of "npm run deploy": sign in, choose the account, show the address, ask, deploy, wait
// until the game answers. Each one says what it is about to do, and nothing goes online unasked.
import { spawn, type StdioOptions } from 'node:child_process'
import { randomBytes } from 'node:crypto'
import { existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { stripVTControlCharacters } from 'node:util'

import { chooseAddress, readWrangler, setValue, settingsProblem, textOf, WRANGLER } from './wrangler-config.ts'

/** What the steps use of the machine they run on. */
export interface Surroundings {
  /** The directory of the game. */
  directory: string
  /** A person can read and answer: there is a terminal. */
  interactive: boolean
  nodeVersion: string
  env: NodeJS.ProcessEnv
  /** The command that runs wrangler. */
  wrangler: string[]
  log: (message: string) => void
  ask: (question: string) => Promise<string>
  fetch: typeof fetch
  /** How often /healthz is asked after a deployment, and for how long at most. */
  health: { everyMs: number; forMs: number }
}

interface Account {
  id: string
  name: string
}

/** What this folder has deployed, kept beside the game. No secrets. */
const RECORD = 'cloudflare.json'
/** The first deployment of a game answers 404 (error 1042) for some seconds, now and then. */
const ANSWERS_IN_A_ROW = 5

/** Deploys the game. Returns the exit code. */
export async function deploy(args: string[], around: Surroundings): Promise<number> {
  try {
    await steps(args, around)
    return 0
  } catch (error) {
    around.log(`\n${(error as Error).message}`)
    return 1
  }
}

async function steps(args: string[], around: Surroundings): Promise<void> {
  const { directory, log } = around
  const dryRun = args.includes('--dry-run')
  const unknown = args.find((arg) => arg !== '--dry-run')
  if (unknown) throw new Error(`Unknown option "${unknown}". Use "npm run deploy" or "npm run deploy -- --dry-run".`)

  const [major = 0, minor = 0] = around.nodeVersion.split('.').map(Number)
  if (major < 22 || (major === 22 && minor < 19)) {
    throw new Error(`Deploying needs Node.js 22.19 or newer, and this is ${around.nodeVersion}. Update Node.js, then run it again.`)
  }
  if (!dryRun && !around.interactive) {
    throw new Error(
      'Deploying asks you questions and may open a browser, so run it yourself in a terminal:\n\n' +
        `  cd "${directory}"\n  npm run deploy\n\n` +
        'To only check that the game builds for Cloudflare, without an account: npm run deploy -- --dry-run',
    )
  }
  try {
    createRequire(join(directory, 'package.json')).resolve('vite/package.json')
  } catch {
    throw new Error('The packages of the game are not installed. Run "npm install" first.')
  }
  const wrangler = wranglerIn(around)

  if (dryRun) {
    log(`Dry run: building the game and packing it with ${WRANGLER}. Nothing is sent to Cloudflare.`)
    await wrangler.show(['deploy', '--dry-run'])
    log('\nThe game builds and packs for Cloudflare. Nothing was sent. To deploy it: npm run deploy')
    return
  }

  const file = join(directory, 'wrangler.jsonc')
  const config = readWrangler(readFileSync(file, 'utf8'))
  const worker = config.name ?? ''
  // The rule of workers.dev for the name of a Worker.
  if (!/^[a-z0-9]([a-z0-9-]{0,61}[a-z0-9])?$/i.test(worker)) {
    throw new Error('Set "name" in wrangler.jsonc: up to 63 letters, digits and "-", not starting or ending with "-".')
  }

  log(`Getting Cloudflare's tool, ${WRANGLER}. The first time, this downloads it and takes a minute.`)
  await wrangler.show(['--version'])
  const accounts = await signIn(around, wrangler)
  const account = await chooseAccount(around, accounts, config.account_id)
  wrangler.account = account.id

  log(`Looking for a Worker called "${worker}" in ${account.name}.`)
  const online = await findWorker(wrangler, worker)
  const record = readRecord(directory)
  const ours = record?.worker === worker && record.accountId === account.id
  if (online && !ours) await confirmReplace(around, worker)

  const address = chooseAddress(config)
  let origin: string
  let subdomain: string | undefined
  if (address.kind === 'own') origin = address.origin
  else {
    log('Asking Cloudflare for the workers.dev subdomain of the account.')
    subdomain = await accountSubdomain(around, wrangler, account.id, worker)
    origin = `https://${worker}.${subdomain}.workers.dev`
  }

  // A first deployment is a demo. Later ones keep what the file says, as opening or closing sales is
  // the owner's own step; so does a Worker taken over by a file that already names a head.
  const namesHead = textOf(config.vars?.['HYDRA_NODE_URL']) !== '' || textOf(config.vars?.['STUDIO_ADDRESS']) !== ''
  const demo = !online || (!ours && !namesHead)
  const payments = demo ? 'off' : textOf(config.vars?.['PAYMENTS'])
  const secrets = online?.secrets ?? []
  const needsSecret = !secrets.includes('SESSION_SECRET')
  const problem = await settingsProblem(
    { ...config.vars, PUBLIC_ORIGIN: origin, PAYMENTS: payments },
    needsSecret ? [...secrets, 'SESSION_SECRET'] : secrets,
  )
  if (problem) throw new Error(`Not deployed. ${problem}`)

  log('\nReady to put the game online:')
  log(`  Account:  ${account.name}`)
  log(`  Worker:   ${worker} (${online ? 'already online: its players keep their data' : 'new'})`)
  log(`  Address:  ${origin}`)
  log(`  Selling:  ${payments === 'off' ? 'off (demo mode: free runs every day, no Hydra head needed)' : 'ON (test ADA through your Hydra head)'}`)
  if (subdomain) {
    log(
      `\nEveryone who has the address sees "${subdomain}", the subdomain of your account, which can hold your name or\n` +
        'e-mail address. To change it first: Cloudflare dashboard > Workers & Pages > "Change" next to "Your subdomain".\n' +
        'It is the same for every Worker of the account. Then run this again.',
    )
  }
  if (!(await yes(around, '\nPut it online?'))) throw new Error('Stopped. Nothing was put online.')

  let text = readFileSync(file, 'utf8')
  if (config.account_id !== account.id) text = setValue(text, ['account_id'], account.id)
  if (config.vars?.['PUBLIC_ORIGIN'] !== origin) text = setValue(text, ['vars', 'PUBLIC_ORIGIN'], origin)
  if (demo && config.vars?.['PAYMENTS'] !== 'off') text = setValue(text, ['vars', 'PAYMENTS'], 'off')
  writeFileSync(file, text)
  writeFileSync(join(directory, RECORD), `${JSON.stringify({ accountId: account.id, worker }, null, 2)}\n`)

  log('\nBuilding the game and sending it to Cloudflare.')
  await publish(wrangler, needsSecret)

  log(`\nWaiting until ${origin}/healthz answers. A new address can take a minute or more.`)
  const failure = await waitForGame(around, origin, payments === 'off' ? 'off' : 'on')
  if (failure) {
    throw new Error(
      `The game was sent to Cloudflare, but ${origin}/healthz does not answer well yet. Last answer: ${failure}\n` +
        `  - A new workers.dev subdomain or custom domain can take some minutes. Open ${origin}/healthz later.\n` +
        `  - "The game server is not set up" means a setting is wrong. Read the log while you open the game:\n` +
        `    npx ${WRANGLER} tail\n` +
        `  - Errors are also in the Cloudflare dashboard: Workers & Pages > ${worker} > Observability.`,
    )
  }

  log(`\nYour game is online: ${origin}\n`)
  log('What next:')
  if (payments === 'off') {
    log('  - Open the address and press "Try it" to play. Signing in, the shop and versus play work when HydraOne opens the game.')
  }
  log('  - After a change, run "npm run deploy" again. It puts the new version online and keeps the players\' data.')
  log(`  - Keep wrangler.jsonc and ${RECORD} with the game: they remember where it is. They hold no secrets.`)
}

/** wrangler, run in the directory of the game. */
function wranglerIn({ directory, env, wrangler }: Surroundings) {
  const run = (args: string[], capture: boolean, account: string | undefined) =>
    new Promise<{ code: number; stdout: string; stderr: string }>((resolve, reject) => {
      const [command = '', ...fixed] = wrangler
      const all = [...fixed, ...args]
      const stdio: StdioOptions = capture ? ['ignore', 'pipe', 'pipe'] : 'inherit'
      // Without the banner that recommends another tool of Cloudflare's: errors and questions stay.
      const own = { ...env, WRANGLER_HIDE_BANNER: 'true', ...(account ? { CLOUDFLARE_ACCOUNT_ID: account } : {}) }
      const options = { cwd: directory, env: own, stdio }
      // On Windows npx is a script of cmd.exe, which takes one line: a path with spaces is quoted.
      const quoted = (part: string) => (/^[\w@.:\\/=-]+$/.test(part) ? part : `"${part}"`)
      const child =
        process.platform === 'win32'
          ? spawn([command, ...all].map(quoted).join(' '), { ...options, shell: true })
          : spawn(command, all, options)
      let stdout = ''
      let stderr = ''
      child.stdout?.on('data', (chunk: Buffer) => (stdout += chunk.toString()))
      child.stderr?.on('data', (chunk: Buffer) => (stderr += chunk.toString()))
      child.once('error', (error) => reject(new Error(`Cannot run ${command}: ${error.message}`)))
      child.once('close', (code) =>
        resolve({ code: code ?? 1, stdout: stripVTControlCharacters(stdout), stderr: stripVTControlCharacters(stderr) }),
      )
    })

  return {
    /** The account every command is for, once it is chosen. */
    account: undefined as string | undefined,
    /** With the terminal: the person sees what wrangler says, and can answer it. */
    async show(args: string[]): Promise<void> {
      const { code } = await run(args, false, this.account)
      if (code !== 0) throw new Error(`"wrangler ${args[0]}" did not finish. Read its message above, then run this again.`)
    },
    /** Without it: what wrangler says is returned. */
    read(args: string[]) {
      return run(args, true, this.account)
    },
  }
}
type Wrangler = ReturnType<typeof wranglerIn>

/** The JSON a command of wrangler wrote, which may follow other lines. */
function jsonOf<Result>(output: string): Result | undefined {
  const start = output.search(/^[[{]/m)
  if (start < 0) return undefined
  try {
    return JSON.parse(output.slice(start)) as Result
  } catch {
    return undefined
  }
}

async function signIn(around: Surroundings, wrangler: Wrangler): Promise<Account[]> {
  const whoami = async () => {
    const { stdout, stderr } = await wrangler.read(['whoami', '--json'])
    const answer = jsonOf<{ loggedIn: boolean; accounts?: Account[] }>(stdout)
    if (!answer) throw new Error(`Cloudflare could not be asked who is signed in:\n${stderr || stdout}`)
    return answer.loggedIn ? (answer.accounts ?? []) : undefined
  }
  around.log('Checking who is signed in to Cloudflare.')
  const signedIn = await whoami()
  if (signedIn) return signedIn

  around.log(
    'You are not signed in. A browser window opens now: sign in there, or create a free account, and press "Allow".',
  )
  await wrangler.show(['login'])
  const accounts = await whoami()
  if (!accounts) throw new Error('Still not signed in. Nothing was changed. Run "npm run deploy" again.')
  return accounts
}

/** The account named before, the only one, or the one the person picks. Never just the first. */
async function chooseAccount(around: Surroundings, accounts: Account[], written: string | undefined): Promise<Account> {
  const named = around.env['CLOUDFLARE_ACCOUNT_ID'] || written
  if (named) {
    const account = accounts.find(({ id }) => id === named)
    if (account) return account
    const where = around.env['CLOUDFLARE_ACCOUNT_ID'] ? 'CLOUDFLARE_ACCOUNT_ID' : '"account_id" in wrangler.jsonc'
    throw new Error(
      `${where} names an account that this sign-in cannot use. Sign in as its owner with "npx ${WRANGLER} login",\n` +
        'or remove the setting to choose another account.',
    )
  }
  if (accounts.length === 0) throw new Error('This sign-in has no Cloudflare account. Nothing was changed.')
  if (accounts.length === 1) return accounts[0]!

  around.log('\nThis sign-in can use several Cloudflare accounts:')
  accounts.forEach(({ name }, index) => around.log(`  ${index + 1}. ${name}`))
  for (;;) {
    const answer = (await around.ask('Which one gets the game? Its number (Enter to stop): ')).trim()
    if (!answer) throw new Error('No account chosen. Nothing was changed.')
    const account = accounts[Number(answer) - 1]
    if (account) return account
  }
}

/** The names of the secrets of the Worker, or undefined when the account has no Worker of this name. */
async function findWorker(wrangler: Wrangler, worker: string): Promise<{ secrets: string[] } | undefined> {
  const { code, stdout, stderr } = await wrangler.read(['secret', 'list', '--name', worker, '--format', 'json'])
  const secrets = code === 0 ? jsonOf<{ name: string }[]>(stdout) : undefined
  if (secrets) return { secrets: secrets.map(({ name }) => name) }
  const said = `${stdout}\n${stderr}`
  if (said.includes(`Worker "${worker}" not found`) || said.includes('code: 10007')) return undefined
  // Not knowing is not knowing that there is none: a secret must not be replaced on a guess.
  throw new Error(`Cloudflare could not be asked about "${worker}", so nothing was changed:\n${said.trim()}`)
}

function readRecord(directory: string): { accountId?: string; worker?: string } | undefined {
  const file = join(directory, RECORD)
  if (!existsSync(file)) return undefined
  return JSON.parse(readFileSync(file, 'utf8')) as { accountId?: string; worker?: string }
}

async function confirmReplace(around: Surroundings, worker: string): Promise<void> {
  around.log(
    `\nThe account already has a Worker called "${worker}", and this folder has not deployed it.\n` +
      'Deploying replaces what it runs. To keep it, stop here and give your game another "name" in wrangler.jsonc.',
  )
  const answer = (await around.ask(`To replace it, type its name (Enter to stop): `)).trim()
  if (answer !== worker) throw new Error('Stopped. Nothing was changed.')
}

const yes = async (around: Surroundings, question: string) =>
  /^y(es)?$/i.test((await around.ask(`${question} [y/N] `)).trim())

interface ApiAnswer {
  success: boolean
  result?: { subdomain?: string } | null
  errors?: { code: number; message: string }[]
}

const reasonOf = ({ errors }: ApiAnswer) => errors?.map(({ code, message }) => `${message} (${code})`).join(', ') ?? 'no reason'

/**
 * The workers.dev subdomain of the account. wrangler has no command that says it before the first
 * deployment, so Cloudflare's API is asked, with the sign-in wrangler holds.
 */
async function accountSubdomain(around: Surroundings, wrangler: Wrangler, accountId: string, worker: string) {
  // What this command writes is the sign-in itself: it is never printed.
  const { stdout, stderr } = await wrangler.read(['auth', 'token', '--json'])
  const auth = jsonOf<{ token?: string; key?: string; email?: string }>(stdout)
  if (!auth?.token && !auth?.key) throw new Error(`wrangler did not give the sign-in it uses:\n${stderr}`)
  const headers: Record<string, string> = auth.token
    ? { Authorization: `Bearer ${auth.token}` }
    : { 'X-Auth-Email': auth.email ?? '', 'X-Auth-Key': auth.key! }

  const api = async (init: RequestInit = {}): Promise<ApiAnswer> => {
    try {
      const response = await around.fetch(`https://api.cloudflare.com/client/v4/accounts/${accountId}/workers/subdomain`, {
        ...init,
        headers: { ...headers, 'Content-Type': 'application/json' },
      })
      return (await response.json()) as ApiAnswer
    } catch (error) {
      const why = (error as Error).message
      throw new Error(`Cloudflare's API did not answer (${why}). Nothing was put online.`, { cause: error })
    }
  }

  const now = await api()
  if (now.result?.subdomain) return now.result.subdomain
  // 10007: the account has none yet.
  if (!now.success && !now.errors?.some(({ code }) => code === 10007)) {
    throw new Error(`Cloudflare did not say what your workers.dev address is: ${reasonOf(now)}`)
  }

  around.log(
    '\nYour account has no workers.dev subdomain yet. It is part of the address of every Worker of the account:\n' +
      `  https://${worker}.<subdomain>.workers.dev\n` +
      'Choose one that you are happy for players to see.',
  )
  for (;;) {
    const name = (await around.ask('Subdomain (Enter to stop): ')).trim().toLowerCase()
    if (!name) throw new Error('No subdomain chosen. Nothing was put online.')
    if (!/^[a-z0-9]([a-z0-9-]{0,61}[a-z0-9])?$/.test(name)) {
      around.log('Use letters a-z, digits and "-", not starting or ending with "-".')
      continue
    }
    const address = `https://${worker}.${name}.workers.dev`
    if (!(await yes(around, `Your game will be at ${address}. Take "${name}" as the subdomain of your account?`))) continue
    const made = await api({ method: 'PUT', body: JSON.stringify({ subdomain: name }) })
    if (made.result?.subdomain) return made.result.subdomain
    around.log(`Cloudflare did not take it: ${reasonOf(made)}`)
  }
}

/** Deploys, with a new SESSION_SECRET if the Worker has none. One it has is never replaced. */
async function publish(wrangler: Wrangler, needsSecret: boolean): Promise<void> {
  if (!needsSecret) return wrangler.show(['deploy'])
  // Made here, sent with the upload, and removed. It is never in the folder of the game, so git
  // cannot take it, and never printed.
  const folder = mkdtempSync(join(tmpdir(), 'hydraone-deploy-'))
  // Ctrl+C reaches wrangler as well. This process stays long enough to remove the file.
  const stay = () => {}
  const signals = ['SIGINT', 'SIGTERM', 'SIGHUP'] as const
  for (const signal of signals) process.on(signal, stay)
  try {
    const file = join(folder, 'secrets.json')
    writeFileSync(file, JSON.stringify({ SESSION_SECRET: randomBytes(32).toString('base64url') }), { mode: 0o600 })
    await wrangler.show(['deploy', '--secrets-file', file])
  } finally {
    rmSync(folder, { recursive: true, force: true })
    for (const signal of signals) process.off(signal, stay)
  }
}

/** Nothing once /healthz has answered 200 several times in a row, or else what it last answered. */
async function waitForGame(around: Surroundings, origin: string, payments: 'on' | 'off'): Promise<string | undefined> {
  const until = Date.now() + around.health.forMs
  let inARow = 0
  let last = 'none'
  do {
    try {
      const response = await around.fetch(`${origin}/healthz`, {
        headers: { 'User-Agent': 'hydraone-deploy' },
        signal: AbortSignal.timeout(10_000),
      })
      const body = await response.text()
      // "payments" shows that the answer is the game's, with the setting just deployed.
      if (response.status === 200 && jsonOf<{ payments?: string }>(body)?.payments === payments) {
        if (++inARow === ANSWERS_IN_A_ROW) return undefined
      } else {
        inARow = 0
        last = `${response.status} ${body.slice(0, 200)}`
      }
    } catch (error) {
      inARow = 0
      const { cause, message } = error as Error & { cause?: { code?: string } }
      last = cause?.code ?? message
    }
    await new Promise((done) => setTimeout(done, around.health.everyMs))
  } while (Date.now() < until)
  return last
}
