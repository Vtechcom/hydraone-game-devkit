// Direct access to the test head: funding with the node's key and sending transactions the
// game server does not know about.
import { readFileSync } from 'node:fs'

import { HydraBridge } from '@hydra-sdk/bridge'
import { CardanoWASM } from '@hydra-sdk/cardano-wasm'
import { Resolver } from '@hydra-sdk/core'
import { TxBuilder } from '@hydra-sdk/transaction'

import { head } from './env.ts'
import { signTx } from './wallet.ts'

export interface TestCoin {
  txHash: string
  index: number
  lovelace: bigint
}

export interface Sender {
  address: string
  paymentKey: CardanoWASM.PrivateKey
}

export async function connectChain() {
  const bridge = new HydraBridge({ url: `${head.url}?X-Api-Key=${head.token}` })
  await bridge.connect()
  const params = await bridge.getProtocolParameters()

  const nodeKey = JSON.parse(readFileSync(head.nodeKeyPath, 'utf8')) as { cborHex: string }
  const paymentKey = CardanoWASM.PrivateKey.from_normal_bytes(Buffer.from(nodeKey.cborHex.slice(4), 'hex'))
  const node: Sender = {
    paymentKey,
    address: CardanoWASM.EnterpriseAddress.new(0, CardanoWASM.Credential.from_keyhash(paymentKey.to_public().hash()))
      .to_address()
      .to_bech32(),
  }

  async function coinsOf(address: string): Promise<TestCoin[]> {
    const utxos = await bridge.querySnapshotUtxo()
    return Object.entries(utxos)
      .filter(([, output]) => output.address === address)
      .map(([ref, output]) => {
        const [txHash = '', index = ''] = ref.split('#')
        const value = (output as unknown as { value: { lovelace: number } }).value
        return { txHash, index: Number(index), lovelace: BigInt(value.lovelace) }
      })
  }

  const balanceOf = async (address: string) => (await coinsOf(address)).reduce((sum, c) => sum + c.lovelace, 0n)

  /** Sends a signed transaction and waits for it to be confirmed. */
  async function submit(signedCbor: string): Promise<void> {
    const txId = Resolver.resolveTxHash(signedCbor)
    const result = await bridge.submitTxSync(
      { type: 'Witnessed Tx ConwayEra', cborHex: signedCbor, txId, description: '' },
      { timeout: 15_000 },
    )
    if (!result.isConfirmed) throw new Error(`Transaction ${txId} was not confirmed.`)
  }

  /** Unsigned transaction spending `inputs` of `from`; what the outputs do not use goes back to `from`. */
  async function build(from: Sender, inputs: TestCoin[], outputs: [string, bigint][]): Promise<string> {
    const builder = new TxBuilder({ isHydra: true, params })
    for (const c of inputs) {
      builder.txIn(c.txHash, c.index, [{ unit: 'lovelace', quantity: String(c.lovelace) }], from.address)
    }
    for (const [address, lovelace] of outputs) {
      builder.txOut(address, [{ unit: 'lovelace', quantity: String(lovelace) }])
    }
    const change = inputs.reduce((s, c) => s + c.lovelace, 0n) - outputs.reduce((s, [, l]) => s + l, 0n)
    if (change > 0n) builder.changeAddress(from.address)
    return builder.setFee('0').completeCbor()
  }

  async function send(from: Sender, inputs: TestCoin[], outputs: [string, bigint][]): Promise<void> {
    await submit(signTx(await build(from, inputs, outputs), from.paymentKey))
  }

  /** Gives `address` one UTxO per amount, paid by the node's address. */
  async function fund(address: string, ...amounts: bigint[]): Promise<void> {
    const largest = (await coinsOf(node.address)).sort((a, b) => Number(b.lovelace - a.lovelace)).slice(0, 5)
    await send(node, largest, amounts.map((amount) => [address, amount]))
  }

  return { coinsOf, balanceOf, build, submit, send, fund, close: () => bridge.disconnect() }
}

export type Chain = Awaited<ReturnType<typeof connectChain>>
