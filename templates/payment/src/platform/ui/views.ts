// Builds the screen from the state. No requests happen here.
import { gameText, itemArt, itemInfo, lobbyScene, soundButton } from '../../game/index.ts';
import { versusTab } from '../../match/view.ts';
import { text } from '../../text.ts';
import { formatAda } from '../amounts.ts';
import type { Actions, State, Tab } from '../app.ts';
import { isBusy, type Purchase } from '../purchase.ts';
import type { Catalog, Order, Player, Product, ShopItem } from '../types.ts';
import { button, h } from './dom.ts';

const price = (lovelace: string) => text.ada(formatAda(lovelace));
export const what = (order: Pick<Order, 'kind' | 'amount'>) =>
  order.kind === 'turns' ? text.packs.turns(order.amount) : text.packs.coins(order.amount);

export function view(state: State, actions: Actions): HTMLElement[] {
  const { screen, player, catalog } = state;
  switch (screen.name) {
    case 'loading':
      return [panel(h('p', { className: 'loading' }, text.loading))];
    case 'gate': {
      const gate = text.gate[screen.problem];
      const label = screen.problem === 'signedOut' || screen.problem === 'signRejected' ? text.gate.signIn : text.retry;
      return [
        panel(
          scene(null),
          h('h1', {}, gameText.title),
          h('h2', {}, gate.title),
          h('p', {}, gate.body),
          button(label, () => actions.signIn()),
        ),
      ];
    }
    case 'run':
    case 'match':
      return [];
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

function lobby(state: State, actions: Actions, player: Player, catalog: Catalog): HTMLElement[] {
  const nodeProblem = nodeNotice(state);
  const all: Tab[] = ['race', 'versus', 'packs', 'shop', 'garage'];
  const tabs = all.filter((tab) => tab !== 'versus' || catalog.versus);
  const content = {
    race: () => raceTab(state, actions, player),
    versus: () =>
      versusTab(state.versus, actions.versus, {
        turns: player.turns,
        winnerCoins: catalog.pvpWinnerCoins,
        getTurns: () => actions.openTab('packs'),
      }),
    packs: () => packsTab(state, actions, player, catalog),
    shop: () => shopTab(state, actions, player, catalog),
    garage: () => garageTab(state, actions, player, catalog),
  }[state.tab]();

  return [
    header(player),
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
      openOrderBanner(state, actions, player),
      ...content,
    ),
    ...(state.purchase ? [purchaseDialog(state.purchase, actions, player)] : []),
  ];
}

function header(player: Player): HTMLElement {
  const stat = (label: string, value: string) =>
    h('div', { className: 'stat' }, h('span', {}, label), h('strong', {}, value));
  return h(
    'header',
    {},
    h('h1', {}, gameText.title),
    h(
      'div',
      { className: 'stats' },
      stat(
        text.balance,
        player.balanceLovelace === null
          ? player.headConnecting
            ? text.loadingBalance
            : text.unknownBalance
          : price(player.balanceLovelace),
      ),
      stat(text.turns, String(player.turns)),
      stat(text.coins, String(player.coins)),
    ),
  );
}

function nodeNotice({ health, player }: State): string | null {
  // Not a problem yet: a purchase made now waits for the connection.
  if (health?.node.connecting || player?.headConnecting) return null;
  // Asleep, /healthz says nothing about the head: the account, just read through it, does.
  if (health && !health.node.connected && !health.node.sleeping) return text.node.disconnected;
  if (health?.head.status && health.head.status !== 'Open') return text.node.notOpen(health.head.status);
  return player?.balanceLovelace === null ? text.node.disconnected : null;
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

function raceTab(state: State, actions: Actions, player: Player): HTMLElement[] {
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
    column.append(
      h('h2', {}, text.race.noTurns),
      h('p', {}, text.race.noTurnsBody),
      button(text.race.getTurns, () => actions.openTab('packs'), 'primary big'),
    );
  } else {
    column.append(
      button(state.working ? text.race.starting : text.race.start, () => actions.race(), 'primary big', state.working),
      h('p', { className: 'muted' }, text.race.costsOne),
    );
  }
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

function packsTab(state: State, actions: Actions, player: Player, catalog: Catalog): HTMLElement[] {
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
  return [h('p', { className: 'muted' }, text.packs.intro), grid(catalog.products.map(card))];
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

function purchaseDialog(purchase: Purchase, actions: Actions, player: Player): HTMLElement {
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

function resultScreen({ screen, player, catalog }: State, actions: Actions): HTMLElement {
  if (screen.name !== 'result') return panel();
  const { outcome, saved, save } = screen;
  const row = (label: string, value: number) =>
    h('div', { className: 'row' }, h('span', {}, label), h('strong', {}, String(value)));
  const capped = saved !== null && saved.coinsAwarded < outcome.coins && catalog !== null;
  const { place, cars } = outcome;
  return panel(
    h('h2', {}, text.result.title),
    place !== undefined && cars !== undefined
      ? h(
          'p',
          { className: place === 1 ? 'finish-place first' : 'finish-place' },
          h('strong', {}, gameText.ordinal(place)),
          ` ${gameText.ofCars(cars)}`,
        )
      : null,
    row(text.result.score, outcome.score),
    row(text.result.collected, outcome.coins),
    saved && row(text.result.added, saved.coinsAwarded),
    saved && row(text.result.total, saved.coins),
    capped ? h('p', { className: 'muted' }, text.result.capped(catalog.maxCoinsPerRun)) : null,
    save === 'saving' ? h('p', { role: 'status' }, text.run.saving) : null,
    save === 'failed' ? h('p', { className: 'error-text', role: 'alert' }, text.result.notSaved) : null,
    save === 'failed' ? button(text.retry, () => actions.saveResult()) : null,
    save !== 'saving' && player
      ? player.turns > 0 || player.openRun
        ? button(text.result.again, () => {
            actions.toLobby();
            actions.race();
          })
        : button(text.race.getTurns, () => {
            actions.openTab('packs');
            actions.toLobby();
          })
      : null,
    save !== 'saving' ? button(text.result.lobby, () => actions.toLobby(), 'secondary') : null,
  );
}
