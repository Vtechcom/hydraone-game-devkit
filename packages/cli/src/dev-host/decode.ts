/*
 * `decodeValue`, `decodeUtxo` and `toAssets` are adapted from
 * apps/playground/host/app/utils/cip30.ts in https://github.com/Vtechcom/hydraone-sdk
 * Copyright HydraOne Team (Vtechcom). Licensed under the Apache License, Version 2.0.
 * Changes: they run in the CLI process, so the page does not have to load the WASM build.
 */
import { CardanoWASM } from '@hydra-sdk/cardano-wasm';
import type { Utxo } from '@hydraone-sdk/core';
import { assertShallowCbor } from './cbor.js';
import type { Asset, TxSummary } from './page/protocol.js';

type MultiAssetJson = Record<string, Record<string, string>> | null | undefined;
type ValueJson = { coin: string; multiasset?: MultiAssetJson };

/** `{ coin, multiasset }` as CSL serializes a `Value` to `{ unit, quantity }` assets, lovelace first. */
function toAssets({ coin, multiasset }: ValueJson): Asset[] {
  const assets: Asset[] = [{ unit: 'lovelace', quantity: coin }];
  for (const [policy, tokens] of Object.entries(multiasset ?? {})) {
    for (const [name, quantity] of Object.entries(tokens)) {
      assets.push({ unit: policy + name, quantity });
    }
  }
  return assets;
}

// to_json keeps the multiasset map; to_js_value returns it as an (empty-looking) JS Map.
const valueAssets = (value: InstanceType<typeof CardanoWASM.Value>) =>
  toAssets(JSON.parse(value.to_json()) as ValueJson);

/** CIP-30 `getBalance` CBOR (`coin` or `[coin, multiasset]`) to assets. */
export function decodeValue(cbor: string): Asset[] {
  assertShallowCbor(cbor);
  return valueAssets(CardanoWASM.Value.from_hex(cbor));
}

/** CIP-30 `TransactionUnspentOutput` CBOR to the decoded shape the bridge sends. */
export function decodeUtxo(cbor: string): Utxo {
  assertShallowCbor(cbor);
  const utxo = CardanoWASM.TransactionUnspentOutput.from_hex(cbor);
  const input = utxo.input();
  const output = utxo.output();
  return {
    input: { txHash: input.transaction_id().to_hex(), outputIndex: input.index() },
    output: { address: output.address().to_bech32(), amount: valueAssets(output.amount()) },
  };
}

/** Body fields a confirmation that only lists outputs and fee would hide. */
const EXTRA_FIELDS = [
  'certs',
  'withdrawals',
  'update',
  'mint',
  'collateral',
  'collateral_return',
  'total_collateral',
  'voting_procedures',
  'voting_proposals',
  'donation',
];

/** Decodes a transaction for the confirmation. Throws for mainnet outputs: the devkit is preprod only. */
export function describeTx(txCborHex: string, ownAddress: string): TxSummary {
  assertShallowCbor(txCborHex);
  // FixedTransaction reads the body bytes as they are, the same bytes the wallet signs.
  const body = JSON.parse(CardanoWASM.FixedTransaction.from_hex(txCborHex).body().to_json()) as {
    outputs: { address: string; amount: ValueJson }[];
    fee: string;
  } & Record<string, unknown>;

  const outputs = body.outputs.map((output) => {
    if (CardanoWASM.Address.from_bech32(output.address).network_id() !== 0) {
      throw new Error('This transaction pays a mainnet address. The devkit only supports preprod.');
    }
    return {
      address: output.address,
      own: output.address === ownAddress,
      assets: toAssets(output.amount),
    };
  });
  const extras = EXTRA_FIELDS.filter((field) => body[field] !== null && body[field] !== undefined);
  return { outputs, fee: body.fee, extras };
}
