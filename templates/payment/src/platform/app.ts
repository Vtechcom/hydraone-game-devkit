// The controller: keeps the state, talks to the server and the wallet, and
// hands the screen to views.ts after every change.
import { gameText, playRun, type RunOutcome } from '../game/index.ts';
import { createVersusController, type VersusActions, type VersusState } from '../match/controller.ts';
import { text } from '../text.ts';
import { ApiError, createApi } from './api.ts';
import { createBatcher } from './money/batcher.ts';
import { createMoney, type Money, type MoneyState } from './money/controller.ts';
import { buy, isBusy, pay, type Offer, type Purchase, type PurchaseContext } from './purchase.ts';
import type { Catalog, FinishedRun, NewOrder, Player } from './types.ts';
import { connectWallet, outsideHydraOne, walletProblem, type Wallet, type WalletProblem } from './wallet.ts';
import { createMoneyDialog, type MoneyDialog, type MoneyMode } from './ui/money.ts';
import { view, what } from './ui/views.ts';

export type Tab = 'race' | 'versus' | 'packs' | 'shop' | 'garage';
export type Problem = WalletProblem | 'serverDown' | 'signedOut' | 'dailyLimit' | 'wrongKey';

export type Screen =
  /** `forWallet`: HydraOne has answered and has no wallet yet. */
  | { name: 'loading'; forWallet?: boolean }
  | { name: 'gate'; problem: Problem }
  | { name: 'lobby' }
  | { name: 'run' }
  | { name: 'match' }
  /** How a race ended that was tried outside HydraOne. */
  | { name: 'tried'; outcome: RunOutcome }
  | {
      name: 'result';
      runId: string;
      outcome: RunOutcome;
      saved: FinishedRun | null;
      save: 'saving' | 'saved' | 'failed';
      /** Why it failed, when the player should know more than that. */
      reason?: string;
    };

export interface State {
  screen: Screen;
  tab: Tab;
  catalog: Catalog | null;
  player: Player | null;
  purchase: Purchase | null;
  notice: { tone: 'info' | 'error'; message: string } | null;
  /** A race is being started or a shop request is on its way. */
  working: boolean;
  versus: VersusState;
  /** Deposits and withdrawals. Null where the server names no batcher. */
  money: MoneyState | null;
}

export interface Actions {
  signIn(): void;
  /** A race outside HydraOne: nothing of it is sent or kept. */
  tryRace(): void;
  leaveTrial(): void;
  openTab(tab: Tab): void;
  buy(offer: Offer): void;
  pay(order: NewOrder): void;
  closePurchase(): void;
  race(): void;
  saveResult(): void;
  toLobby(): void;
  buyItem(itemId: string): void;
  equip(itemId: string): void;
  openMoney(mode: MoneyMode): void;
  takeBack(txId: string): void;
  dismissMoney(): void;
  versus: VersusActions;
}

/** How often the account is read again. Every read is a request the host of the game counts. */
const IDLE_REFRESH_MS = 20_000;
/** While an order is waiting for the head. */
const ORDER_REFRESH_MS = 5000;

const isDailyLimit = (error: unknown) => error instanceof ApiError && error.code === 'DAILY_LIMIT';

export function startApp(screenRoot: HTMLElement, stage: HTMLElement): void {
  let versusStep = 'idle';
  const versus = createVersusController({
    stage,
    token: () => api.token(),
    changed() {
      render();
      // A new step of versus play starts at its top, not where the last one was scrolled to.
      const main = screenRoot.querySelector('main');
      if (main && versus.state.phase.name !== versusStep) main.scrollTop = 0;
      versusStep = versus.state.phase.name;
    },
    raceStarted() {
      run?.abort();
      state.screen = { name: 'match' };
      render();
    },
    raceEnded() {
      state.screen = { name: 'lobby' };
      state.tab = 'versus';
      render();
      void refresh();
    },
    paid: () => void refresh(),
    signedOut: () => endSession(),
  });
  const state: State = {
    screen: { name: 'loading' },
    tab: 'race',
    catalog: null,
    player: null,
    purchase: null,
    notice: null,
    working: false,
    versus: versus.state,
    money: null,
  };
  let money: Money | null = null;
  let moneyDialog: MoneyDialog | null = null;
  let moneyShown = '';
  let wallet: Wallet | null = null;
  /** Bumped whenever the session ends, so that late answers are dropped. */
  let session = 0;
  let run: AbortController | null = null;
  /** The wait for the wallet of the sign-in that is under way. */
  let waiting: AbortController | null = null;
  /** When the account was last asked for. */
  let refreshedAt = 0;

  const api = createApi(() => endSession());

  const actions: Actions = {
    signIn: () => void signIn(),
    tryRace: () => void tryRace(),
    leaveTrial() {
      state.screen = { name: 'gate', problem: 'notInHost' };
      render();
    },
    openTab(tab) {
      // A room is not left waiting behind another tab: its race would start unseen.
      if (tab !== 'versus' && state.versus.phase.name === 'room') versus.actions.leave();
      state.tab = tab;
      state.notice = null;
      render();
      void refresh();
    },
    buy(offer) {
      const context = purchaseContext();
      if (context && !isBusy(state.purchase)) void buy(context, offer);
    },
    pay(order) {
      const context = purchaseContext();
      if (context && !isBusy(state.purchase)) void pay(context, order);
    },
    closePurchase() {
      state.purchase = null;
      render();
    },
    race: () => void race(),
    saveResult: () => void saveResult(),
    toLobby() {
      state.screen = { name: 'lobby' };
      render();
      void refresh();
    },
    buyItem: (itemId) => void shop(() => api.buyItem(itemId)),
    equip: (itemId) => void shop(() => api.equip(itemId)),
    openMoney(mode) {
      if (!money) return;
      moneyDialog ??= createMoneyDialog({
        deposit: (amount, fee) => void money?.deposit(amount, fee),
        withdraw: (amount) => void money?.withdraw(amount),
        takeBack: (txId) => void money?.takeBack(txId),
        // The button that opened it has been drawn again since: its successor gets the focus back.
        closed: () => screenRoot.querySelector<HTMLElement>('[data-money]')?.focus(),
      });
      updateMoneyDialog();
      moneyDialog.open(mode);
      void money.refresh();
    },
    takeBack(txId) {
      actions.openMoney('deposit');
      void money?.takeBack(txId);
    },
    dismissMoney: () => money?.clearNotice(),
    versus: versus.actions,
  };

  function updateMoneyDialog(): void {
    if (!money || !state.player) return;
    const { headId = null, balanceLovelace } = state.player;
    moneyDialog?.update({
      state: money.state,
      headId,
      balance: balanceLovelace === null ? null : BigInt(balanceLovelace),
    });
  }

  /**
   * What the screen itself shows of deposits and withdrawals. The dialog takes every change in
   * place; the screen is only drawn again for these, so that the keyboard keeps its place while
   * the batcher's estimates move.
   */
  function moneyOnScreen({ transfers, takingBack, work, notice, info }: MoneyState): string {
    const waits = info && [info.depositWaitSeconds, info.withdrawalWaitSeconds].map(text.money.time);
    const moves = transfers.map(({ txId, status }) => [txId, status]);
    return JSON.stringify([moves, [...takingBack.keys()], work !== null, notice, waits]);
  }

  function startMoney(batcherUrl: string, connected: Wallet): void {
    const current = session;
    money = createMoney({
      batcher: createBatcher(batcherUrl, state.catalog?.game ?? ''),
      wallet: connected,
      headId: () => state.player?.headId ?? null,
      async coins() {
        const { headId, coins } = await api.coins();
        return { headId, coins: coins && coins.map(({ ref, lovelace }) => ({ ref, lovelace: BigInt(lovelace) })) };
      },
      changed() {
        if (current !== session || !money) return;
        const next = moneyOnScreen(money.state);
        if (next === moneyShown) return updateMoneyDialog();
        moneyShown = next;
        render();
      },
      balanceChanged() {
        if (current === session) void refresh();
      },
    });
    state.money = money.state;
    void money.refresh();
  }

  function stopMoney(): void {
    money?.stop();
    money = null;
    moneyShown = '';
    state.money = null;
    moneyDialog?.close();
  }

  function render(): void {
    stage.hidden = state.screen.name !== 'run' && state.screen.name !== 'match';
    screenRoot.hidden = !stage.hidden;
    if (stage.hidden) stage.replaceChildren();
    // A race takes the whole screen, also from a dialog that was open when it started.
    else moneyDialog?.close();
    updateMoneyDialog();
    const nodes = view(state, actions);
    const scrolled = screenRoot.querySelector('main')?.scrollTop ?? 0;
    screenRoot.replaceChildren(...nodes);
    const main = screenRoot.querySelector('main');
    if (main) main.scrollTop = scrolled;
    countDown();
  }

  /** Fills in the time left of an open order, without redrawing the screen. */
  function countDown(): void {
    for (const element of screenRoot.querySelectorAll<HTMLElement>('[data-starts]')) {
      const left = Math.max(1, Math.ceil((Number(element.dataset['starts']) - Date.now()) / 1000));
      element.textContent = text.versus.startsIn(left);
    }
    for (const element of screenRoot.querySelectorAll<HTMLElement>('[data-expires]')) {
      const left = Math.max(0, Math.ceil((Date.parse(element.dataset['expires']!) - Date.now()) / 1000));
      element.textContent = text.openOrder.timeLeft(`${Math.floor(left / 60)}:${String(left % 60).padStart(2, '0')}`);
      if (left === 0) {
        delete element.dataset['expires'];
        void refresh();
      }
    }
  }

  function endSession(problem: Problem = 'signedOut'): void {
    session++;
    run?.abort();
    versus.disconnect();
    stopMoney();
    api.signOut();
    state.screen = { name: 'gate', problem };
    state.player = null;
    state.purchase = null;
    state.notice = null;
    state.working = false;
    render();
  }

  function walletChanged(): void {
    wallet?.destroy();
    wallet = null;
    endSession();
  }

  async function signIn(): Promise<void> {
    // Outside HydraOne there is no wallet to sign in with, so the server is not asked for anything.
    if (outsideHydraOne()) {
      state.screen = { name: 'gate', problem: 'notInHost' };
      return render();
    }
    const current = ++session;
    // "Try again" while the last sign-in still waits: that one stops.
    waiting?.abort();
    const wait = (waiting = new AbortController());
    const show = (screen: Screen) => {
      if (current !== session) return;
      state.screen = screen;
      render();
    };
    show({ name: 'loading' });
    let problem: Problem = 'serverDown';
    try {
      state.catalog = await api.catalog();
      if (current !== session) return;
      problem = 'signFailed';
      wallet ??= await connectWallet(state.catalog.hostOrigins, walletChanged, {
        signal: wait.signal,
        waiting: () => show({ name: 'loading', forWallet: true }),
        // The wait goes on behind this screen: a wallet that appears signs the player in.
        late: () => show({ name: 'gate', problem: 'noWallet' }),
      });
      show({ name: 'loading' });
      await api.signIn(wallet.address, wallet.signData);
      refreshedAt = Date.now();
      const player = await api.me();
      if (current !== session) return;
      state.player = player;
      state.screen = { name: 'lobby' };
      if (state.catalog.batcherUrl) startMoney(state.catalog.batcherUrl, wallet);
      render();
      // Also finds a race that was still running when the page was reloaded.
      if (state.catalog.versus) versus.connect();
    } catch (error) {
      if (current !== session) return;
      if (isDailyLimit(error)) problem = 'dailyLimit';
      else if (error instanceof ApiError && error.code === 'WRONG_SIGNING_KEY') problem = 'wrongKey';
      else if (problem !== 'serverDown') {
        problem = error instanceof ApiError && error.code === 'NETWORK' ? 'serverDown' : walletProblem(error);
      }
      wallet?.destroy();
      wallet = null;
      endSession(problem);
    }
  }

  /** Reads the account again. Renders only when something changed, so focus is kept otherwise. */
  async function refresh(): Promise<void> {
    const current = session;
    const before = state.player;
    if (!before || ['run', 'match', 'loading'].includes(state.screen.name)) return;
    refreshedAt = Date.now();
    const player = await api.me().catch((error: unknown) => {
      // Said once, and taken back by the next answer: the other failures are silent here.
      if (current === session && isDailyLimit(error) && state.notice?.message !== text.errors.dailyLimit) {
        showError(error);
      }
      return null;
    });
    if (!player || current !== session) return;
    const recovered = state.notice?.message === text.errors.dailyLimit;
    if (recovered) state.notice = null;
    const changed = recovered || JSON.stringify(player) !== JSON.stringify(state.player);
    const gone = state.player?.openOrder;
    state.player = player;
    if (changed) render();
    if (gone && gone.orderId !== player.openOrder?.orderId) await reportOutcome(gone.orderId);
  }

  /** An open order disappeared from the account: tell the player how it ended. */
  async function reportOutcome(orderId: string): Promise<void> {
    const current = session;
    const order = await api.order(orderId).catch(() => null);
    if (!order || current !== session || isBusy(state.purchase)) return;
    if (order.status !== 'confirmed' && order.status !== 'expired' && order.status !== 'rejected') return;
    const purchase = state.purchase;
    if (purchase && 'order' in purchase && purchase.order.orderId === orderId) {
      if (purchase.step === order.status) return;
      state.purchase = { step: order.status, order };
    } else {
      const message =
        order.status === 'confirmed' ? text.purchase.confirmed(what(order)) : text.purchase[order.status];
      state.notice = { tone: order.status === 'confirmed' ? 'info' : 'error', message };
    }
    render();
  }

  function purchaseContext(): PurchaseContext | null {
    if (!wallet) return null;
    const current = session;
    state.notice = null;
    return {
      api,
      wallet,
      report(purchase) {
        if (current !== session) return;
        state.purchase = purchase;
        render();
        if (!isBusy(purchase)) void refresh();
      },
    };
  }

  async function race(): Promise<void> {
    const { player, catalog } = state;
    if (!player || !catalog || state.working || (player.turns < 1 && !player.openRun)) return;
    const current = session;
    state.working = true;
    state.notice = null;
    render();
    let started: { runId: string; turns: number };
    try {
      started = await api.startRun();
    } catch (error) {
      if (current !== session) return;
      state.working = false;
      showError(error);
      return void refresh();
    }
    if (current !== session) return;
    const { runId } = started;
    state.player = { ...player, turns: started.turns, openRun: { runId } };
    state.working = false;
    state.screen = { name: 'run' };
    render();

    run = new AbortController();
    const upgrades = catalog.shop
      .filter((item) => item.kind === 'upgrade' && player.items.includes(item.id))
      .map((item) => item.id);
    let outcome: RunOutcome;
    try {
      outcome = await playRun(stage, { upgrades, skin: player.equippedSkin }, run.signal);
    } catch (error) {
      // A versus race that took over the screen also ends this run.
      if (current !== session || state.screen.name !== 'run') return;
      state.screen = { name: 'lobby' };
      return showError(error);
    }
    if (current !== session) return;
    state.screen = { name: 'result', runId, outcome, saved: null, save: 'saving' };
    await saveResult();
  }

  /** A race outside HydraOne. It runs here: no request is made and nothing is stored. */
  async function tryRace(): Promise<void> {
    state.screen = { name: 'run' };
    render();
    run = new AbortController();
    const outcome = await playRun(stage, { upgrades: [], skin: null }, run.signal);
    state.screen = { name: 'tried', outcome };
    render();
  }

  async function saveResult(): Promise<void> {
    const result = state.screen;
    if (result.name !== 'result') return;
    const current = session;
    result.save = 'saving';
    render();
    try {
      result.saved = await api.finishRun(result.runId, result.outcome);
      result.save = 'saved';
    } catch (error) {
      // "Already finished" on a retry means the first attempt reached the server after all.
      result.save = error instanceof ApiError && error.code === 'RUN_ALREADY_FINISHED' ? 'saved' : 'failed';
      if (isDailyLimit(error)) result.reason = text.errors.dailyLimit;
    }
    if (current !== session) return;
    render();
    await refresh();
  }

  async function shop(request: () => Promise<Partial<Player>>): Promise<void> {
    if (state.working) return;
    const current = session;
    state.working = true;
    state.notice = null;
    render();
    try {
      const inventory = await request();
      if (current !== session || !state.player) return;
      state.player = { ...state.player, ...inventory };
    } catch (error) {
      if (current !== session) return;
      showError(error);
    }
    state.working = false;
    render();
    await refresh();
  }

  function showError(error: unknown): void {
    const message =
      error instanceof ApiError
        ? error.code === 'NETWORK'
          ? text.errors.network
          : error.message
        : text.errors.generic;
    state.notice = { tone: 'error', message };
    render();
  }

  document.title = gameText.title;
  setInterval(countDown, 250);
  // Asks the batcher, not the game server: it costs the host of the game nothing.
  setInterval(() => {
    if (!document.hidden) money?.tick();
  }, 1000);
  setInterval(() => {
    // Counted from the last read, so one that followed an action of the player puts off the next.
    // Also soon while the server is still reaching the head, so that the balance shows up.
    const wait = state.player?.openOrder || state.player?.headConnecting ? ORDER_REFRESH_MS : IDLE_REFRESH_MS;
    if (Date.now() - refreshedAt >= wait && !document.hidden && !isBusy(state.purchase) && !state.working) {
      void refresh();
    }
  }, 1000);
  void signIn();
}
