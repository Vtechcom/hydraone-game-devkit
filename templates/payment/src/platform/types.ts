// The JSON of the game server API.

export interface Product {
  id: string;
  kind: 'turns' | 'coins';
  amount: number;
  priceLovelace: string;
}

export interface ShopItem {
  id: string;
  kind: 'upgrade' | 'skin';
  priceCoins: number;
}

export interface Catalog {
  products: Product[];
  shop: ShopItem[];
  maxCoinsPerRun: number;
  pvpWinnerCoins: number;
  /** Of a game whose winners are paid in ADA, while it sells. */
  prizes?: { perDriverLovelace: string; wallet: string } | null;
  hostOrigins: string[];
  /** False where the server has no versus play. */
  versus: boolean;
  /** `off`: nothing is on sale yet, and players get free runs every day. */
  payments: 'on' | 'off';
  /** Where ADA is moved into the head and out of it. Absent: the game offers neither. */
  batcherUrl?: string;
  /** The slug of the game, named to the deposit service. Present with `batcherUrl`. */
  game?: string;
}

export type OrderStatus = 'created' | 'submitted' | 'confirmed' | 'expired' | 'rejected';

export interface Order {
  orderId: string;
  status: OrderStatus;
  txId: string;
  productId: string;
  kind: 'turns' | 'coins';
  amount: number;
  priceLovelace: string;
  expiresAt: string;
}

export type NewOrder = Order & { txCbor: string };

export interface Player {
  address: string;
  /** Null while the server cannot reach the node, or has not yet. */
  balanceLovelace: string | null;
  /** The server is still connecting to the head, so the balance is on its way. */
  headConnecting?: boolean;
  /** Paid runs, and the free ones left today. */
  turns: number;
  /** The free runs of the day. Null where nothing is free. */
  freeTurns: { left: number; perDay: number } | null;
  coins: number;
  items: string[];
  equippedSkin: string | null;
  openOrder: Order | null;
  /** A race that was started and not finished. Starting it again uses no run. */
  openRun: { runId: string } | null;
  nodeConnected: boolean;
  /** Null while the server has not heard from the head. */
  headStatus: string | null;
  headOffline: boolean;
  /** The head of the game, told only where the catalog names a batcher. */
  headId?: string | null;
}

/** The player's UTxOs in the head: what a withdrawal may spend. */
export interface HeadCoins {
  headId: string;
  /** Null while the head is not open. */
  coins: { ref: string; lovelace: string }[] | null;
}

export interface FinishedRun {
  runId: string;
  score: number;
  coinsAwarded: number;
  /** The player's new total. */
  coins: number;
}

export type Inventory = Pick<Player, 'coins' | 'items' | 'equippedSkin'>;
