// The parts of "npm run deploy" that talk to nobody: editing wrangler.jsonc, choosing the address,
// and refusing settings the server could not start with.
import { readFileSync } from 'node:fs'

import { describe, expect, it } from 'vitest'

import {
  chooseAddress,
  readWrangler,
  setValue,
  settingsProblem,
} from '../../templates/payment/server/cloudflare/wrangler-config.ts'

const template = readFileSync(new URL('../../templates/payment/wrangler.jsonc', import.meta.url), 'utf8')

describe('editing wrangler.jsonc', () => {
  it('changes only the value, and adds what is missing, keeping every comment', () => {
    let text = setValue(template, ['vars', 'PAYMENTS'], 'off')
    text = setValue(text, ['vars', 'PUBLIC_ORIGIN'], 'https://neon.studio.workers.dev')
    expect(text).toBe(
      template
        .replace('"PAYMENTS": ""', '"PAYMENTS": "off"')
        .replace('"PUBLIC_ORIGIN": ""', '"PUBLIC_ORIGIN": "https://neon.studio.workers.dev"'),
    )

    const added = setValue(text, ['account_id'], 'abc123')
    expect(added.replace('\n  "account_id": "abc123",', '')).toBe(text)
    expect(readWrangler(added).account_id).toBe('abc123')
  })

  it('writes into a file without vars, keeping its line endings', () => {
    const text = '{\r\n  "name": "a" // the Worker\r\n}\r\n'
    const added = setValue(text, ['vars', 'PAYMENTS'], 'off')
    expect(readWrangler(added).vars).toEqual({ PAYMENTS: 'off' })
    expect(added).toContain('"name": "a" // the Worker\r\n}')
    expect(added.replace(/\r\n/g, '')).not.toContain('\n')
    expect(readWrangler(setValue('{ "vars": {} }', ['vars', 'PAYMENTS'], 'off')).vars).toEqual({ PAYMENTS: 'off' })
  })
})

describe('the address of the game', () => {
  const domain = { pattern: 'game.example.com', custom_domain: true }

  it('is a custom domain of wrangler.jsonc before workers.dev', () => {
    const vars = { PUBLIC_ORIGIN: 'https://neon.studio.workers.dev' }
    expect(chooseAddress({ routes: [domain], vars })).toEqual({ kind: 'own', origin: 'https://game.example.com' })
    const second = { pattern: 'play.example.com', custom_domain: true }
    expect(chooseAddress({ routes: [domain, second], vars: { PUBLIC_ORIGIN: 'https://play.example.com' } })).toEqual({
      kind: 'own',
      origin: 'https://play.example.com',
    })
  })

  it('is what PUBLIC_ORIGIN says, unless that is a workers.dev address, which is asked for again', () => {
    expect(chooseAddress({ vars: { PUBLIC_ORIGIN: 'https://game.example.com' } })).toEqual({
      kind: 'own',
      origin: 'https://game.example.com',
    })
    for (const PUBLIC_ORIGIN of ['', 'https://old.studio.workers.dev']) {
      expect(chooseAddress({ vars: { PUBLIC_ORIGIN } })).toEqual({ kind: 'workers.dev' })
    }
  })

  it('is not guessed for a Worker that is not on workers.dev', () => {
    expect(() => chooseAddress({ routes: ['example.com/*'] })).toThrow('Set PUBLIC_ORIGIN')
    expect(() => chooseAddress({ workers_dev: false })).toThrow('Set PUBLIC_ORIGIN')
  })
})

describe('the settings of a deployment', () => {
  const demo = { PUBLIC_ORIGIN: 'https://neon.studio.workers.dev', HOST_ORIGINS: 'https://beta.hydraone.app', PAYMENTS: 'off' }
  const selling = { ...demo, PAYMENTS: '', HYDRA_NODE_URL: 'wss://head.example.com', STUDIO_ADDRESS: '' }

  it('need nothing of a head in demo mode', async () => {
    expect(await settingsProblem(demo, ['SESSION_SECRET'])).toBeUndefined()
  })

  it('name every setting that selling is missing', async () => {
    const problem = (await settingsProblem({ ...selling, HYDRA_NODE_URL: '' }, ['SESSION_SECRET']))!
    expect(problem).toContain('Missing: HYDRA_NODE_URL, HYDRA_NODE_TOKEN, STUDIO_ADDRESS.')
    expect(problem).toContain('hydraone secret save HYDRA_NODE_TOKEN')
    expect(await settingsProblem(selling, ['SESSION_SECRET', 'HYDRA_NODE_TOKEN'])).toContain('Missing: STUDIO_ADDRESS.')
  })

  it('are refused by the same checks as the server makes', async () => {
    const address = 'addr_test1vqg9ywrpx6e50uam03nlu0ewunh3yrscxmjayurmkp52lfskgkq5k'
    const stored = ['SESSION_SECRET', 'HYDRA_NODE_TOKEN']
    expect(await settingsProblem({ ...selling, STUDIO_ADDRESS: 'addr1qxmainnet' }, stored)).toContain('STUDIO_ADDRESS must be')
    expect(await settingsProblem({ ...selling, STUDIO_ADDRESS: address, HYDRA_NODE_URL: 'ws://head.example.com' }, stored)).toContain(
      'HYDRA_NODE_URL must be a wss://',
    )
    expect(await settingsProblem({ ...demo, HOST_ORIGINS: 'http://localhost:4400' }, stored)).toContain('HOST_ORIGINS')
    expect(await settingsProblem({ ...demo, PAYMENTS: 'on' }, stored)).toContain('Missing:')
  })

  it('refuse a secret written into the file', async () => {
    expect(await settingsProblem({ ...demo, SESSION_SECRET: 'x'.repeat(40) }, [])).toContain('must not be in "vars"')
  })
})
