import { CardanoWASM } from '@hydra-sdk/cardano-wasm'
import { describe, expect, it } from 'vitest'

import { loadConfig, loadWorkerConfig } from '../../templates/payment/server/config.ts'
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
