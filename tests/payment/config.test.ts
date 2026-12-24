import { CardanoWASM } from '@hydra-sdk/cardano-wasm'
import { describe, expect, it } from 'vitest'

import { loadConfig, loadWorkerConfig } from '../../templates/payment/server/config.ts'
import { securityHeaders } from '../../templates/payment/server/headers.ts'
import { createWallet } from './support/wallet.ts'

const studio = createWallet()
const env = {
  HYDRA_NODE_URL: 'ws://127.0.0.1:4001',
  HYDRA_NODE_TOKEN: 'token',
  STUDIO_ADDRESS: studio.address,
  HOST_ORIGINS: 'https://beta.hydraone.app',
  SESSION_SECRET: 'test-only-session-secret',
}
const credential = () => CardanoWASM.Credential.from_keyhash(studio.paymentKey.to_public().hash())

describe('configuration', () => {
  it('is strict about host origins and the session secret in production', () => {
    const secret = 'f3a91c0d5e7b2a4688c1d0e9b7a65f42'
    const production = { ...env, NODE_ENV: 'production', SESSION_SECRET: secret, PUBLIC_ORIGIN: 'https://game.example.com' }
    expect(loadConfig(production).hostOrigins).toEqual(['https://beta.hydraone.app'])

    for (const origin of [
      'http://localhost:4400',
      'http://localhost.:4400',
      'https://localhost.',
      'https://127.0.0.1',
      'http://beta.hydraone.app',
      'https://*.example.com',
    ]) {
      expect(() => loadConfig({ ...production, HOST_ORIGINS: origin }), origin).toThrow('HOST_ORIGINS')
      // Local development keeps working.
      if (origin.includes('localhost')) expect(() => loadConfig({ ...env, HOST_ORIGINS: origin })).not.toThrow()
    }
    for (const weak of ['test-only-session-secret', 'a'.repeat(64), 'ab'.repeat(32)]) {
      expect(() => loadConfig({ ...production, SESSION_SECRET: weak })).toThrow('SESSION_SECRET')
    }
  })

  it('requires the address of the game in production', () => {
    const production = {
      ...env,
      NODE_ENV: 'production',
      SESSION_SECRET: 'f3a91c0d5e7b2a4688c1d0e9b7a65f42',
      PUBLIC_ORIGIN: 'https://game.example.com',
    }
    expect(loadConfig(production).publicOrigin).toBe('https://game.example.com')
    expect(loadConfig(env).publicOrigin).toBeUndefined()

    for (const origin of ['', 'http://game.example.com', 'https://localhost', 'https://game.example.com/', 'game']) {
      expect(() => loadConfig({ ...production, PUBLIC_ORIGIN: origin }), origin).toThrow('PUBLIC_ORIGIN')
    }
  })

  it('treats a Worker as production unless NODE_ENV says "development"', () => {
    const bindings = { ...env, HOST_ORIGINS: 'http://localhost:4400', GAME: {}, ASSETS: {} }
    for (const nodeEnv of [undefined, '', 'prod', 'test', 'production']) {
      expect(() => loadWorkerConfig({ ...bindings, NODE_ENV: nodeEnv }), nodeEnv).toThrow('HOST_ORIGINS')
    }
    expect(loadWorkerConfig({ ...bindings, NODE_ENV: 'development' }).clientIpHeader).toBe('CF-Connecting-IP')
  })

  it('lets a production Worker reach its node over TLS only, unless the node is on this machine', () => {
    const bindings = {
      ...env,
      SESSION_SECRET: 'f3a91c0d5e7b2a4688c1d0e9b7a65f42',
      PUBLIC_ORIGIN: 'https://game.example.com',
    }
    const worker = (HYDRA_NODE_URL: string) => () => loadWorkerConfig({ ...bindings, HYDRA_NODE_URL })
    for (const url of ['wss://node.example.com', 'ws://127.0.0.1:4001', 'ws://localhost:4001', 'ws://[::1]:4001']) {
      expect(worker(url), url).not.toThrow()
    }
    for (const url of ['ws://node.example.com:4001', 'ws://192.168.1.5:4001', 'ws://127.example.com', 'http://127.0.0.1']) {
      expect(worker(url), url).toThrow('HYDRA_NODE_URL')
    }
    // Node.js, and a Worker on this machine in development, take any node as before.
    const remote = { ...bindings, HYDRA_NODE_URL: 'ws://node.example.com:4001' }
    expect(() => loadConfig({ ...remote, NODE_ENV: 'production' })).not.toThrow()
    expect(() => loadWorkerConfig({ ...remote, NODE_ENV: 'development' })).not.toThrow()
  })

  it('runs without a head only when PAYMENTS says "off"', () => {
    const headless = { HOST_ORIGINS: env.HOST_ORIGINS, SESSION_SECRET: env.SESSION_SECRET }
    expect(loadConfig({ ...headless, PAYMENTS: 'off' })).toMatchObject({ payments: 'off' })
    for (const PAYMENTS of [undefined, '']) {
      expect(() => loadConfig({ ...headless, PAYMENTS }), PAYMENTS).toThrow('HYDRA_NODE_URL')
      expect(loadConfig({ ...env, PAYMENTS }).payments).toBe('on')
    }
    for (const PAYMENTS of ['on', 'OFF', 'false', '0', 'no']) {
      expect(() => loadConfig({ ...env, PAYMENTS }), PAYMENTS).toThrow('PAYMENTS')
    }
    // A Worker takes the same, and asks nothing of a node it does not use.
    const worker = { ...headless, PAYMENTS: 'off', SESSION_SECRET: 'f3a91c0d5e7b2a4688c1d0e9b7a65f42', PUBLIC_ORIGIN: 'https://game.example.com' }
    expect(loadWorkerConfig(worker).payments).toBe('off')
  })

  it('takes BATCHER_URL only where the game sells, and lets the page call exactly that origin', () => {
    const batcher = 'https://batcher.example.com/preprod/'
    const { batcherUrl, hostOrigins } = loadConfig({ ...env, BATCHER_URL: batcher })
    expect(batcherUrl).toBe('https://batcher.example.com/preprod')
    expect(securityHeaders(hostOrigins, batcherUrl)['Content-Security-Policy']).toBe(
      "frame-ancestors https://beta.hydraone.app; connect-src 'self' https://batcher.example.com",
    )
    expect(securityHeaders(hostOrigins)['Content-Security-Policy']).toBe('frame-ancestors https://beta.hydraone.app')

    expect(loadConfig({ ...env, BATCHER_URL: '' }).batcherUrl).toBeUndefined()
    expect(loadConfig({ ...env, BATCHER_URL: batcher, PAYMENTS: 'off' }).batcherUrl).toBeUndefined()
    expect(loadConfig({ ...env, BATCHER_URL: 'http://127.0.0.1:9' }).batcherUrl).toBe('http://127.0.0.1:9')

    const worker = { ...env, SESSION_SECRET: 'f3a91c0d5e7b2a4688c1d0e9b7a65f42', PUBLIC_ORIGIN: 'https://game.example.com', HYDRA_NODE_URL: 'wss://node.example.com' }
    for (const wrong of ['http://batcher.example.com', 'https://127.0.0.1', 'https://batcher.example.com?key=1', 'batcher']) {
      expect(() => loadWorkerConfig({ ...worker, BATCHER_URL: wrong }), wrong).toThrow('BATCHER_URL')
    }
  })

  it('takes an address that can be paid to as STUDIO_ADDRESS, and no other', () => {
    const enterprise = CardanoWASM.EnterpriseAddress.new(0, credential()).to_address().to_bech32()
    for (const address of [studio.address, enterprise]) {
      expect(loadConfig({ ...env, STUDIO_ADDRESS: address }).studioAddress).toBe(address)
    }

    const stake = CardanoWASM.RewardAddress.new(0, credential()).to_address().to_bech32()
    for (const address of [stake, createWallet(1).address, 'addr_test1notanaddress']) {
      expect(() => loadConfig({ ...env, STUDIO_ADDRESS: address })).toThrow('STUDIO_ADDRESS')
    }
  })
})
