/** Types of the local API between the dev host server and its page. Types only, no runtime code. */

export interface Layout {
  aspect: string;
  minWidth: number;
  mobile: boolean;
}

/** `POST /api/config` */
export interface PageConfig {
  gameUrl: string;
  layout: Layout;
  sandbox: string[];
  allow: string[];
  walletPermissions: string[];
  /** What the portal would refuse in hydraone.json. */
  warnings?: string[];
  /** Each tab signs with one of these; the first is the default. */
  testWallets: { name: string; address: string }[];
  autoApprove: boolean;
  /** True when the head is offline, so test ADA can be sent from the node. */
  canFund: boolean;
  /** True when a stand-in deposit service runs, whose controls the page then shows. */
  batcher: boolean;
}

export interface Asset {
  /** `lovelace`, or policy id followed by the asset name in hex. */
  unit: string;
  quantity: string;
}

export interface TxOutput {
  address: string;
  /** The output goes back to the signing wallet (change). */
  own: boolean;
  assets: Asset[];
}

/** `POST /api/tx/describe`: what the confirmation shows, decoded from the transaction. */
export interface TxSummary {
  outputs: TxOutput[];
  fee: string;
  /** Body fields that move value or rights in other ways, such as `withdrawals` or `mint`. */
  extras: string[];
}
