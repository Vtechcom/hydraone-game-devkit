// The steps of "npm run deploy": sign in, choose the account, show the address, ask, deploy, wait
// until the game answers. Each one says what it is about to do, and nothing goes online unasked.
import { spawn, type StdioOptions } from 'node:child_process'
import { randomBytes } from 'node:crypto'
import { existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { stripVTControlCharacters } from 'node:util'

import { deployExtras } from './deploy-extras.ts'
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
/** The rule of workers.dev for the name of a Worker, and for that of an account. */
const NAME = /^[a-z0-9]([a-z0-9-]{0,61}[a-z0-9])?$/i
/** An answer to a yes/no question, typed where a name is asked for. It is never taken as one. */
const YES_OR_NO = /^(y|yes|ok|n|no)$/
const NAME_RULE = 'Use letters a-z, digits and "-", not starting or ending with "-".'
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
  let worker = config.name ?? ''
  if (!NAME.test(worker)) {
    throw new Error('Set "name" in wrangler.jsonc: up to 63 letters, digits and "-", not starting or ending with "-".')
  }

  log(`Getting Cloudflare's tool, ${WRANGLER}. The first time, this downloads it and takes a minute.`)
  await wrangler.show(['--version'])
  const accounts = await signIn(around, wrangler)
  const account = await chooseAccount(around, accounts, config.account_id)
  wrangler.account = account.id

  const find = (name: string) => {
    log(`Looking for a Worker called "${name}" in ${account.name}.`)
    return findWorker(wrangler, name)
  }
  let online = await find(worker)
  const record = readRecord(directory)
  const deployed = record?.accountId === account.id ? record.worker : undefined
  // "name" was changed by hand since this folder deployed, and the Worker of the old name is still there.
  const left = deployed && deployed !== worker && (await find(deployed)) ? deployed : undefined
  // No Worker of ours is online: the game has no players yet, and its name can still change.
  const first = !left && !(online && deployed === worker)

  const address = chooseAddress(config)
  const workersDev = address.kind === 'workers.dev' ? await askSubdomain(around, wrangler, account.id) : undefined
  if (workersDev && (first || !workersDev.current)) showAddressParts(around, worker, workersDev.current)
  if (workersDev && first) {
    const chosen = await askGameName(around, worker)
    if (chosen !== worker) online = await find((worker = chosen))
  }
  const ours = deployed === worker
  if (online && !ours) await confirmReplace(around, worker)

  const subdomain =
    workersDev && (workersDev.current ?? (await registerSubdomain(around, workersDev.register, worker, directory)))
  const origin = address.kind === 'own' ? address.origin : `https://${worker}.${subdomain}.workers.dev`
  const parts = subdomain && `"${worker}" is this game, "${subdomain}" your account, the same for all your games.`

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
    worker,
  )
  if (problem) throw new Error(`Not deployed. ${problem}`)
  const extras = deployExtras(directory, { ...config.vars, PAYMENTS: payments })
  if (extras.problem) throw new Error(`Not deployed. ${extras.problem}`)
  // With sales on and a deposit service named, it has to answer before the game points players at it.
  const batcher = payments === 'off' ? '' : textOf(config.vars?.['BATCHER_URL']).replace(/\/+$/, '')
  const served = batcher ? await askBatcher(around, batcher) : undefined

  log('\nReady to put the game online:')
  log(`  Account:  ${account.name}`)
  log(`  Worker:   ${worker} (${online ? 'already online: its players keep their data' : 'new'})`)
  log(`  Address:  ${origin}`)
  if (parts) log(`            ${parts}`)
  log(`  Selling:  ${payments === 'off' ? 'off (demo mode: free runs every day, no Hydra head needed)' : 'ON (test ADA through your Hydra head)'}`)
  if (batcher) log(`  Deposits: through ${batcher}`)
  for (const line of extras.summary) log(`  ${line}`)
  if (subdomain) {
    log(
      `\nEveryone who has the address sees "${subdomain}", the subdomain of your account, which can hold your name or\n` +
        'e-mail address. To change it first: answer no, then Cloudflare dashboard > Workers & Pages > "Change" next to\n' +
        '"Your subdomain". That changes the address of every Worker of the account. Then run this again.',
    )
  }
  if (left) {
    log(
      `\n"name" in wrangler.jsonc is now "${worker}", and this folder deployed "${left}". Another name is another game,\n` +
        `without the players of the old one. "${left}" stays online until you delete it, with its players' data:\n` +
        `  npx ${WRANGLER} delete --name ${left}\n` +
        `To update "${left}" instead, answer no and set "name" back to it.`,
    )
  }
  if (!(await yes(around, '\nPut it online?'))) throw new Error('Stopped. Nothing was put online.')

  let text = readFileSync(file, 'utf8')
  if (config.name !== worker) text = setValue(text, ['name'], worker)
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

  if (served) await compareHeads(around, origin, served)

  log(`\nYour game is online: ${origin}`)
  log(parts ? `${parts}\n` : '')
  log('What next:')
  if (payments === 'off') {
    log('  - Open the address and press "Try it" to play. Signing in, the shop and versus play work when HydraOne opens the game.')
  }
  log('  - After a change, run "npm run deploy" again. It puts the new version online and keeps the players\' data.')
  log(`  - Keep wrangler.jsonc and ${RECORD} with the game: they remember where it is. They hold no secrets.`)
}

/** The head the deposit service at BATCHER_URL serves. Throws unless it answers and is on preprod. */
async function askBatcher(around: Surroundings, url: string): Promise<string> {
  around.log(`Asking the deposit service at ${url}.`)
  let info: { network?: unknown; headId?: unknown } | undefined
  try {
    const response = await around.fetch(`${url}/v1/info`, { signal: AbortSignal.timeout(10_000) })
    if (response.ok) info = (await response.json()) as typeof info
  } catch {
    // Reported below.
  }
  if (typeof info?.headId !== 'string') {
    throw new Error(
      `Not deployed. ${url}/v1/info does not answer as a deposit service. Check BATCHER_URL in wrangler.jsonc,\n` +
        'or leave it empty to put the game online without Deposit and Withdraw.',
    )
  }
  if (info.network !== 'preprod') {
    throw new Error('Not deployed. The deposit service at BATCHER_URL is not on the preprod test network.')
  }
  return info.headId
}

/**
 * The deposit service has to serve the head of the game. The token of the node cannot be read back,
 * so the game itself is asked, once it is online: opening it makes it connect to the head.
 */
async function compareHeads(around: Surroundings, origin: string, served: string): Promise<void> {
  const until = Date.now() + around.health.forMs
  do {
    const id = await around
      .fetch(`${origin}/api/catalog`, { signal: AbortSignal.timeout(10_000) })
      .then(() => around.fetch(`${origin}/healthz`, { signal: AbortSignal.timeout(10_000) }))
      .then(async (response) => ((await response.json()) as { head?: { id?: unknown } }).head?.id)
      .catch(() => undefined)
    if (typeof id === 'string') {
      if (id === served) return
      throw new Error(
        `The game is online at ${origin}, but its deposit service serves another head than HYDRA_NODE_URL does.\n` +
          'Players cannot deposit or withdraw. Set BATCHER_URL to the service of this head, then run this again.',
      )
    }
    await new Promise((done) => setTimeout(done, around.health.everyMs))
  } while (Date.now() < until)
  around.log(
    '\nThe game has not reached its head yet, so the deposit service could not be compared with it.\n' +
      `Open ${origin}/healthz: "head.id" has to be the "headId" of BATCHER_URL/v1/info.`,
  )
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
 * The workers.dev subdomain of the account, if it has one, and how to register one. wrangler has no
 * command that says it before the first deployment, so Cloudflare's API is asked, with the sign-in
 * wrangler holds.
 */
async function askSubdomain(around: Surroundings, wrangler: Wrangler, accountId: string) {
  around.log('Asking Cloudflare for the workers.dev subdomain of the account.')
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
  // 10007: the account has none yet.
  if (!now.result?.subdomain && !now.success && !now.errors?.some(({ code }) => code === 10007)) {
    throw new Error(`Cloudflare did not say what your workers.dev address is: ${reasonOf(now)}`)
  }
  return {
    current: now.result?.subdomain,
    register: (name: string) => api({ method: 'PUT', body: JSON.stringify({ subdomain: name }) }),
  }
}

/** Both names of a workers.dev address, before anybody is asked for one of them. */
function showAddressParts({ log }: Surroundings, worker: string, subdomain = '________'): void {
  const before = 'https://'.length
  log(
    '\nYour game\'s address on Cloudflare has two names in it:\n\n' +
      `  https://${worker}.${subdomain}.workers.dev\n` +
      `  ${' '.repeat(before)}^ the game's name\n` +
      `  ${' '.repeat(before + worker.length + 1)}^ your account's name, the same for all your games\n`,
  )
}

/** The game's part of the address, asked while there are no players to lose. */
async function askGameName(around: Surroundings, worker: string): Promise<string> {
  for (;;) {
    const answer = await around.ask(`Name of this game in the address (Enter keeps "${worker}"): `)
    const name = answer.trim().toLowerCase()
    if (!name || /^(y|yes|ok)$/.test(name)) return worker
    if (/^(n|no)$/.test(name)) around.log(`Type the name you want, or press Enter to keep ${worker}`)
    else if (NAME.test(name)) return name
    else around.log(NAME_RULE)
  }
}

/** The account's part, for an account that has none. It is registered only after a yes of its own. */
async function registerSubdomain(
  around: Surroundings,
  register: (name: string) => Promise<ApiAnswer>,
  worker: string,
  directory: string,
): Promise<string> {
  around.log(
    '\nYour account has no name on workers.dev yet (Cloudflare calls it the subdomain). It is for you or your studio,\n' +
      'not for this game: every game you deploy gets it, and players see it. A free address always has both names.\n' +
      'The short one without the game\'s name, https://________.workers.dev, does not exist there: a domain of your\n' +
      'own gives that.',
  )
  const games = namesOfTheGame(directory)
  for (;;) {
    const answer = await around.ask('Name for your account (such as your studio), Enter to stop: ')
    const name = answer.trim().toLowerCase()
    if (!name) throw new Error('No name for the account. Nothing was put online.')
    if (YES_OR_NO.test(name)) {
      around.log('That is not a name. Type the name you want, such as your studio.')
      continue
    }
    if (!NAME.test(name)) {
      around.log(NAME_RULE)
      continue
    }
    const address = `https://${worker}.${name}.workers.dev`
    let question = `Your game will be at ${address}. Register "${name}" as your account's name?`
    if ([worker, ...games].some((game) => resembles(name, game))) {
      around.log(
        `\n"${name}" looks like the name of your game. As the name of your account, it goes into the address of every\n` +
          `game you deploy. This one would be at ${address}`,
      )
      question = `Do you mean "${name}" for your account?`
    }
    if (!(await yes(around, question))) continue
    const made = await register(name)
    if (made.result?.subdomain) return made.result.subdomain
    around.log(`Cloudflare did not take it: ${reasonOf(made)}`)
  }
}

/** What the game is called, in the places where a maker names it. A file that cannot be read adds none. */
function namesOfTheGame(directory: string): string[] {
  const read = (file: string) => {
    try {
      return readFileSync(join(directory, file), 'utf8')
    } catch {
      return ''
    }
  }
  const title = /^\s*title:\s*(['"`])(.+?)\1/m.exec(read('src/game/text.ts'))?.[2]
  const manifest = jsonOf<{ slug?: string; listing?: { name?: Record<string, string> } }>(read('hydraone.json'))
  return [title, manifest?.slug, ...Object.values(manifest?.listing?.name ?? {})].filter((name) => name !== undefined)
}

/** The same name, one inside the other, or a typo apart. It is only a reason to ask again. */
function resembles(typed: string, game: string): boolean {
  // Without accents, punctuation and "and": "Moon & Comet Z" is "moon-and-comet-z".
  const plain = (text: string) =>
    text
      .normalize('NFD')
      .replace(/\p{M}/gu, '')
      .toLowerCase()
      .split(/[^a-z0-9]+/)
      .filter((word) => word !== 'and')
      .join('')
  const [short = '', long = ''] = [plain(typed), plain(game)].sort((one, other) => one.length - other.length)
  if (short.length < 5) return short !== '' && short === long
  return long.includes(short) || editDistance(short, long) <= 2
}

/** How many letters have to be added, removed or changed to get from one word to the other. */
function editDistance(from: string, to: string): number {
  let row = Array.from({ length: to.length + 1 }, (_, length) => length)
  for (const [index, letter] of [...from].entries()) {
    const next = [index + 1]
    for (const [at, other] of [...to].entries()) {
      next.push(Math.min(next[at]! + 1, row[at + 1]! + 1, row[at]! + (letter === other ? 0 : 1)))
    }
    row = next
  }
  return row[to.length]!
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
