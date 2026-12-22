import { CardanoWASM } from '@hydra-sdk/cardano-wasm'
import { describe, expect, it } from 'vitest'

import { loadConfig } from '../../templates/payment/server/config.ts'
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
