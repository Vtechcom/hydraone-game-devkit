import { CardanoWASM } from '@hydra-sdk/cardano-wasm'
import { describe, expect, it } from 'vitest'

import { isSafeCbor, MAX_CBOR_DEPTH } from '../../templates/payment/server/cbor.ts'
import { createWallet, signData, signTx } from './support/wallet.ts'

const nested = (depth: number, open = '81') => open.repeat(depth) + '00'
/** A CBOR byte string holding `hex`. */
const bytes = (hex: string) => '59' + (hex.length / 2).toString(16).padStart(4, '0') + hex
/** The same bytes as an indefinite byte string of 32-byte chunks. */
const chunked = (hex: string) => '5f' + hex.match(/.{1,64}/g)!.map(bytes).join('') + 'ff'

describe('CBOR guard', () => {
  it('accepts what wallets send', () => {
    const wallet = createWallet()
    const signed = signData(wallet, Buffer.from('Sign in to a game\nNonce: 123').toString('hex'))
    expect(isSafeCbor(signed.signature, 1024)).toBe(true)
    expect(isSafeCbor(signed.key, 1024)).toBe(true)

    const body = CardanoWASM.TransactionBody.new_tx_body(
      CardanoWASM.TransactionInputs.new(),
      CardanoWASM.TransactionOutputs.new(),
      CardanoWASM.BigNum.from_str('0'),
    )
    const unsigned = CardanoWASM.FixedTransaction.new_from_body_bytes(body.to_bytes()).to_hex()
    expect(isSafeCbor(signTx(unsigned, wallet.paymentKey), 1024)).toBe(true)
  })

  it.each([
    ['arrays', nested(15_000)],
    ['tags', nested(2_000, 'c1')],
    ['maps', nested(2_000, 'a100')],
    ['indefinite arrays', '9f'.repeat(2_000)],
    ['nesting inside a byte string', '81' + bytes(nested(2_000))],
    ['nesting inside a byte string in a byte string', bytes(bytes(nested(2_000)))],
    ['nesting that is cut off inside a byte string', bytes('81'.repeat(2_000))],
    ['embedded CBOR, tag 24', '81d818' + bytes(nested(2_000))],
    ['embedded CBOR in chunks', '81d818' + chunked(nested(2_000))],
    ['chunks inside chunks', chunked(chunked(nested(2_000)))],
    ['nesting split across byte strings', nested(MAX_CBOR_DEPTH - 1).slice(0, -2) + bytes(nested(MAX_CBOR_DEPTH))],
  ])('rejects deep %s', (_, hex) => {
    expect(isSafeCbor(hex, 64 * 1024)).toBe(false)
  })

  it('rejects an element count far beyond the data, also where a short byte string is decoded', () => {
    /** Claims 2^64-1 elements, entries or bytes. */
    for (const count of ['9bffffffffffffffff', 'bbffffffffffffffff', '5bffffffffffffffff']) {
      const short = (hex: string) => (0x40 + hex.length / 2).toString(16) + hex
      for (const hex of [
        count,
        `84${short(count)}a04100` + '40', // protected header of a COSE_Sign1
        `d284${short(count)}a0410040`,
        `81d818${short(count)}`, // tag 24
        `81d8185f${short(count)}ff`,
      ]) {
        expect(isSafeCbor(hex, 1024), hex).toBe(false)
      }
      // Elsewhere a short byte string is a hash or a key: whatever it looks like is fine.
      expect(isSafeCbor(`82a0${short(count)}`, 1024)).toBe(true)
    }
    // An empty protected header is allowed.
    expect(isSafeCbor('8440a0410040', 1024)).toBe(true)
  })

  it('rejects input that is too long, truncated or not CBOR', () => {
    for (const hex of [nested(3).repeat(2), '8200', '1c', 'ff', 'zz', '000', '']) {
      expect(isSafeCbor(hex, 1024)).toBe(false)
    }
    expect(isSafeCbor(bytes('00'.repeat(100)), 100)).toBe(false)
    expect(isSafeCbor(nested(MAX_CBOR_DEPTH), 1024)).toBe(true)
  })
})
