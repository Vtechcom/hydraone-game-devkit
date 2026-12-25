// The dialog of deposits and withdrawals. Unlike the rest of the screen it is built once and then
// changed in place, so that what the player is typing and where the keyboard is survive the news
// that arrives meanwhile. It uses no <form>: the frame HydraOne puts the game in does not allow
// forms to be sent.
import { text } from '../../text.ts';
import { formatAda, parseAda, withdrawalProblem } from '../amounts.ts';
import type { Transfer } from '../money/batcher.ts';
import { blockedBy, type MoneyState } from '../money/controller.ts';
import { button, h } from './dom.ts';

export type MoneyMode = 'deposit' | 'withdraw';

export interface MoneyView {
  state: MoneyState;
  headId: string | null;
  /** Null while the game server does not know it. */
  balance: bigint | null;
}

export interface MoneyDialogActions {
  deposit(amount: bigint, fee: bigint): void;
  withdraw(amount: bigint | 'all'): void;
  takeBack(txId: string): void;
  closed(): void;
}

export interface MoneyDialog {
  open(mode: MoneyMode): void;
  update(view: MoneyView): void;
  close(): void;
}

const price = (lovelace: bigint) => text.ada(formatAda(lovelace));

/** What is said under a row of the list. */
export const statusOf = ({ kind, status, txId }: Transfer, takingBack: ReadonlyMap<string, number>): string =>
  takingBack.has(txId) && status === 'refundable' ? text.money.takingBack : text.money.status[kind][status];

export function createMoneyDialog(actions: MoneyDialogActions): MoneyDialog {
  let mode: MoneyMode = 'deposit';
  let view: MoneyView | null = null;
  /** "Everything" was pressed, and the amount not touched since. */
  let everything = false;
  /** What the list shows, so that it is only rebuilt when that changes. */
  let listed = '';

  const amountInput = (value: string, id: string) =>
    h('input', { id, type: 'text', inputMode: 'decimal', autocomplete: 'off', className: 'amount', value, size: 8 });
  const field = (label: string, input: HTMLInputElement, ...more: HTMLElement[]) =>
    h(
      'div',
      { className: 'field' },
      h('label', { htmlFor: input.id }, label),
      h('div', { className: 'field-row' }, input, ...more),
    );
  const note = (className = 'muted') => h('p', { className });
  const problem = () => h('p', { className: 'error-text', role: 'alert', hidden: true });

  const balance = h('p', { className: 'summary' });
  const blocked = h('p', { className: 'banner warn', role: 'status', hidden: true });
  const status = h('p', { role: 'status', hidden: true });

  const depositInput = amountInput('5', 'money-deposit');
  const toPlay = h('dd');
  const fee = h('dd');
  const total = h('dd');
  const depositTime = note();
  const depositError = problem();
  const depositButton = button(text.money.deposit, () => deposit());
  const depositForm = h(
    'div',
    { className: 'move' },
    field(text.money.depositAmount, depositInput),
    depositError,
    h(
      'dl',
      { className: 'breakdown' },
      h('dt', {}, text.money.toPlay),
      toPlay,
      h('dt', {}, text.money.fee),
      fee,
      h('dt', {}, text.money.total),
      total,
    ),
    h('p', { className: 'muted' }, text.money.networkFee),
    depositTime,
    h('p', { className: 'trust' }, text.money.trust),
    depositButton,
  );

  const withdrawInput = amountInput('', 'money-withdraw');
  const allButton = button(text.money.everything, () => {
    if (view?.balance === null || !view) return;
    everything = true;
    withdrawInput.value = formatAda(view.balance);
    withdrawError.hidden = true;
  }, 'secondary');
  const withdrawTime = note();
  const withdrawError = problem();
  const withdrawButton = button(text.money.withdraw, () => withdraw());
  const withdrawForm = h(
    'div',
    { className: 'move' },
    field(text.money.withdrawAmount, withdrawInput, allButton),
    withdrawError,
    h('p', { className: 'muted' }, text.money.keep),
    withdrawTime,
    withdrawButton,
  );

  const modeButton = (next: MoneyMode) => button(text.money[next], () => show(next), 'tab');
  const modes = { deposit: modeButton('deposit'), withdraw: modeButton('withdraw') };

  const list = h('ul', { className: 'transfers' });
  const history = h('section', { hidden: true }, h('h3', {}, text.money.list), list);

  const element = h(
    'dialog',
    { className: 'card dialog money', ariaLabel: text.money.title },
    h('h2', {}, text.money.title),
    h('div', { className: 'modes', role: 'group' }, modes.deposit, modes.withdraw),
    balance,
    blocked,
    depositForm,
    withdrawForm,
    status,
    history,
    button(text.close, () => element.close(), 'secondary'),
  );
  element.addEventListener('close', () => actions.closed());
  document.body.append(element);

  depositInput.addEventListener('input', () => {
    depositError.hidden = true;
    amounts();
  });
  withdrawInput.addEventListener('input', () => {
    everything = false;
    withdrawError.hidden = true;
  });

  const say = (element: HTMLElement, message: string | null) => {
    element.hidden = message === null;
    // Unchanged text is left alone, so that it is not read out again.
    if (element.textContent !== (message ?? '')) element.textContent = message ?? '';
  };

  const onEnter = (input: HTMLInputElement, submit: HTMLButtonElement) =>
    input.addEventListener('keydown', (event) => {
      if (event.key !== 'Enter' || event.isComposing) return;
      event.preventDefault();
      // Does nothing while the button is disabled.
      submit.click();
    });
  onEnter(depositInput, depositButton);
  onEnter(withdrawInput, withdrawButton);

  function deposit(): void {
    const info = view?.state.info;
    if (!info) return;
    const amount = parseAda(depositInput.value);
    const wrong =
      amount === null
        ? text.money.problems.invalid
        : amount < info.minDeposit
          ? text.money.problems.belowMinimum(price(info.minDeposit))
          : amount > info.maxDeposit
            ? text.money.problems.aboveMaximum(price(info.maxDeposit))
            : null;
    say(depositError, wrong);
    if (wrong) return depositInput.focus();
    actions.deposit(amount!, info.depositFee);
  }

  function withdraw(): void {
    const info = view?.state.info;
    if (!info) return;
    if (everything) return actions.withdraw('all');
    const amount = parseAda(withdrawInput.value);
    const reason =
      amount === null || view?.balance === null || view?.balance === undefined
        ? null
        : withdrawalProblem(amount, view.balance, info.minWithdrawal);
    const wrong =
      amount === null ? text.money.problems.invalid : reason && text.money.problems[reason](price(info.minWithdrawal));
    say(withdrawError, wrong);
    if (wrong) return withdrawInput.focus();
    actions.withdraw(amount!);
  }

  /** The amounts beside the deposit: the one typed, the fee and their sum, each on its own. */
  function amounts(): void {
    const info = view?.state.info;
    const amount = parseAda(depositInput.value);
    const known = info && amount !== null;
    toPlay.textContent = amount === null ? '—' : price(amount);
    fee.textContent = info ? price(info.depositFee) : '—';
    total.textContent = known ? price(amount + info.depositFee) : '—';
  }

  function show(next: MoneyMode): void {
    mode = next;
    for (const [name, element] of Object.entries(modes)) element.ariaPressed = String(name === mode);
    depositForm.hidden = mode !== 'deposit';
    withdrawForm.hidden = mode !== 'withdraw';
  }

  function transferRows(state: MoneyState): void {
    // What is under way, and the last few that ended.
    const ended = state.transfers.filter(({ status }) => ['done', 'refunded', 'returned', 'cancelled', 'expired'].includes(status));
    const shown = state.transfers.filter((transfer) => !ended.slice(3).includes(transfer));
    history.hidden = shown.length === 0;
    const next = shown.map(
      (transfer) => `${transfer.txId} ${statusOf(transfer, state.takingBack)} ${state.work ? 'busy' : ''}`,
    );
    if (next.join() === listed) return;
    listed = next.join();
    const focused = (document.activeElement as HTMLElement | null)?.dataset['take'];
    list.replaceChildren(
      ...shown.map((transfer) => {
        const waiting = transfer.status === 'refundable' && !state.takingBack.has(transfer.txId);
        const take = waiting
          ? button(text.money.takeBack, () => actions.takeBack(transfer.txId), 'primary', state.work !== null)
          : null;
        if (take) take.dataset['take'] = transfer.txId;
        return h(
          'li',
          {},
          h('strong', {}, text.money.row[transfer.kind](price(transfer.amount))),
          h('span', { className: 'muted' }, statusOf(transfer, state.takingBack)),
          take,
        );
      }),
    );
    if (focused) list.querySelector<HTMLElement>(`[data-take="${CSS.escape(focused)}"]`)?.focus();
  }

  function update(next: MoneyView): void {
    view = next;
    const { state, headId } = next;
    const reason = blockedBy(state.info, state.unreachable, headId);
    say(blocked, reason && text.money.blocked[reason]);
    say(balance, `${text.money.balance}: ${next.balance === null ? text.unknownBalance : price(next.balance)}`);
    say(depositTime, state.info && text.money.depositTime(text.money.time(state.info.depositWaitSeconds)));
    say(withdrawTime, state.info && text.money.withdrawTime(text.money.time(state.info.withdrawalWaitSeconds)));
    depositButton.disabled = withdrawButton.disabled = reason !== null || state.work !== null;
    allButton.disabled = next.balance === null || next.balance === 0n;
    if (everything && next.balance !== null) withdrawInput.value = formatAda(next.balance);

    const message = state.work ? text.money.steps[state.work.step] : (state.notice?.message ?? null);
    status.className = !state.work && state.notice?.tone === 'error' ? 'error-text' : '';
    say(status, message);
    amounts();
    transferRows(state);
  }

  show(mode);
  return {
    open(next) {
      show(next);
      if (!element.open) element.showModal();
    },
    update,
    close() {
      if (element.open) element.close();
    },
  };
}
