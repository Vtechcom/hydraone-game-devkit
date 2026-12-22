/** DOM helpers. Text from the game or a transaction only ever goes in through `textContent`. */

export function byId<T extends HTMLElement = HTMLElement>(id: string): T {
  const element = document.getElementById(id);
  if (!element) throw new Error(`Missing element #${id}`);
  return element as T;
}

export function el<K extends keyof HTMLElementTagNameMap>(
  tag: K,
  className: string,
  ...children: (Node | string)[]
): HTMLElementTagNameMap[K] {
  const element = document.createElement(tag);
  element.className = className;
  element.append(...children);
  return element;
}

export function formatAda(lovelace: string): string {
  const value = BigInt(lovelace);
  const fraction = (value % 1_000_000n).toString().padStart(6, '0').replace(/0{1,4}$/, '');
  return `${(value / 1_000_000n).toLocaleString('en-US')}.${fraction} ADA`;
}

let queue: Promise<unknown> = Promise.resolve();

/** Shows one confirmation at a time and resolves true when the user approves. */
export function confirmSigning(title: string, content: Node[]): Promise<boolean> {
  const next = queue.then(async () => {
    // A full screen game would hide the dialog.
    if (document.fullscreenElement) await document.exitFullscreen();
    const dialog = byId<HTMLDialogElement>('confirm');
    byId('confirm-title').textContent = title;
    byId('confirm-body').replaceChildren(...content);
    dialog.returnValue = '';
    dialog.showModal();
    await new Promise((resolve) => dialog.addEventListener('close', resolve, { once: true }));
    return dialog.returnValue === 'approve';
  });
  queue = next.catch(() => undefined);
  return next;
}
