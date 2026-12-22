// Building and checking L2 payment transactions.
import { CardanoWASM } from '@hydra-sdk/cardano-wasm'
import type { Protocol } from '@hydra-sdk/core'
import { TxBuilder } from '@hydra-sdk/transaction'

import { totalOf, type Coin } from './coins.ts'

/** CIP-20 transaction message label. */
const MESSAGE_LABEL = 674

export interface Purchase {
  orderId: string
  player: string
  studio: string
  price: bigint
  coins: Coin[]
  protocol: Protocol
}

export async function buildPayment(purchase: Purchase): Promise<{ cbor: string; txId: string }> {
  const builder = new TxBuilder({ isHydra: true, params: purchase.protocol })
  // txIn spends every selected UTxO; setInputs would run its own selection over them.
  for (const coin of purchase.coins) {
    builder.txIn(coin.txHash, coin.index, [{ unit: 'lovelace', quantity: String(coin.lovelace) }], purchase.player)
  }
  builder.txOut(purchase.studio, [{ unit: 'lovelace', quantity: String(purchase.price) }])
  if (totalOf(purchase.coins) > purchase.price) builder.changeAddress(purchase.player)
  // The order id makes every order's txId different, even when inputs and price are the same.
  builder.metadataValue(MESSAGE_LABEL, { msg: [`order:${purchase.orderId}`] })

  const cbor = await builder.setFee('0').completeCbor()
  builder.dispose()
  return { cbor, txId: txIdOf(cbor) }
}

/** Hash of the transaction body. Witnesses do not change it. Throws on malformed CBOR. */
export function txIdOf(cbor: string): string {
  return CardanoWASM.FixedTransaction.from_hex(cbor).transaction_hash().to_hex()
}

/** Inputs of a transaction as `txHash#index`. */
export function inputsOf(cbor: string): string[] {
  // Freed by hand: this runs for every transaction of a replayed history, faster than the GC.
  const transaction = CardanoWASM.FixedTransaction.from_hex(cbor)
  const body = transaction.body()
  const inputs = body.inputs()
  const refs = Array.from({ length: inputs.len() }, (_, i) => {
    const input = inputs.get(i)
    const id = input.transaction_id()
    const ref = `${id.to_hex()}#${input.index()}`
    id.free()
    input.free()
    return ref
  })
  inputs.free()
  body.free()
  transaction.free()
  return refs
}

/**
 * Takes the player's key witness from `signedCbor` and adds it to the server's own copy of the
 * transaction. Nothing else the client sent reaches the head. Returns null without a valid witness.
 */
export function addPlayerWitness(unsignedCbor: string, signedCbor: string, paymentKeyHash: string): string | null {
  const witnesses = CardanoWASM.FixedTransaction.from_hex(signedCbor).witness_set().vkeys()
  const transaction = CardanoWASM.FixedTransaction.from_hex(unsignedCbor)
  const body = transaction.transaction_hash().to_bytes()

  for (let i = 0; witnesses && i < witnesses.len(); i++) {
    const witness = witnesses.get(i)
    const publicKey = witness.vkey().public_key()
    if (publicKey.hash().to_hex() !== paymentKeyHash || !publicKey.verify(body, witness.signature())) continue
    transaction.add_vkey_witness(witness)
    return transaction.to_hex()
  }
  return null
}
