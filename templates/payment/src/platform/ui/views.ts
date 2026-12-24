// Builds the screen from the state. No requests happen here.
import { gameText, itemArt, itemInfo, lobbyScene, soundButton, type RunOutcome } from '../../game/index.ts';
import { versusTab } from '../../match/view.ts';
import { text } from '../../text.ts';
import { formatAda } from '../amounts.ts';
import type { Actions, State, Tab } from '../app.ts';
import type { Transfer } from '../money/batcher.ts';
import { inFlight } from '../money/controller.ts';
import { isBusy, type Purchase } from '../purchase.ts';
import type { Catalog, Order, Player, Product, ShopItem } from '../types.ts';
import { servedFromThisMachine } from '../wallet.ts';
import { button, h } from './dom.ts';
import { statusOf } from './money.ts';

const price = (lovelace: string) => text.ada(formatAda(lovelace));
export const what = (order: Pick<Order, 'kind' | 'amount'>) =>
  order.kind === 'turns' ? text.packs.turns(order.amount) : text.packs.coins(order.amount);

export function view(state: State, actions: Actions): HTMLElement[] {
  const { screen, player, catalog } = state;
  switch (screen.name) {
    case 'loading':
      return screen.forWallet
        ? [
            panel(
              scene(null),
              h('h1', {}, gameText.title),
              h('p', { className: 'loading', role: 'status' }, text.wallet.waiting),
              h('p', { className: 'muted' }, text.wallet.note),
            ),
          ]
        : [panel(h('p', { className: 'loading' }, text.loading))];
    case 'gate': {
      const gate = text.gate[screen.problem];
      // The hint about "hydraone dev" means nothing to a player who opened a deployed game.
      const visitor = screen.problem === 'notInHost' && !servedFromThisMachine();
      const label = screen.problem === 'signedOut' || screen.problem === 'signRejected' ? text.gate.signIn : text.retry;
      return [
        panel(
          scene(null),
          h('h1', {}, gameText.title),
          h('h2', {}, gate.title),
          h('p', {}, visitor ? text.trial.invite : gate.body),
          // Outside HydraOne trying again cannot help, so the race is offered instead.
          ...(screen.problem === 'notInHost'
            ? [
                h('p', { className: 'muted' }, gameText.howToPlay),
                button(text.trial.start, () => actions.tryRace()),
                // What HydraOne is needed for is said once on the screen.
                h('p', { className: 'muted' }, visitor ? text.trial.notKept : text.trial.note),
              ]
            : [button(label, () => actions.signIn())]),
        ),
      ];
    }
    case 'run':
    case 'match':
      return [];
    case 'tried':
      return [
        panel(
          h('h2', {}, text.result.title),
          ...raceRows(screen.outcome),
          h('p', { className: 'muted' }, text.trial.note),
          button(text.result.again, () => actions.tryRace()),
          button(text.trial.back, () => actions.leaveTrial(), 'secondary'),
        ),
      ];
    case 'result':
      return [resultScreen(state, actions)];
    case 'lobby':
      return player && catalog ? lobby(state, actions, player, catalog) : [];
  }
}

const panel = (...children: (Node | string | null)[]) =>
  h('main', { className: 'panel' }, h('div', { className: 'card' }, ...children));

/** The game's picture of the car on the road. */
function scene(skin: string | null): HTMLCanvasElement {
  const canvas = lobbyScene(skin);
  canvas.className = 'scene';
  return canvas;
}

const sells = (catalog: Catalog | null) => catalog?.payments !== 'off';

function lobby(state: State, actions: Actions, player: Player, catalog: Catalog): HTMLElement[] {
  const nodeProblem = nodeNotice(state);
  const all: Tab[] = ['race', 'versus', 'packs', 'shop', 'garage'];
  const tabs = all.filter((tab) => tab !== 'versus' || catalog.versus);
  const content = {
    race: () => raceTab(state, actions, player, catalog),
    versus: () =>
      versusTab(state.versus, actions.versus, {
        turns: player.turns,
        sales: sells(catalog),
        winnerCoins: catalog.pvpWinnerCoins,
        getTurns: () => actions.openTab('packs'),
      }),
    packs: () => packsTab(state, actions, player, catalog),
    shop: () => shopTab(state, actions, player, catalog),
    garage: () => garageTab(state, actions, player, catalog),
  }[state.tab]();

  return [
    header(player, sells(catalog), state.money ? () => actions.openMoney('deposit') : null),
    h(
      'nav',
      {},
      ...tabs.map((tab) => {
        const element = button(text.tabs[tab], () => actions.openTab(tab), 'tab');
        if (tab === state.tab) element.setAttribute('aria-current', 'page');
        return element;
      }),
    ),
    h(
      'main',
      {},
      nodeProblem && h('p', { className: 'banner error', role: 'alert' }, nodeProblem),
      state.notice && h('p', { className: `banner ${state.notice.tone}`, role: 'status' }, state.notice.message),
      moneyBanner(state, actions),
      openOrderBanner(state, actions, player),
      ...content,
    ),
    ...(state.purchase ? [purchaseDialog(state.purchase, actions, player, state.money !== null)] : []),
  ];
}

/**
 * The balance is shown only where there is something to pay for. Where ADA can be moved in and out
 * of the head (`openMoney`), it is the button that opens that.
 */
function header(player: Player, sales: boolean, openMoney: (() => void) | null): HTMLElement {
  const stat = (label: string, value: string) =>
    h('div', { className: 'stat' }, h('span', {}, label), h('strong', {}, value));
  const balance = player.balanceLovelace === null
    ? player.headConnecting
      ? text.loadingBalance
      : text.unknownBalance
    : price(player.balanceLovelace);
  const balanceStat = () => {
    if (!openMoney) return stat(text.balance, balance);
    const element = h(
      'button',
      { type: 'button', className: 'stat stat-button', ariaLabel: text.money.open(balance), onclick: openMoney },
      h('span', {}, `${text.balance} ±`),
      h('strong', {}, balance),
    );
    element.dataset['money'] = 'balance';
    return element;
  };
  return h(
    'header',
    {},
    h('h1', {}, gameText.title),
    h(
      'div',
      { className: 'stats' },
      sales && balanceStat(),
      stat(text.turns, String(player.turns)),
      stat(text.coins, String(player.coins)),
    ),
  );
}

function nodeNotice({ player, catalog }: State): string | null {
  // Without payments there is no head to report on.
  if (!player || !sells(catalog)) return null;
  // Not a problem yet: a purchase made now waits for the connection.
  if (player.headConnecting) return null;
  if (!player.nodeConnected) return text.node.disconnected;
  if (player.headStatus && player.headStatus !== 'Open') return text.node.notOpen(player.headStatus);
  return player.balanceLovelace === null ? text.node.disconnected : null;
}

/** A deposit or withdrawal under way, one that waits for the player, or how one just ended. */
function moneyBanner({ money }: State, actions: Actions): HTMLElement | null {
  if (!money) return null;
  const banner = (tone: string, message: (string | null)[], ...buttons: HTMLElement[]) =>
    h(
      'div',
      { className: `banner ${tone} open-order`, role: 'status' },
      h('p', {}, message.filter(Boolean).join(' ')),
      ...buttons,
    );
  const name = (transfer: Transfer) => `${text.money.row[transfer.kind](text.ada(formatAda(transfer.amount)))}:`;
  const details = (mode: 'deposit' | 'withdraw') => button(text.money.details, () => actions.openMoney(mode), 'secondary');

  const refundable = money.transfers.find((transfer) => transfer.status === 'refundable');
  const moving = money.transfers.filter(inFlight);
  if (refundable && !money.takingBack.has(refundable.txId)) {
    return banner(
      'warn',
      [name(refundable), statusOf(refundable, money.takingBack)],
      button(text.money.takeBack, () => actions.takeBack(refundable.txId), 'primary', money.work !== null),
    );
  }
  const [first] = refundable ? [refundable] : moving;
  if (first) {
    const wait = money.info && (first.kind === 'deposit' ? money.info.depositWaitSeconds : money.info.withdrawalWaitSeconds);
    return banner(
      'info',
      [
        name(first),
        statusOf(first, money.takingBack),
        wait ? text.money.about(text.money.time(wait)) : null,
      ],
      details(first.kind === 'deposit' ? 'deposit' : 'withdraw'),
    );
  }
  if (!money.notice) return null;
  return banner(
    money.notice.tone === 'error' ? 'error' : 'info',
    [money.notice.message],
    button(text.money.dismiss, () => actions.dismissMoney(), 'secondary'),
  );
}

function openOrderBanner(state: State, actions: Actions, player: Player): HTMLElement | null {
  const order = player.openOrder;
  if (!order || state.purchase) return null;
  const created = order.status === 'created';
  const describe = created ? text.openOrder.created : text.openOrder.submitted;
  return h(
    'div',
    { className: 'banner warn open-order' },
    h('p', {}, describe(what(order), price(order.priceLovelace))),
    created && h('p', { className: 'muted', data: { expires: order.expiresAt } }),
    created && button(text.openOrder.resume, () => actions.buy(order), 'primary', nodeNotice(state) !== null),
  );
}

function raceTab(state: State, actions: Actions, player: Player, catalog: Catalog): HTMLElement[] {
  const column = h(
    'div',
    { className: 'hero-text' },
    h('p', { className: 'tagline' }, gameText.tagline),
    h('p', { className: 'muted' }, gameText.howToPlay),
  );
  if (player.openRun) {
    column.append(
      button(state.working ? text.race.starting : text.race.resume, () => actions.race(), 'primary big', state.working),
      h('p', { className: 'muted' }, text.race.resumeNote),
    );
  } else if (player.turns < 1) {
    column.append(h('h2', {}, text.race.noTurns));
    if (sells(catalog)) {
      column.append(
        h('p', {}, text.race.noTurnsBody),
        button(text.race.getTurns, () => actions.openTab('packs'), 'primary big'),
      );
    } else column.append(h('p', {}, text.race.freeTomorrow));
  } else {
    column.append(
      button(state.working ? text.race.starting : text.race.start, () => actions.race(), 'primary big', state.working),
      h('p', { className: 'muted' }, text.race.costsOne),
    );
  }
  const free = player.freeTurns;
  if (free) column.append(h('p', { className: 'muted' }, text.race.freeLeft(free.left, free.perDay)));
  const picture = h('div', { className: 'scene-frame' }, scene(player.equippedSkin), soundButton());
  return [h('section', { className: 'hero race' }, picture, column)];
}

const grid = (cards: HTMLElement[]) => h('div', { className: 'grid' }, ...cards);

/** A card with the game's picture of the thing beside its name, and what can be done with it below. */
function artCard(
  id: string,
  title: (Node | string | null)[],
  note: string | null,
  ...actions: (Node | string | null)[]
): HTMLElement {
  const art = itemArt(id);
  art.className = 'art';
  return h(
    'article',
    { className: 'card' },
    h('div', { className: 'item' }, art, h('div', {}, h('h3', {}, ...title), note && h('p', { className: 'muted' }, note))),
    ...actions,
  );
}

/** The packs as they will be sold, with nothing to press. */
function closedPacks(catalog: Catalog, perDay: number): HTMLElement[] {
  const card = (product: Product) =>
    artCard(
      product.kind,
      [what(product)],
      price(product.priceLovelace),
      button(text.packs.closed, () => {}, 'primary', true),
    );
  return [h('p', { className: 'banner info' }, text.packs.notOnSale(perDay)), grid(catalog.products.map(card))];
}

function packsTab(state: State, actions: Actions, player: Player, catalog: Catalog): HTMLElement[] {
  if (!sells(catalog)) return closedPacks(catalog, player.freeTurns?.perDay ?? 0);
  const paused = nodeNotice(state) !== null;
  const card = (product: Product) => {
    const short = player.balanceLovelace !== null && BigInt(player.balanceLovelace) < BigInt(product.priceLovelace);
    return artCard(
      product.kind,
      [what(product)],
      short ? text.packs.belowPrice : null,
      button(
        text.packs.buy(price(product.priceLovelace)),
        () => actions.buy({ ...product, productId: product.id }),
        'primary',
        paused,
      ),
    );
  };
  if (catalog.products.length === 0) return [h('p', {}, text.packs.none)];
  return [
    ...(state.money ? [moneyCard(player, actions)] : []),
    h('p', { className: 'muted' }, text.packs.intro),
    grid(catalog.products.map(card)),
  ];
}

/** Where the balance comes from and goes to, above what it buys. */
function moneyCard(player: Player, actions: Actions): HTMLElement {
  const balance = player.balanceLovelace === null ? text.unknownBalance : price(player.balanceLovelace);
  return h(
    'section',
    { className: 'banner money-card' },
    h('p', { className: 'summary' }, `${text.money.balance}: ${balance}`),
    button(text.money.deposit, () => actions.openMoney('deposit')),
    button(text.money.withdraw, () => actions.openMoney('withdraw'), 'secondary'),
  );
}

function swatch(color: string | undefined): HTMLElement | null {
  if (color === undefined) return null;
  const element = h('span', { className: 'swatch', ariaHidden: 'true' });
  element.style.setProperty('--swatch', color);
  return element;
}

function itemCard(id: string, ...actions: (Node | string | null)[]): HTMLElement {
  const info = itemInfo(id);
  return artCard(id, [swatch(info.color), info.name], info.description, ...actions);
}

function shopTab(state: State, actions: Actions, player: Player, catalog: Catalog): HTMLElement[] {
  const card = (item: ShopItem) => {
    if (player.items.includes(item.id)) return itemCard(item.id, h('p', { className: 'tag' }, text.shop.owned));
    const missing = item.priceCoins - player.coins;
    return itemCard(
      item.id,
      h('p', { className: 'price' }, text.shop.price(item.priceCoins)),
      button(
        missing > 0 ? text.shop.short(missing) : text.shop.buy,
        () => actions.buyItem(item.id),
        'primary',
        missing > 0 || state.working,
      ),
    );
  };
  if (catalog.shop.length === 0) return [h('p', {}, text.shop.none)];
  return [h('p', { className: 'muted' }, text.shop.intro), grid(catalog.shop.map(card))];
}

function garageTab(state: State, actions: Actions, player: Player, catalog: Catalog): HTMLElement[] {
  const owned = (kind: ShopItem['kind']) =>
    catalog.shop.filter((item) => item.kind === kind && player.items.includes(item.id)).map((item) => item.id);
  const skin = (id: string) => {
    const equipped = (player.equippedSkin ?? 'default') === id;
    const card = itemCard(
      id,
      equipped
        ? h('p', { className: 'tag' }, text.garage.equipped)
        : button(text.garage.equip, () => actions.equip(id), 'primary', state.working),
    );
    card.classList.toggle('chosen', equipped);
    return card;
  };
  const upgrades = owned('upgrade');
  return [
    h('h2', {}, text.garage.skins),
    grid(['default', ...owned('skin')].map(skin)),
    h('h2', {}, text.garage.upgrades),
    upgrades.length
      ? grid(upgrades.map((id) => itemCard(id, h('p', { className: 'tag' }, text.garage.active))))
      : h('p', { className: 'muted' }, text.garage.noUpgrades),
  ];
}

function purchaseDialog(purchase: Purchase, actions: Actions, player: Player, money: boolean): HTMLElement {
  const item = 'order' in purchase ? purchase.order : purchase.offer;
  const body: (Node | string | null)[] = [];
  const line = (message: string, tone = '') => h('p', { className: tone, role: 'status' }, message);
  let title = text.purchase.title;

  if (purchase.step === 'review') {
    const { order } = purchase;
    body.push(
      line(text.purchase.review),
      h('p', { className: 'summary' }, text.purchase.summary(what(order), price(order.priceLovelace))),
      h('p', { className: 'muted', data: { expires: order.expiresAt } }),
      button(text.purchase.reviewPay(price(order.priceLovelace)), () => actions.pay(order)),
      button(text.purchase.reviewLater, () => actions.closePurchase(), 'secondary'),
    );
  } else {
    if (purchase.step === 'failed' && ['INSUFFICIENT_BALANCE', 'REMAINDER_TOO_SMALL'].includes(purchase.code)) {
      title = text.purchase.insufficientTitle;
      if (purchase.code === 'REMAINDER_TOO_SMALL') body.push(line(purchase.message, 'error-text'));
      else if (!player.headOffline) body.push(line(text.purchase.insufficientOnline, 'error-text'));
      if (player.headOffline) body.push(line(text.purchase.insufficientOffline, 'error-text'));
      if (money) {
        body.push(
          button(text.money.deposit, () => {
            actions.closePurchase();
            actions.openMoney('deposit');
          }),
        );
      }
    } else if (purchase.step === 'failed') {
      const message =
        purchase.code === 'NODE_UNAVAILABLE'
          ? text.purchase.nodeDown
          : purchase.code === 'NETWORK'
            ? text.errors.network
            : purchase.message || text.purchase.failed;
      body.push(line(message, 'error-text'));
    } else if (purchase.step === 'confirmed') {
      body.push(line(text.purchase.confirmed(what(purchase.order)), 'success-text'));
    } else {
      body.push(line(text.purchase[purchase.step], isBusy(purchase) || purchase.step === 'waiting' ? '' : 'error-text'));
    }
    body.unshift(h('p', { className: 'summary' }, text.purchase.summary(what(item), price(item.priceLovelace))));
    if (
      purchase.step === 'signatureRejected' ||
      purchase.step === 'signatureTimedOut' ||
      purchase.step === 'signatureFailed'
    ) {
      body.push(button(text.retry, () => actions.buy(purchase.order)));
    }
    if (!isBusy(purchase)) body.push(button(text.close, () => actions.closePurchase(), 'secondary'));
  }

  return h(
    'div',
    { className: 'overlay' },
    h('div', { className: 'card dialog', role: 'dialog', ariaLabel: title, ariaModal: 'true' }, h('h2', {}, title), ...body),
  );
}

const row = (label: string, value: number) =>
  h('div', { className: 'row' }, h('span', {}, label), h('strong', {}, String(value)));

/** Where the race ended and what was collected in it. */
function raceRows({ place, cars, score, coins }: RunOutcome): (Node | null)[] {
  return [
    place !== undefined && cars !== undefined
      ? h(
          'p',
          { className: place === 1 ? 'finish-place first' : 'finish-place' },
          h('strong', {}, gameText.ordinal(place)),
          ` ${gameText.ofCars(cars)}`,
        )
      : null,
    row(text.result.score, score),
    row(text.result.collected, coins),
  ];
}

function resultScreen({ screen, player, catalog }: State, actions: Actions): HTMLElement {
  if (screen.name !== 'result') return panel();
  const { outcome, saved, save, reason } = screen;
  const capped = saved !== null && saved.coinsAwarded < outcome.coins && catalog !== null;
  return panel(
    h('h2', {}, text.result.title),
    ...raceRows(outcome),
    saved && row(text.result.added, saved.coinsAwarded),
    saved && row(text.result.total, saved.coins),
    capped ? h('p', { className: 'muted' }, text.result.capped(catalog.maxCoinsPerRun)) : null,
    save === 'saving' ? h('p', { role: 'status' }, text.run.saving) : null,
    save === 'failed' ? h('p', { className: 'error-text', role: 'alert' }, text.result.notSaved) : null,
    save === 'failed' && reason ? h('p', { className: 'error-text' }, reason) : null,
    save === 'failed' ? button(text.retry, () => actions.saveResult()) : null,
    save !== 'saving' && player
      ? player.turns > 0 || player.openRun
        ? button(text.result.again, () => {
            actions.toLobby();
            actions.race();
          })
        : sells(catalog)
          ? button(text.race.getTurns, () => {
              actions.openTab('packs');
              actions.toLobby();
            })
          : h('p', { className: 'muted' }, text.race.freeTomorrow)
      : null,
    save !== 'saving' ? button(text.result.lobby, () => actions.toLobby(), 'secondary') : null,
  );
}
