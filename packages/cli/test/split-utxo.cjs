// Prints a signed L2 transaction that splits the first UTxO into two, to change the head's state.
// Arguments: directory of the devkit's Hexcore install, signing key file, UTxO snapshot as JSON.
'use strict';
const { readFileSync } = require('node:fs');
const { createRequire } = require('node:module');
const { join } = require('node:path');

const [installDir, keyFile, snapshot] = process.argv.slice(2);
// Borrowed from Hexcore's own dependencies.
const { CardanoWASM: C } = createRequire(join(installDir, 'package.json'))('@hydra-sdk/cardano-wasm');

const [ref, output] = Object.entries(JSON.parse(snapshot))[0];
const [hash, index] = ref.split('#');
const address = C.Address.from_bech32(output.address);
const inputs = C.TransactionInputs.new();
inputs.add(C.TransactionInput.new(C.TransactionHash.from_hex(hash), Number(index)));
const outputs = C.TransactionOutputs.new();
const part = 5_000_000n;
for (const lovelace of [part, BigInt(output.value.lovelace) - part]) {
  outputs.add(C.TransactionOutput.new(address, C.Value.new(C.BigNum.from_str(String(lovelace)))));
}
const body = C.TransactionBody.new_tx_body(inputs, outputs, C.BigNum.from_str('0'));
const transaction = C.FixedTransaction.new_from_body_bytes(body.to_bytes());
// The key file is a text envelope; its CBOR is a two-byte header followed by the key.
const key = Buffer.from(JSON.parse(readFileSync(keyFile, 'utf8')).cborHex.slice(4), 'hex');
transaction.sign_and_add_vkey_signature(C.PrivateKey.from_normal_bytes(key));
process.stdout.write(transaction.to_hex());
