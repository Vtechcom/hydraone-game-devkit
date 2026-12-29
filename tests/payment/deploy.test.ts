// The steps of "npm run deploy" with a wrangler and a Cloudflare of the test's own: what is asked,
// what is shown before anything goes online, and what a second deployment leaves alone.
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, relative } from 'node:path'
import { fileURLToPath } from 'node:url'

import { afterAll, beforeEach, describe, expect, it } from 'vitest'

import { deploy, type Surroundings } from '../../templates/payment/server/cloudflare/deploy-flow.ts'
import { readWrangler } from '../../templates/payment/server/cloudflare/wrangler-config.ts'
import { createWallet } from './support/wallet.ts'

const template = new URL('../../templates/payment/', import.meta.url)
const config = readFileSync(new URL('wrangler.jsonc', template), 'utf8')
const fake = fileURLToPath(new URL('support/fake-wrangler.mjs', import.meta.url))

const ACCOUNTS = [
  { id: 'a'.repeat(32), name: "first@example.com's Account" },
  { id: 'b'.repeat(32), name: 'Studio' },
]
const ADDRESS = 'https://payment-game.studio.workers.dev'

const root = mkdtempSync(join(tmpdir(), 'deploy-test-'))
afterAll(() => rmSync(root, { recursive: true, force: true }))

interface State {
  loggedIn: boolean
  apiDown?: boolean
  accounts: typeof ACCOUNTS
  workers: Record<string, Record<string, string>>
  secretsFile?: { path: string; mode: number }
  calls: { command: string; account?: string; banner?: string }[]
}

let game: string
let subdomain: string | undefined
/** What /healthz answers, one after another. Then it answers as the deployed game would. */
let answers: { status: number; body: string }[]
let asked: string[]

const stateFile = () => join(game, 'state.json')
const state = () => JSON.parse(readFileSync(stateFile(), 'utf8')) as State
const change = (changes: Partial<State>) => writeFileSync(stateFile(), JSON.stringify({ ...state(), ...changes }))
const wrangler = () => readFileSync(join(game, 'wrangler.jsonc'), 'utf8')
const commands = () => state().calls.map(({ command }) => command)
const deployments = () => commands().filter((command) => command.startsWith('deploy'))

beforeEach(() => {
  game = mkdtempSync(join(root, 'game-'))
  writeFileSync(join(game, 'wrangler.jsonc'), config)
  writeFileSync(join(game, 'package.json'), '{}')
  mkdirSync(join(game, 'node_modules', 'vite'), { recursive: true })
  writeFileSync(join(game, 'node_modules', 'vite', 'package.json'), '{"name":"vite"}')
  writeFileSync(stateFile(), JSON.stringify({ loggedIn: true, accounts: [ACCOUNTS[1]], workers: {}, calls: [] }))
  subdomain = 'studio'
  answers = []
  asked = []
})

const fakeFetch = ((url: string, init: RequestInit = {}) => {
  if (url.startsWith('https://api.cloudflare.com/')) {
    asked.push(`API ${init.method ?? 'GET'}`)
    if (init.method === 'PUT') subdomain = (JSON.parse(init.body as string) as { subdomain: string }).subdomain
    const answer = subdomain
      ? { success: true, result: { subdomain } }
      : { success: false, result: null, errors: [{ code: 10007, message: 'no subdomain' }] }
    return Promise.resolve(Response.json(answer))
  }
  asked.push(url)
  const vars = readWrangler(wrangler()).vars!
  const next = answers.shift() ?? { status: 200, body: JSON.stringify({ payments: vars['PAYMENTS'] === 'off' ? 'off' : 'on' }) }
  return Promise.resolve(new Response(next.body, { status: next.status }))
}) as typeof fetch

/** Runs the deployment, answering its questions in turn. */
async function run(replies: string[] = [], changes: Partial<Surroundings> = {}, args: string[] = []) {
  const said: string[] = []
  const code = await deploy(args, {
    directory: game,
    interactive: true,
    nodeVersion: '24.0.0',
    env: { ...process.env, CLOUDFLARE_ACCOUNT_ID: undefined, FAKE_WRANGLER_STATE: stateFile() },
    wrangler: [process.execPath, fake],
    log: (message) => said.push(message),
    ask: (question) => {
      said.push(question)
      return Promise.resolve(replies.shift() ?? '')
    },
    fetch: fakeFetch,
    health: { everyMs: 0, forMs: 200 },
    ...changes,
  })
  return { code, said: said.join('\n') }
}

describe('a first deployment', () => {
  it('signs in, asks which account, shows the address, then deploys in demo mode', async () => {
    change({ loggedIn: false, accounts: ACCOUNTS })
    const { code, said } = await run(['2', '', 'y'])
    expect(code, said).toBe(0)

    expect(commands()).toContain('login')
    expect(said.indexOf(`Address:  ${ADDRESS}`)).toBeLessThan(said.indexOf('Put it online?'))
    expect(said).toContain('which can hold your name or')
    for (const call of state().calls.slice(state().calls.findIndex(({ command }) => command.startsWith('secret list')))) {
      expect(call, call.command).toMatchObject({ account: ACCOUNTS[1]!.id, banner: 'true' })
    }

    const written = readWrangler(wrangler())
    expect(written.account_id).toBe(ACCOUNTS[1]!.id)
    expect(written.vars).toMatchObject({ PUBLIC_ORIGIN: ADDRESS, PAYMENTS: 'off' })
    expect(wrangler()).toContain('// SESSION_SECRET and HYDRA_NODE_TOKEN are secrets')
    // The choice is remembered without the name of the account, which can be an e-mail address.
    expect(JSON.parse(readFileSync(join(game, 'cloudflare.json'), 'utf8'))).toEqual({
      accountId: ACCOUNTS[1]!.id,
      worker: 'payment-game',
    })
    expect(wrangler()).not.toContain('Studio\'s')

    const secret = state().workers[`${ACCOUNTS[1]!.id}/payment-game`]!['SESSION_SECRET']!
    expect(secret.length).toBeGreaterThanOrEqual(32)
    const { path, mode } = state().secretsFile!
    expect(relative(game, path).startsWith('..')).toBe(true)
    if (process.platform !== 'win32') expect(mode).toBe(0o600)
    expect(existsSync(path)).toBe(false)
    expect(said).not.toContain(secret)
    expect(said).not.toContain('token-of-the-sign-in')
    expect(wrangler()).not.toContain(secret)

    // Five good answers in a row before it says the game is online.
    expect(asked.filter((url) => url === `${ADDRESS}/healthz`)).toHaveLength(5)
    expect(said).toContain(`Your game is online: ${ADDRESS}`)
  })

  it('leaves everything as it was when the answer is not yes', async () => {
    const { code, said } = await run(['', ''])
    expect(code).toBe(1)
    expect(said).toContain('Nothing was put online.')
    expect(deployments()).toEqual([])
    expect(wrangler()).toBe(config)
    expect(existsSync(join(game, 'cloudflare.json'))).toBe(false)
  })

  it('takes a subdomain for an account without one, showing the whole address first', async () => {
    subdomain = undefined
    const { code, said } = await run(['', 'Not A Name', 'neon', 'y', 'y'])
    expect(code, said).toBe(0)
    expect(said).toContain('Your game will be at https://payment-game.neon.workers.dev.')
    expect(asked.slice(0, 2)).toEqual(['API GET', 'API PUT'])
    expect(readWrangler(wrangler()).vars!['PUBLIC_ORIGIN']).toBe('https://payment-game.neon.workers.dev')
  })

  it('lets the name of the game be changed, and writes it only when the deployment is confirmed', async () => {
    const refused = await run(['neon-street', ''])
    expect(refused.said).toContain('Address:  https://neon-street.studio.workers.dev')
    expect(wrangler()).toBe(config)

    const { code, said } = await run(['Neon_Street', 'Neon-Street', 'y'])
    expect(code, said).toBe(0)
    expect(said).toContain('Use letters a-z, digits and "-"')
    expect(readWrangler(wrangler()).name).toBe('neon-street')
    expect(Object.keys(state().workers)).toEqual([`${ACCOUNTS[1]!.id}/neon-street`])
    expect(said).toContain(
      'Your game is online: https://neon-street.studio.workers.dev\n' +
        '"neon-street" is this game, "studio" your account, the same for all your games.',
    )

    expect((await run(['y'])).said).not.toContain('Name of this game')
  })

  it('does not take an answer to a yes/no question as a name', async () => {
    subdomain = undefined
    // "No" and then "OK" for the game, "y" and "No" for the account.
    const { code, said } = await run(['No', 'OK', 'y', 'No', 'studio', 'y', 'y'])
    expect(code, said).toBe(0)
    expect(said).toContain('Type the name you want, or press Enter to keep payment-game')
    expect(said.match(/That is not a name/g)).toHaveLength(2)
    expect(readWrangler(wrangler()).vars!['PUBLIC_ORIGIN']).toBe(ADDRESS)
    expect(asked.filter((request) => request === 'API PUT')).toHaveLength(1)
  })

  it('shows both parts of the address before it asks for a name for the account', async () => {
    subdomain = undefined
    const { said } = await run(['', ''])
    const shown = said.indexOf('https://payment-game.________.workers.dev')
    expect(shown).toBeGreaterThanOrEqual(0)
    expect(shown).toBeLessThan(said.indexOf('Name of this game'))
    expect(said.indexOf('does not exist there')).toBeLessThan(said.indexOf('Name for your account'))
    expect(asked).toEqual(['API GET'])
  })

  it('asks again when the account is about to be named after the game', async () => {
    subdomain = undefined
    mkdirSync(join(game, 'src', 'game'), { recursive: true })
    writeFileSync(join(game, 'src', 'game', 'text.ts'), "export const gameText = {\n  title: 'Moon & Comet Z',\n}\n")
    // The title of the game, then its name in the address with a typo, then a name of a studio.
    const { code, said } = await run(['', 'moon-and-comet-z', 'n', 'paymnt-game', '', 'studio', 'y', 'y'])
    expect(code, said).toBe(0)
    expect(said).toContain('This one would be at https://payment-game.moon-and-comet-z.workers.dev')
    expect(said).toContain('Do you mean "paymnt-game" for your account?')
    expect(said).toContain('Register "studio" as your account\'s name?')
    expect(asked.slice(0, 2)).toEqual(['API GET', 'API PUT'])
  })

  it('puts a game with a custom domain there, not on workers.dev', async () => {
    const routes = '"routes": [{ "pattern": "game.example.com", "custom_domain": true }],'
    writeFileSync(join(game, 'wrangler.jsonc'), config.replace('"main":', `${routes}\n  "main":`))
    const { code, said } = await run(['y'])
    expect(code, said).toBe(0)
    expect(readWrangler(wrangler()).vars!['PUBLIC_ORIGIN']).toBe('https://game.example.com')
    expect(asked.every((url) => url === 'https://game.example.com/healthz')).toBe(true)
    expect(said).not.toContain('workers.dev')
  })
})

describe('a later deployment', () => {
  it('updates the game without asking about the account, and keeps its secret and token', async () => {
    change({ accounts: ACCOUNTS })
    expect((await run(['1', '', 'y'])).code).toBe(0)
    const secret = state().workers[`${ACCOUNTS[0]!.id}/payment-game`]!['SESSION_SECRET']
    // The owner writes the token of the portal, which deploying must not undo.
    writeFileSync(join(game, 'wrangler.jsonc'), wrangler().replace('"HYDRAONE_VERIFY_TOKEN": ""', '"HYDRAONE_VERIFY_TOKEN": "of-the-portal"'))
    const written = wrangler()
    expect(written).toContain('of-the-portal')

    const { code, said } = await run(['y'])
    expect(code, said).toBe(0)
    expect(said).not.toContain('Which one gets the game?')
    expect(said).toContain('already online: its players keep their data')
    expect(deployments().at(-1)).toBe('deploy')
    expect(state().workers[`${ACCOUNTS[0]!.id}/payment-game`]!['SESSION_SECRET']).toBe(secret)
    expect(wrangler()).toBe(written)
  })

  it('points out a name changed by hand before it makes a second game', async () => {
    expect((await run(['', 'y'])).code).toBe(0)
    writeFileSync(join(game, 'wrangler.jsonc'), wrangler().replace('"name": "payment-game"', '"name": "neon"'))

    const { said } = await run([''])
    expect(said).not.toContain('Name of this game')
    expect(said).toContain('"payment-game" stays online until you delete it')
    expect(said).toContain('npx wrangler@4.176.2 delete --name payment-game')
    expect(said.indexOf('delete --name')).toBeLessThan(said.indexOf('Put it online?'))
    expect(deployments()).toHaveLength(1)

    // Once the old one is deleted, the new name is a first deployment like any other.
    change({ workers: {} })
    const after = (await run(['', 'y'])).said
    expect(after).toContain('Name of this game')
    expect(after).not.toContain('delete --name')
  })

  it('never turns sales on by itself, and names what selling is missing', async () => {
    expect((await run(['', 'y'])).code).toBe(0)
    // The owner opens sales, without the settings of a head yet.
    writeFileSync(join(game, 'wrangler.jsonc'), wrangler().replace('"PAYMENTS": "off"', '"PAYMENTS": ""'))
    const before = wrangler()

    const { code, said } = await run(['y'])
    expect(code).toBe(1)
    expect(said).toContain('Missing: HYDRA_NODE_URL, HYDRA_NODE_TOKEN, STUDIO_ADDRESS.')
    expect(deployments()).toHaveLength(1)
    expect(wrangler()).toBe(before)
  })
})

describe('a deployment with a deposit service', () => {
  const info = (network: string, headId: string) => ({ status: 200, body: JSON.stringify({ network, headId }) })

  /** A game that is online as a demo, then set to sell with a deposit service. */
  async function selling(): Promise<void> {
    expect((await run(['', 'y'])).code).toBe(0)
    const account = `${ACCOUNTS[1]!.id}/payment-game`
    change({ workers: { [account]: { ...state().workers[account], HYDRA_NODE_TOKEN: 'token' } } })
    const vars = [
      ['"PAYMENTS": "off"', '"PAYMENTS": ""'],
      ['"HYDRA_NODE_URL": ""', '"HYDRA_NODE_URL": "wss://node.example.com"'],
      ['"STUDIO_ADDRESS": ""', `"STUDIO_ADDRESS": "${createWallet().address}"`],
      ['"BATCHER_URL": ""', '"BATCHER_URL": "https://batcher.example.com"'],
    ]
    writeFileSync(join(game, 'wrangler.jsonc'), vars.reduce((text, [from, to]) => text.replace(from!, to!), wrangler()))
  }

  it('deploys nothing when the service is not on preprod', async () => {
    await selling()
    answers = [info('mainnet', 'ab')]
    const { code, said } = await run(['y'])
    expect(code).toBe(1)
    expect(said).toContain('not on the preprod test network')
    expect(deployments()).toHaveLength(1)
  })

  it('says so when the service serves another head than the game', async () => {
    await selling()
    const healthy = { status: 200, body: '{"payments":"on"}' }
    answers = [info('preprod', 'ab'), ...Array.from({ length: 5 }, () => healthy), healthy, { status: 200, body: '{"head":{"id":"cd"}}' }]
    const { code, said } = await run(['y'])
    expect(code).toBe(1)
    expect(said).toContain('serves another head')
  })
})

describe('a deployment that stops', () => {
  it('does not replace a Worker this folder has not deployed, unless its name is typed', async () => {
    change({ workers: { [`${ACCOUNTS[1]!.id}/payment-game`]: {} } })
    const refused = await run(['', 'y', 'y'])
    expect(refused.code).toBe(1)
    expect(refused.said).toContain('this folder has not deployed it')
    expect(deployments()).toEqual([])
    expect(wrangler()).toBe(config)

    const taken = await run(['', 'payment-game', 'y'])
    expect(taken.code, taken.said).toBe(0)
    expect(readWrangler(wrangler()).vars!['PAYMENTS']).toBe('off')
  })

  it('deploys nothing when Cloudflare cannot say what is there', async () => {
    change({ apiDown: true })
    const { code, said } = await run(['y'])
    expect(code).toBe(1)
    expect(said).toContain('nothing was changed')
    expect(deployments()).toEqual([])
  })

  it('waits through the 404 of a first deployment', async () => {
    const good = { status: 200, body: '{"payments":"off"}' }
    answers = [{ status: 404, body: 'error code: 1042' }, good, good, { status: 404, body: 'error code: 1042' }]
    const { code, said } = await run(['', 'y'])
    expect(code, said).toBe(0)
    expect(asked.filter((url) => url.endsWith('/healthz'))).toHaveLength(9)
  })

  it('says what to look at when the game does not come up', async () => {
    answers = Array.from({ length: 1000 }, () => ({ status: 500, body: 'The game server is not set up.' }))
    const { code, said } = await run(['', 'y'])
    expect(code).toBe(1)
    expect(said).toContain('Last answer: 500 The game server is not set up.')
    expect(said).toContain('npx wrangler@4.176.2 tail')
    expect(said).not.toContain('Your game is online')
  })

  it('refuses an old Node.js before doing anything', async () => {
    const { code, said } = await run([], { nodeVersion: '22.14.0' })
    expect(code).toBe(1)
    expect(said).toContain('needs Node.js 22.19 or newer')
    expect(commands()).toEqual([])
  })
})

describe('a deployment without a terminal', () => {
  /** Nobody is there to ask: a question would be a test that fails. */
  const unattended = (...args: string[]) =>
    run([], { interactive: false, ask: (question) => Promise.reject(new Error(`asked: ${question}`)) }, args)

  it('names the option each question needs, shows the summary and stops, then deploys with --yes', async () => {
    subdomain = undefined
    change({ accounts: ACCOUNTS })
    const which = await unattended()
    expect(which.code).toBe(1)
    expect(which.said).toContain(`${ACCOUNTS[0]!.id}  f***@***'s Account`)
    expect(which.said).toContain('--account <id>')
    expect(which.said).not.toContain('first@example.com')
    const account = ['--account', ACCOUNTS[0]!.id]
    expect((await unattended(...account)).said).toContain('--account-name <name>')

    const token = 'hxn_dG9rZW4tb2YtdGhlLW5vZGU'
    mkdirSync(join(game, '.secrets'))
    writeFileSync(join(game, '.secrets', 'HYDRA_NODE_TOKEN'), token)
    const options = [...account, '--account-name', 'neon', '--game-name', 'neon-street']
    const shown = await unattended(...options)
    expect(shown.code, shown.said).toBe(0)
    expect(shown.said).toContain('Address:  https://neon-street.neon.workers.dev')
    expect(shown.said).toContain('Secrets:  SESSION_SECRET (new), HYDRA_NODE_TOKEN (from .secrets/HYDRA_NODE_TOKEN)')
    expect(shown.said).toContain(`npm run deploy -- ${options.join(' ')} --yes`)
    expect(shown.said).not.toContain('first@example.com')
    expect(asked).not.toContain('API PUT')
    expect(deployments()).toEqual([])
    expect(wrangler()).toBe(config)
    expect(existsSync(join(game, 'cloudflare.json'))).toBe(false)

    const done = await unattended(...options, '--yes')
    expect(done.code, done.said).toBe(0)
    expect(asked).toContain('API PUT')
    expect(state().workers[`${ACCOUNTS[0]!.id}/neon-street`]!['HYDRA_NODE_TOKEN']).toBe(token)
    expect(shown.said + done.said).not.toContain(token)
    expect(existsSync(state().secretsFile!.path)).toBe(false)
  })

  it('does not replace a Worker of another folder with --yes, and does not wait for a sign-in', async () => {
    change({ workers: { [`${ACCOUNTS[1]!.id}/payment-game`]: {} } })
    for (const refused of [await unattended('--yes'), await run(['payment-game'], {}, ['--yes'])]) {
      expect(refused.code).toBe(1)
      expect(refused.said).toContain('this folder has not deployed it')
    }
    expect(deployments()).toEqual([])
    expect(wrangler()).toBe(config)

    change({ loggedIn: false })
    const out = await unattended('--yes')
    expect(out.code).toBe(1)
    expect(out.said).toContain('npx wrangler@4.176.2 login')
    expect(commands()).not.toContain('login')
  })
})
