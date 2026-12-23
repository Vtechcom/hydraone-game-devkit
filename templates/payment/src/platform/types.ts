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
  hostOrigins: string[];
  /** False where the server has no versus play (on Cloudflare, so far). */
  versus: boolean;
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
  turns: number;
  coins: number;
  items: string[];
  equippedSkin: string | null;
  openOrder: Order | null;
  /** A race that was started and not finished. Starting it again uses no run. */
  openRun: { runId: string } | null;
  headOffline: boolean;
}

export interface Health {
  /** A server that connects on demand says when it is doing so, and when nothing needs it to. */
  node: { connected: boolean; connecting?: boolean; sleeping?: boolean };
  head: { status: string | null; offline: boolean };
}

export interface FinishedRun {
  runId: string;
  score: number;
  coinsAwarded: number;
  /** The player's new total. */
  coins: number;
}

export type Inventory = Pick<Player, 'coins' | 'items' | 'equippedSkin'>;
