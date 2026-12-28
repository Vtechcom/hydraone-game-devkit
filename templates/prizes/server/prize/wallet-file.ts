// The prize wallet on Node.js: its key is made on the first start and stays in the data directory.
// Kept apart from wallet.ts, so that the Worker of Cloudflare takes no file system with it.
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'

import { CardanoWASM } from '@hydra-sdk/cardano-wasm'

import { ConfigError } from '../config.ts'
import { isPrivateKey, prizeWalletOf, type PrizeWallet } from './wallet.ts'

export const KEY_FILE = 'prize-wallet.key'

export function loadPrizeWallet(dataDir: string): PrizeWallet {
  mkdirSync(dataDir, { recursive: true })
  const path = join(dataDir, KEY_FILE)
  if (!existsSync(path)) {
    const fresh = CardanoWASM.PrivateKey.generate_ed25519()
    // 'wx' never overwrites a key, which may hold money.
    writeFileSync(path, Buffer.from(fresh.as_bytes()).toString('hex'), { mode: 0o600, flag: 'wx' })
  }
  const key = readFileSync(path, 'utf8').trim()
  if (!isPrivateKey(key)) throw new ConfigError(`The key file ${path} does not hold 64 hex characters.`)
  return prizeWalletOf(key)
}
