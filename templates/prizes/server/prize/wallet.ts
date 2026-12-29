// The wallet that turns are paid to and that pays the prizes and the studio's part. It is not the
// studio's wallet. On Node.js its key is kept in a file (wallet-file.ts), on Cloudflare it is the
// secret PRIZE_WALLET_KEY. It is never logged.
import { CardanoWASM } from '@hydra-sdk/cardano-wasm'

import { ConfigError } from '../config.ts'

export interface PrizeWallet {
  /** Testnet enterprise address. */
  address: string
  /** Adds this wallet's signature to a transaction, keeping its body bytes. */
  sign(unsignedCbor: string): string
}

export const isPrivateKey = (value: string) => /^[0-9a-f]{64}$/i.test(value)

/** PRIZE_WALLET_KEY of a Worker. As with every setting, a message never repeats the value. */
export function parsePrizeWalletKey(value: unknown): string {
  const key = typeof value === 'string' ? value.trim() : ''
  if (!key) throw new ConfigError('Missing environment variable PRIZE_WALLET_KEY.')
  if (!isPrivateKey(key)) throw new ConfigError('PRIZE_WALLET_KEY must be 64 hex characters (32 bytes).')
  return key
}

/** The wallet of a private key written as 64 hex characters. */
export function prizeWalletOf(keyHex: string): PrizeWallet {
  const key = CardanoWASM.PrivateKey.from_normal_bytes(Buffer.from(keyHex, 'hex'))
  const credential = CardanoWASM.Credential.from_keyhash(key.to_public().hash())
  const address = CardanoWASM.EnterpriseAddress.new(0, credential).to_address().to_bech32()

  return {
    address,
    sign(unsignedCbor) {
      const transaction = CardanoWASM.FixedTransaction.from_hex(unsignedCbor)
      transaction.add_vkey_witness(CardanoWASM.make_vkey_witness(transaction.transaction_hash(), key))
      return transaction.to_hex()
    },
  }
}
