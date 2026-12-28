// A stand-in for the head, holding UTxOs that the real transactions of the server spend.
import { CardanoWASM } from '@hydra-sdk/cardano-wasm'
import { DEFAULT_PROTOCOL_PARAMETERS } from '@hydra-sdk/core'

import type { NodeEvent } from '../../templates/prizes/.game/server/payments/node.ts'
import { inputsOf } from '../../templates/prizes/.game/server/payments/tx.ts'
import { prizeWalletOf } from '../../templates/prizes/.game/server/prize/wallet.ts'

/** A testnet address, a different one for every byte. */
export const addressOf = (byte: string) => prizeWalletOf(byte.repeat(32)).address

export const txIdOf = (cbor: string) => CardanoWASM.FixedTransaction.from_hex(cbor).transaction_hash().to_hex()

/** What a transaction pays, as `[address, lovelace]`, the change included. */
export function outputsOf(cbor: string): [string, bigint][] {
  const outputs = CardanoWASM.FixedTransaction.from_hex(cbor).body().outputs()
  return Array.from({ length: outputs.len() }, (_, i) => {
    const output = outputs.get(i)
    return [output.address().to_bech32(), BigInt(output.amount().coin().to_str())]
  })
}

export function createHead() {
  const utxos = new Map<string, { address: string; lovelace: bigint }>()
  const sent: string[] = []
  let funded = 0

  const node = {
    ready: true,
    headId: 'head',
    onEvent: (event: NodeEvent): void => void event,
    snapshot: () => {
      const refs = new Set(utxos.keys())
      return Promise.resolve({ refs, txIds: new Set([...refs].map((ref) => ref.split('#')[0]!)) })
    },
    coinsOf: (address: string) =>
      Promise.resolve(
        [...utxos]
          .filter(([, output]) => output.address === address)
          .map(([ref, { lovelace }]) => ({ txHash: ref.split('#')[0]!, index: Number(ref.split('#')[1]), lovelace })),
      ),
    protocol: () => Promise.resolve(DEFAULT_PROTOCOL_PARAMETERS),
    send: (cbor: string) => void sent.push(cbor),
  }

  /** Puts money at an address, as a payment to it does. */
  function fund(address: string, lovelace: bigint): void {
    utxos.set(`${(++funded).toString(16).padStart(64, '0')}#0`, { address, lovelace })
  }

  /** Applies a transaction the server sent and says so, as the head does. */
  function confirm(cbor: string): void {
    const txId = txIdOf(cbor)
    for (const ref of inputsOf(cbor)) if (!utxos.delete(ref)) throw new Error(`${ref} is not in the head.`)
    outputsOf(cbor).forEach(([address, lovelace], i) => utxos.set(`${txId}#${i}`, { address, lovelace }))
    node.onEvent({ type: 'confirmed', transactions: [{ txId, cborHex: cbor }] })
  }

  const balanceOf = (address: string) =>
    [...utxos.values()].filter((o) => o.address === address).reduce((sum, o) => sum + o.lovelace, 0n)

  /** Another head in place of this one, holding nothing of it. */
  function replace(): void {
    utxos.clear()
    node.headId = 'another head'
  }

  return { node, sent, fund, confirm, balanceOf, replace }
}
