/** Connection to the project's local head, stored in `.hydraone/head.json` with mode 0600. */
export interface HeadConnection {
  headId: number;
  /** WebSocket URL of the node, without credentials. HTTP routes live under the same path. */
  nodeUrl: string;
  nodeToken: string;
  /** Path to the node's Cardano signing key. Used only to fund test wallets on an offline head. */
  nodeSigningKeyPath: string;
}

/** A wallet that signs with a key held by the CLI. Return values follow CIP-30. */
export interface DevWallet {
  readonly address: string;
  /** Returns the witness set as CBOR hex. */
  signTx(txCborHex: string): Promise<string>;
  /** Signs a hex payload (CIP-8) with the key of `address`. */
  signData(payloadHex: string): Promise<{ signature: string; key: string }>;
}
